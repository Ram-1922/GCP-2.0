import { Router } from 'express';
import mongoose from 'mongoose';

import { requireAuth } from '../middleware/auth.js';
import { Connection } from '../models/Connection.js';
import { User } from '../models/User.js';

const router = Router();
router.use(requireAuth);

const USER_PREVIEW_FIELDS = 'userCode name shopName email profilePhoto emailVerified phoneVerified';

function formatUserPreview(userDoc) {
  if (!userDoc) return null;
  return {
    id: String(userDoc._id),
    userCode: userDoc.userCode,
    name: userDoc.name,
    shopName: userDoc.shopName || '',
    email: userDoc.email,
    profilePhoto: userDoc.profilePhoto || null,
    emailVerified: Boolean(userDoc.emailVerified),
    phoneVerified: Boolean(userDoc.phoneVerified),
  };
}

function serializeConnection(conn) {
  return {
    id: String(conn._id),
    status: conn.status,
    checklistAccessMode: conn.checklistAccessMode || 'all',
    allowedChecklistIds: Array.isArray(conn.allowedChecklistIds) ? conn.allowedChecklistIds : [],
    permissions: {
      canDoAll: Boolean(conn.permissions?.canDoAll),
      canCreateChecklist: Boolean(conn.permissions?.canCreateChecklist),
      canAddItems: Boolean(conn.permissions?.canAddItems),
      canPurchase: conn.permissions?.canPurchase !== false,
      canViewHistory: Boolean(conn.permissions?.canViewHistory),
    },
    requester: formatUserPreview(conn.requesterId),
    recipient: formatUserPreview(conn.recipientId),
    createdAt: conn.createdAt ? new Date(conn.createdAt).getTime() : Date.now(),
    updatedAt: conn.updatedAt ? new Date(conn.updatedAt).getTime() : Date.now(),
  };
}

router.get('/', async (req, res) => {
  try {
    const [incomingDocs, outgoingDocs] = await Promise.all([
      Connection.find({ recipientId: req.user._id })
        .populate('requesterId', USER_PREVIEW_FIELDS)
        .populate('recipientId', USER_PREVIEW_FIELDS)
        .sort({ updatedAt: -1 })
        .lean(),
      Connection.find({ requesterId: req.user._id })
        .populate('requesterId', USER_PREVIEW_FIELDS)
        .populate('recipientId', USER_PREVIEW_FIELDS)
        .sort({ updatedAt: -1 })
        .lean(),
    ]);

    const incoming = incomingDocs.map(serializeConnection);
    const outgoing = outgoingDocs.map(serializeConnection);
    const accessibleWorkspaces = outgoing.filter((conn) => conn.status === 'approved');

    return res.json({
      incoming,
      outgoing,
      accessibleWorkspaces,
    });
  } catch (err) {
    console.error('list connections error:', err);
    return res.status(500).json({ error: 'Failed to load connections.' });
  }
});

