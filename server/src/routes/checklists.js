import { Router } from 'express';
import mongoose from 'mongoose';

import { requireAuth } from '../middleware/auth.js';
import { ChecklistModel, serializeChecklist } from '../models/Checklist.js';
import { Connection } from '../models/Connection.js';
import { User } from '../models/User.js';

const router = Router();
router.use(requireAuth);

function toActorSnapshot(user) {
  if (!user) return null;
  return {
    id: String(user._id ?? user.id ?? ''),
    userCode: user.userCode || '',
    name: user.name || 'User',
    shopName: user.shopName || '',
  };
}

async function enrichChecklistsWithActors(docs) {
  const serialized = docs.map(serializeChecklist).filter(Boolean);
  if (serialized.length === 0) return serialized;

  const idSet = new Set();
  for (const list of serialized) {
    if (list.ownerId && mongoose.isValidObjectId(list.ownerId)) {
      idSet.add(String(list.ownerId));
    }
    if (list.createdBy?.id && mongoose.isValidObjectId(list.createdBy.id)) {
      idSet.add(String(list.createdBy.id));
    }
    for (const p of list.payments || []) {
      if (p?.addedBy?.id && mongoose.isValidObjectId(p.addedBy.id)) {
        idSet.add(String(p.addedBy.id));
      }
    }
    for (const item of list.items || []) {
      if (item?.addedBy?.id && mongoose.isValidObjectId(item.addedBy.id)) {
        idSet.add(String(item.addedBy.id));
      }
    }
  }

  const userMap = new Map();
  if (idSet.size > 0) {
    const users = await User.find({ _id: { $in: Array.from(idSet) } })
      .select('userCode name shopName profilePhoto')
      .lean();
    for (const u of users) {
      userMap.set(String(u._id), {
        id: String(u._id),
        userCode: u.userCode || '',
        name: u.name || 'User',
        shopName: u.shopName || '',
        profilePhoto: u.profilePhoto ?? null,
      });
    }
  }

  const resolveActor = (stored, fallbackUserId = null) => {
    const targetId = stored?.id ? String(stored.id) : fallbackUserId ? String(fallbackUserId) : '';
    if (targetId && userMap.has(targetId)) {
      return userMap.get(targetId);
    }
    if (stored && stored.name) {
      return {
        id: String(stored.id || ''),
        userCode: stored.userCode || '',
        name: stored.name,
        shopName: stored.shopName || '',
        profilePhoto: null,
      };
    }
    return null;
  };

  return serialized.map((list) => {
    const createdBy = resolveActor(list.createdBy, list.ownerId);
    const payments = (list.payments || []).map((p) => ({
      ...p,
      addedBy: resolveActor(p.addedBy) ?? createdBy,
    }));
    const items = (list.items || []).map((item) => ({
      ...item,
      addedBy: resolveActor(item.addedBy),
    }));
    return {
      ...list,
      createdBy,
      payments,
      items,
    };
  });
}

async function enrichChecklistWithActors(doc) {
  const [enriched] = await enrichChecklistsWithActors([doc]);
  return enriched ?? null;
}

async function resolveWorkspaceAccess(reqUser, requestedOwnerId) {
  const selfId = String(reqUser._id);
  const targetOwnerId = requestedOwnerId ? String(requestedOwnerId) : selfId;

  if (targetOwnerId === selfId) {
    return {
      isOwner: true,
      ownerId: reqUser._id,
      checklistAccessMode: 'all',
      allowedChecklistIds: [],
      permissions: {
        canDoAll: true,
        canCreateChecklist: true,
        canAddItems: true,
        canPurchase: true,
        canViewHistory: true,
      },
    };
  }

  if (!mongoose.isValidObjectId(targetOwnerId)) {
    return null;
  }

  const connection = await Connection.findOne({
    requesterId: reqUser._id,
    recipientId: targetOwnerId,
    status: 'approved',
  }).lean();

  if (!connection) {
    return null;
  }

  const perms = connection.permissions || {};
  const canDoAll = Boolean(perms.canDoAll);

  return {
    isOwner: false,
    ownerId: connection.recipientId,
    checklistAccessMode: connection.checklistAccessMode || 'all',
    allowedChecklistIds: Array.isArray(connection.allowedChecklistIds)
      ? connection.allowedChecklistIds
      : [],
    permissions: {
      canDoAll,
      canCreateChecklist: canDoAll || Boolean(perms.canCreateChecklist),
      canAddItems: canDoAll || Boolean(perms.canAddItems),
      canPurchase: canDoAll || perms.canPurchase !== false,
      canViewHistory: Boolean(perms.canViewHistory),
    },
  };
}

