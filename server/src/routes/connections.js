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

    const seenMemberIds = new Set();
    const connectedMembers = [];

    for (const conn of [...incoming, ...outgoing]) {
      if (conn.status !== 'approved') continue;
      const otherUser =
        conn.requester?.id === String(req.user._id) ? conn.recipient : conn.requester;
      if (!otherUser || !otherUser.id || seenMemberIds.has(otherUser.id)) continue;
      seenMemberIds.add(otherUser.id);
      connectedMembers.push({
        id: conn.id,
        connectionId: conn.id,
        user: otherUser,
        connectedAt: conn.updatedAt || conn.createdAt,
      });
    }

    return res.json({
      incoming,
      outgoing,
      connectedMembers,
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
        : typeof req.body.userCode === 'string'
          ? req.body.userCode.trim().toUpperCase()
          : '';

    if (!connectorCode) {
      return res.status(400).json({
        error: 'Please enter the User ID (e.g., SK-ABC123) to connect.',
      });
    }

    const targetUser = await User.findOne({ userCode: connectorCode })
      .select('_id')
      .lean();

    if (!targetUser) {
      return res.status(404).json({
        error: `No user found with ID "${connectorCode}".`,
      });
    }

    if (String(targetUser._id) === String(req.user._id)) {
      return res.status(400).json({
        error: 'You cannot send a connection request to yourself.',
      });
    }

    const [directExisting, reverseExisting] = await Promise.all([
      Connection.findOne({
        requesterId: req.user._id,
        recipientId: targetUser._id,
      }),
      Connection.findOne({
        requesterId: targetUser._id,
        recipientId: req.user._id,
      }),
    ]);

    if (directExisting?.status === 'approved' || reverseExisting?.status === 'approved') {
      return res.status(409).json({
        error: 'You are already connected with this user.',
      });
    }

    if (directExisting?.status === 'pending') {
      return res.status(409).json({
        error: 'A connection request to this user is already pending approval.',
      });
    }

    // If the other user already sent us a pending invite, auto-approve so both are connected!
    if (reverseExisting?.status === 'pending') {
      reverseExisting.status = 'approved';
      await reverseExisting.save();
      await reverseExisting.populate([
        { path: 'requesterId', select: USER_PREVIEW_FIELDS },
        { path: 'recipientId', select: USER_PREVIEW_FIELDS },
      ]);
      return res.status(200).json({
        connection: serializeConnection(reverseExisting),
        autoApproved: true,
      });
    }

    if (directExisting) {
      directExisting.status = 'pending';
      await directExisting.save();
      await directExisting.populate([
        { path: 'requesterId', select: USER_PREVIEW_FIELDS },
        { path: 'recipientId', select: USER_PREVIEW_FIELDS },
      ]);
      return res.status(200).json({ connection: serializeConnection(directExisting) });
    }

    const created = await Connection.create({
      requesterId: req.user._id,
      recipientId: targetUser._id,
      status: 'pending',
    });

    await created.populate([
      { path: 'requesterId', select: USER_PREVIEW_FIELDS },
      { path: 'recipientId', select: USER_PREVIEW_FIELDS },
    ]);

    return res.status(201).json({ connection: serializeConnection(created) });
  } catch (err) {
    console.error('send invite error:', err);
    return res.status(500).json({ error: 'Failed to send connection request.' });
  }
});

async function handleRespond(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.connectionId)) {
      return res.status(400).json({ error: 'Invalid connection ID.' });
    }

    const conn = await Connection.findById(req.params.connectionId);
    if (!conn) {
      return res.status(404).json({ error: 'Connection request not found.' });
    }

    if (String(conn.recipientId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the recipient can respond to this request.' });
    }

    const { status } = req.body;
    if (status === 'approved' || status === 'rejected' || status === 'pending') {
      conn.status = status;
    }

    await conn.save();
    await conn.populate([
      { path: 'requesterId', select: USER_PREVIEW_FIELDS },
      { path: 'recipientId', select: USER_PREVIEW_FIELDS },
    ]);

    return res.json({ connection: serializeConnection(conn) });
  } catch (err) {
    console.error('respond connection error:', err);
    return res.status(500).json({ error: 'Failed to update connection.' });
  }
}

router.patch('/:connectionId/configure', handleRespond);
router.patch('/:connectionId/respond', handleRespond);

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