router.post('/invite', async (req, res) => {
  try {
    const connectorCode =
      typeof req.body.connectorCode === 'string'
        ? req.body.connectorCode.trim().toUpperCase()
        : '';
    const connectorEmail =
      typeof req.body.connectorEmail === 'string'
        ? req.body.connectorEmail.trim().toLowerCase()
        : '';

    if (!connectorCode || !connectorEmail) {
      return res.status(400).json({
        error: 'Both the connector User ID and Email address are required.',
      });
    }

    const targetUser = await User.findOne({
      userCode: connectorCode,
      email: connectorEmail,
    })
      .select('_id')
      .lean();

    if (!targetUser) {
      return res.status(404).json({
        error: 'No user found matching both that User ID and Email address.',
      });
    }

    if (String(targetUser._id) === String(req.user._id)) {
      return res.status(400).json({
        error: 'You cannot send a connection invite to yourself.',
      });
    }

    const existing = await Connection.findOne({
      requesterId: req.user._id,
      recipientId: targetUser._id,
    });

    if (existing) {
      if (existing.status === 'pending') {
        return res.status(409).json({
          error: 'An invite to this user is already pending approval.',
        });
      }
      if (existing.status === 'approved') {
        return res.status(409).json({
          error: 'You are already connected with this user.',
        });
      }
      existing.status = 'pending';
      await existing.save();
      await existing.populate([
        { path: 'requesterId', select: USER_PREVIEW_FIELDS },
        { path: 'recipientId', select: USER_PREVIEW_FIELDS },
      ]);
      return res.status(200).json({ connection: serializeConnection(existing) });
    }

    const created = await Connection.create({
      requesterId: req.user._id,
      recipientId: targetUser._id,
      status: 'pending',
      checklistAccessMode: 'all',
      allowedChecklistIds: [],
      permissions: {
        canDoAll: false,
        canCreateChecklist: false,
        canAddItems: false,
        canPurchase: true,
        canViewHistory: false,
      },
    });

    await created.populate([
      { path: 'requesterId', select: USER_PREVIEW_FIELDS },
      { path: 'recipientId', select: USER_PREVIEW_FIELDS },
    ]);

    return res.status(201).json({ connection: serializeConnection(created) });
  } catch (err) {
    console.error('send invite error:', err);
    return res.status(500).json({ error: 'Failed to send connection invite.' });
  }
});

router.patch('/:connectionId/configure', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.connectionId)) {
      return res.status(400).json({ error: 'Invalid connection ID.' });
    }

    const conn = await Connection.findById(req.params.connectionId);
    if (!conn) {
      return res.status(404).json({ error: 'Connection invite not found.' });
    }

    if (String(conn.recipientId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the invite recipient can configure this connection.' });
    }

    const { status, checklistAccessMode, allowedChecklistIds, permissions } = req.body;

    if (status === 'approved' || status === 'rejected' || status === 'pending') {
      conn.status = status;
    }

    if (checklistAccessMode === 'all' || checklistAccessMode === 'specific') {
      conn.checklistAccessMode = checklistAccessMode;
    }

    if (Array.isArray(allowedChecklistIds)) {
      conn.allowedChecklistIds = allowedChecklistIds.map((id) => String(id));
    }

    if (permissions && typeof permissions === 'object') {
      const canDoAll = Boolean(permissions.canDoAll);
      conn.permissions = {
        canDoAll,
        canCreateChecklist: canDoAll ? true : Boolean(permissions.canCreateChecklist),
        canAddItems: canDoAll ? true : Boolean(permissions.canAddItems),
        canPurchase: canDoAll ? true : Boolean(permissions.canPurchase),
        canViewHistory: Boolean(permissions.canViewHistory),
      };
    }

    await conn.save();
    await conn.populate([
      { path: 'requesterId', select: USER_PREVIEW_FIELDS },
      { path: 'recipientId', select: USER_PREVIEW_FIELDS },
    ]);

    return res.json({ connection: serializeConnection(conn) });
  } catch (err) {
    console.error('configure connection error:', err);
    return res.status(500).json({ error: 'Failed to update connection permissions.' });
  }
});

router.delete('/:connectionId', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.connectionId)) {
      return res.status(400).json({ error: 'Invalid connection ID.' });
    }

    const conn = await Connection.findById(req.params.connectionId);
    if (!conn) {
      return res.status(404).json({ error: 'Connection not found.' });
    }

    const userId = String(req.user._id);
    if (String(conn.requesterId) !== userId && String(conn.recipientId) !== userId) {
      return res.status(403).json({ error: 'Not authorized to remove this connection.' });
    }

    await Connection.deleteOne({ _id: conn._id });
    return res.json({ ok: true });
  } catch (err) {
    console.error('delete connection error:', err);
    return res.status(500).json({ error: 'Failed to remove connection.' });
  }
});

export default router;