function canAccessChecklist(access, clientId) {
  if (access.isOwner || access.checklistAccessMode === 'all') return true;
  return access.allowedChecklistIds.includes(String(clientId));
}

router.get('/', async (req, res) => {
  try {
    const access = await resolveWorkspaceAccess(req.user, req.query.workspaceOwnerId);
    if (!access) {
      return res.status(403).json({ error: 'You do not have access to this workspace.' });
    }

    const query = { ownerId: access.ownerId };
    if (!access.isOwner && access.checklistAccessMode === 'specific') {
      query.clientId = { $in: access.allowedChecklistIds };
    }
    if (!access.isOwner && !access.permissions.canViewHistory) {
      query.isCompleted = false;
    }

    const docs = await ChecklistModel.find(query).sort({ createdAt: -1 }).lean();
    const lists = await enrichChecklistsWithActors(docs);

    return res.json({
      checklists: lists,
      permissions: access.permissions,
    });
  } catch (err) {
    console.error('list checklists error:', err);
    return res.status(500).json({ error: 'Failed to load checklists.' });
  }
});

router.post('/bulk-sync', async (req, res) => {
  try {
    const incoming = Array.isArray(req.body.checklists) ? req.body.checklists : [];
    const validIncoming = incoming.filter((raw) => raw && raw.id && raw.title);

    if (validIncoming.length > 0) {
      const candidateIds = Array.from(new Set(validIncoming.map((raw) => String(raw.id))));
      const existingDocs = await ChecklistModel.find({
        ownerId: req.user._id,
        clientId: { $in: candidateIds },
      })
        .select('clientId')
        .lean();

      const existingSet = new Set(existingDocs.map((d) => String(d.clientId)));
      const seenBatchIds = new Set();
      const toInsert = [];

      for (const raw of validIncoming) {
        const clientId = String(raw.id);
        if (existingSet.has(clientId) || seenBatchIds.has(clientId)) continue;
        seenBatchIds.add(clientId);

        const actor = toActorSnapshot(req.user);
        toInsert.push({
          ownerId: req.user._id,
          createdBy: raw.createdBy?.id ? raw.createdBy : actor,
          clientId,
          title: String(raw.title),
          initialPayment: Number(raw.initialPayment || 0),
          budget: Number(raw.budget || raw.initialPayment || 0),
          paymentMethod: raw.paymentMethod === 'gpay' ? 'gpay' : 'cash',
          payments: Array.isArray(raw.payments)
            ? raw.payments.map((p) => ({
                ...p,
                addedBy: p?.addedBy?.id ? p.addedBy : actor,
              }))
            : [],
          createdAt: Number(raw.createdAt || Date.now()),
          completedAt: typeof raw.completedAt === 'number' ? raw.completedAt : null,
          isCompleted: Boolean(raw.isCompleted),
          items: Array.isArray(raw.items)
            ? raw.items.map((item) => ({
                ...item,
                addedBy: item?.addedBy?.id ? item.addedBy : actor,
              }))
            : [],
          categoryInBillTotals:
            raw.categoryInBillTotals && typeof raw.categoryInBillTotals === 'object'
              ? raw.categoryInBillTotals
              : {},
        });
      }

      if (toInsert.length > 0) {
        await ChecklistModel.insertMany(toInsert, { ordered: false }).catch((err) => {
          // Ignore duplicate key races on concurrent syncs
          if (err?.code !== 11000) throw err;
        });
      }
    }

    const docs = await ChecklistModel.find({ ownerId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ checklists: await enrichChecklistsWithActors(docs) });
  } catch (err) {
    console.error('bulk-sync error:', err);
    return res.status(500).json({ error: 'Failed to sync checklists.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const access = await resolveWorkspaceAccess(req.user, req.body.workspaceOwnerId);
    if (!access) {
      return res.status(403).json({ error: 'Workspace access denied.' });
    }
    if (!access.isOwner && !access.permissions.canDoAll && !access.permissions.canCreateChecklist) {
      return res.status(403).json({
        error: 'Permission denied: you are not allowed to create checklists in this workspace.',
      });
    }

    const actor = toActorSnapshot(req.user);
    const clientId = String(req.body.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

    const existing = await ChecklistModel.findOne({ ownerId: access.ownerId, clientId });
    if (existing) {
      return res.status(200).json({ checklist: await enrichChecklistWithActors(existing) });
    }

    const rawPayments = Array.isArray(req.body.payments) ? req.body.payments : [];
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    const doc = await ChecklistModel.create({
      ownerId: access.ownerId,
      createdBy: actor,
      clientId,
      title: String(req.body.title || 'Store Checklist').trim(),
      initialPayment: Number(req.body.initialPayment || 0),
      budget: Number(req.body.budget ?? req.body.initialPayment ?? 0),
      paymentMethod: req.body.paymentMethod === 'gpay' ? 'gpay' : 'cash',
      payments: rawPayments.map((p) => ({
        ...p,
        addedBy: actor,
      })),
      createdAt: Number(req.body.createdAt || Date.now()),
      completedAt: null,
      isCompleted: false,
      items: rawItems.map((item) => ({
        ...item,
        addedBy: actor,
      })),
    });

    if (!access.isOwner && access.checklistAccessMode === 'specific') {
      await Connection.updateOne(
        { requesterId: req.user._id, recipientId: access.ownerId, status: 'approved' },
        { $addToSet: { allowedChecklistIds: clientId } }
      );
    }

    return res.status(201).json({ checklist: await enrichChecklistWithActors(doc) });
  } catch (err) {
    console.error('create checklist error:', err);
    return res.status(500).json({ error: 'Failed to create checklist.' });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const workspaceOwnerId = req.query.workspaceOwnerId || req.body.workspaceOwnerId;
    const access = await resolveWorkspaceAccess(req.user, workspaceOwnerId);
    if (!access || !canAccessChecklist(access, req.params.id)) {
      return res.status(403).json({ error: 'Access to this checklist is denied.' });
    }

    const doc = await ChecklistModel.findOne({
      ownerId: access.ownerId,
      clientId: req.params.id,
    });
    if (!doc) {
      return res.status(404).json({ error: 'Checklist not found.' });
    }

    const canEditList =
      access.isOwner ||
      access.permissions.canDoAll ||
      access.permissions.canCreateChecklist ||
      access.permissions.canAddItems;

    if (!canEditList) {
      return res.status(403).json({
        error: 'Permission denied: you cannot edit checklist details.',
      });
    }

    if (typeof req.body.title === 'string' && req.body.title.trim()) {
      doc.title = req.body.title.trim();
    }
    if (req.body.paymentMethod === 'cash' || req.body.paymentMethod === 'gpay') {
      doc.paymentMethod = req.body.paymentMethod;
    }
    if (typeof req.body.isCompleted === 'boolean') {
      doc.isCompleted = req.body.isCompleted;
      doc.completedAt = req.body.isCompleted
        ? Number(req.body.completedAt || Date.now())
        : null;
    }
    if (req.body.categoryInBillTotals && typeof req.body.categoryInBillTotals === 'object') {
      const sanitized = new Map();
      for (const [key, val] of Object.entries(req.body.categoryInBillTotals)) {
        const num = Number(val);
        if (key && Number.isFinite(num) && num >= 0) {
          sanitized.set(String(key).trim(), Math.round(num * 100) / 100);
        }
      }
      doc.categoryInBillTotals = sanitized;
    }

    await doc.save();
    return res.json({ checklist: await enrichChecklistWithActors(doc) });
  } catch (err) {
    console.error('update checklist error:', err);
    return res.status(500).json({ error: 'Failed to update checklist.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const workspaceOwnerId = req.query.workspaceOwnerId || req.body?.workspaceOwnerId;
    const access = await resolveWorkspaceAccess(req.user, workspaceOwnerId);
    if (!access || !canAccessChecklist(access, req.params.id)) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    if (!access.isOwner && !access.permissions.canDoAll && !access.permissions.canCreateChecklist) {
      return res.status(403).json({ error: 'Permission denied: cannot delete checklist.' });
    }

    await ChecklistModel.deleteOne({ ownerId: access.ownerId, clientId: req.params.id });
    return res.json({ ok: true });
  } catch (err) {
    console.error('delete checklist error:', err);
    return res.status(500).json({ error: 'Failed to delete checklist.' });
  }
});

router.post('/:id/payments', async (req, res) => {
  try {
    const access = await resolveWorkspaceAccess(
      req.user,
      req.query.workspaceOwnerId || req.body.workspaceOwnerId
    );
    if (!access || !canAccessChecklist(access, req.params.id)) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    if (!access.isOwner && !access.permissions.canDoAll && !access.permissions.canCreateChecklist) {
      return res.status(403).json({ error: 'Permission denied: cannot add budget payments.' });
    }

    const doc = await ChecklistModel.findOne({ ownerId: access.ownerId, clientId: req.params.id });
    if (!doc) {
      return res.status(404).json({ error: 'Checklist not found.' });
    }

    const amount = Number(req.body.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Payment amount must be greater than 0.' });
    }

    const entry = {
      id: String(req.body.id || `${Date.now()}-pay`),
      amount: Math.round(amount * 100) / 100,
      paymentMethod: req.body.paymentMethod === 'gpay' ? 'gpay' : 'cash',
      timestamp: Number(req.body.timestamp || Date.now()),
      note: req.body.note ? String(req.body.note) : 'Added Budget',
      addedBy: toActorSnapshot(req.user),
    };

    if (doc.payments.some((p) => p.id === entry.id)) {
      return res.json({ checklist: await enrichChecklistWithActors(doc) });
    }

    doc.payments.push(entry);
    doc.budget = Math.round((doc.budget + entry.amount) * 100) / 100;
    await doc.save();

    return res.json({ checklist: await enrichChecklistWithActors(doc) });
  } catch (err) {
    console.error('add payment error:', err);
    return res.status(500).json({ error: 'Failed to add payment.' });
  }
});

router.post('/:id/items', async (req, res) => {
  try {
    const access = await resolveWorkspaceAccess(
      req.user,
      req.query.workspaceOwnerId || req.body.workspaceOwnerId
    );
    if (!access || !canAccessChecklist(access, req.params.id)) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    if (!access.isOwner && !access.permissions.canDoAll && !access.permissions.canAddItems) {
      return res.status(403).json({
        error: 'Permission denied: you can only purchase items and cannot add new items.',
      });
    }

    const doc = await ChecklistModel.findOne({ ownerId: access.ownerId, clientId: req.params.id });
    if (!doc) {
      return res.status(404).json({ error: 'Checklist not found.' });
    }

    const newItem = {
      id: String(req.body.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
      name: String(req.body.name || '').trim(),
      quantity: Math.max(1, Number(req.body.quantity || 1)),
      weight: typeof req.body.weight === 'string' && req.body.weight.trim() ? req.body.weight.trim() : null,
      weightKg: typeof req.body.weightKg === 'number' ? req.body.weightKg : null,
      category: typeof req.body.category === 'string' ? req.body.category.trim() : '',
      isPurchased: false,
      price: null,
      createdAt: Number(req.body.createdAt || Date.now()),
      purchasedAt: null,
      addedBy: toActorSnapshot(req.user),
    };

    if (!newItem.name) {
      return res.status(400).json({ error: 'Product name is required.' });
    }

    if (doc.items.some((i) => i.id === newItem.id)) {
      return res.status(200).json({ checklist: await enrichChecklistWithActors(doc) });
    }

    doc.items.unshift(newItem);
    await doc.save();
    return res.status(201).json({ checklist: await enrichChecklistWithActors(doc) });
  } catch (err) {
    console.error('add item error:', err);
    return res.status(500).json({ error: 'Failed to add item.' });
  }
});

router.patch('/:id/items/:itemId', async (req, res) => {
  try {
    const access = await resolveWorkspaceAccess(
      req.user,
      req.query.workspaceOwnerId || req.body.workspaceOwnerId
    );
    if (!access || !canAccessChecklist(access, req.params.id)) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const doc = await ChecklistModel.findOne({ ownerId: access.ownerId, clientId: req.params.id });
    if (!doc) {
      return res.status(404).json({ error: 'Checklist not found.' });
    }

    const item = doc.items.find((i) => i.id === req.params.itemId);
    if (!item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const isItemStructureEdit =
      req.body.name !== undefined ||
      req.body.quantity !== undefined ||
      req.body.weight !== undefined ||
      req.body.weightKg !== undefined ||
      req.body.category !== undefined;

    const isPurchaseEdit =
      req.body.isPurchased !== undefined ||
      req.body.price !== undefined ||
      req.body.inBill !== undefined;

    if (isItemStructureEdit && !access.isOwner && !access.permissions.canDoAll && !access.permissions.canAddItems) {
      return res.status(403).json({
        error: 'Permission denied: you cannot edit items or quantities in this workspace.',
      });
    }

    if (
      isPurchaseEdit &&
      !access.isOwner &&
      !access.permissions.canDoAll &&
      !access.permissions.canPurchase
    ) {
      return res.status(403).json({
        error: 'Permission denied: you are not allowed to mark items purchased.',
      });
    }

    if (typeof req.body.name === 'string' && req.body.name.trim()) {
      item.name = req.body.name.trim();
    }
    if (typeof req.body.quantity === 'number' && Number.isFinite(req.body.quantity)) {
      item.quantity = Math.max(1, Math.round(req.body.quantity));
    }
    if (req.body.weight === null || typeof req.body.weight === 'string') {
      item.weight =
        typeof req.body.weight === 'string' && req.body.weight.trim()
          ? req.body.weight.trim()
          : null;
    }
    if (req.body.weightKg === null || typeof req.body.weightKg === 'number') {
      item.weightKg = req.body.weightKg;
    }
    if (typeof req.body.category === 'string') {
      item.category = req.body.category.trim();
    }
    if (typeof req.body.isPurchased === 'boolean') {
      item.isPurchased = req.body.isPurchased;
      if (req.body.isPurchased) {
        const isInBill = Boolean(req.body.inBill);
        item.inBill = isInBill;
        item.price = isInBill
          ? null
          : typeof req.body.price === 'number' && Number.isFinite(req.body.price)
            ? Math.round(Math.max(0, req.body.price) * 100) / 100
            : 0;
        item.purchasedAt = Number(req.body.purchasedAt || Date.now());
      } else {
        item.inBill = false;
        item.price = null;
        item.purchasedAt = null;
      }
    }

    await doc.save();
    return res.json({ checklist: await enrichChecklistWithActors(doc) });
  } catch (err) {
    console.error('update item error:', err);
    return res.status(500).json({ error: 'Failed to update item.' });
  }
});

router.delete('/:id/items/:itemId', async (req, res) => {
  try {
    const access = await resolveWorkspaceAccess(
      req.user,
      req.query.workspaceOwnerId || req.body?.workspaceOwnerId
    );
    if (!access || !canAccessChecklist(access, req.params.id)) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    if (!access.isOwner && !access.permissions.canDoAll && !access.permissions.canAddItems) {
      return res.status(403).json({
        error: 'Permission denied: you cannot delete items in this workspace.',
      });
    }

    const doc = await ChecklistModel.findOne({ ownerId: access.ownerId, clientId: req.params.id });
    if (!doc) {
      return res.status(404).json({ error: 'Checklist not found.' });
    }

    doc.items = doc.items.filter((i) => i.id !== req.params.itemId);
    await doc.save();
    return res.json({ checklist: await enrichChecklistWithActors(doc) });
  } catch (err) {
    console.error('delete item error:', err);
    return res.status(500).json({ error: 'Failed to delete item.' });
  }
});

export default router;
