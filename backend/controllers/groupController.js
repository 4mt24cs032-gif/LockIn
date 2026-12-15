'use strict';

const path = require('path');
const fs = require('fs');

const Group = require('../models/Group');
const GroupJoinRequest = require('../models/GroupJoinRequest');
const Material = require('../models/Material');
const Post = require('../models/Post');
const Task = require('../models/Task');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const User = require('../models/User');

// ─── helpers ────────────────────────────────────────────────────────────────

/**
 * Extract the user id from a member entry, whether `user` is a raw ObjectId,
 * a populated User document, or the member entry itself.
 */
function memberUserId(member) {
  if (!member) return null;
  const raw = member.user !== undefined ? member.user : member;
  const id = raw && raw._id ? raw._id : raw;
  return id ? id.toString() : null;
}

/**
 * Return the member sub-document for `userId` in `group.members`, or null.
 * Safe for both populated and non-populated members.
 */
function findMember(group, userId) {
  if (!group || !userId) return null;
  const target = userId.toString();
  return group.members.find((m) => memberUserId(m) === target) || null;
}

/**
 * A user manages a group when they are an admin member OR the original creator.
 * The creator fallback keeps legacy groups (whose creator was not stored as a
 * member) working.
 */
function isGroupAdmin(group, userId) {
  const member = findMember(group, userId);
  if (member && member.role === 'admin') return true;

  const creator = group.creator && group.creator._id ? group.creator._id : group.creator;
  return !!creator && creator.toString() === userId.toString();
}

/**
 * Build a Notification document, save it, and push it to the recipient in
 * real time without throwing on error.
 */
async function createNotification({ recipient, type, message, link }) {
  try {
    const notification = await Notification.create({ recipient, type, message, link });
    try {
      const { getIO } = require('../sockets/index');
      getIO().to(recipient.toString()).emit('new_notification', notification);
    } catch {
      // Socket server may not be running (e.g. during tests); notification is
      // still persisted and will be fetched on next load.
    }
    return notification;
  } catch (err) {
    console.error('[createNotification]', err.message);
    return null;
  }
}

/**
 * Keep the group's chat conversation participants in sync with its members so
 * newly approved/invited members can read and send messages.
 */
async function syncGroupConversation(group) {
  try {
    const conversation = await Conversation.findOne({ type: 'group', group: group._id });
    if (!conversation) return;

    const creator = group.creator && group.creator._id ? group.creator._id : group.creator;
    const participantIds = new Set(
      group.members.map(memberUserId).filter(Boolean)
    );
    if (creator) participantIds.add(creator.toString());

    conversation.participants = Array.from(participantIds);
    await conversation.save();
  } catch (err) {
    console.error('[syncGroupConversation]', err.message);
  }
}

/**
 * Ids of every group admin, always including the creator.
 */
function adminIdsOf(group) {
  const ids = new Set();
  group.members
    .filter((m) => m.role === 'admin')
    .forEach((m) => {
      const id = memberUserId(m);
      if (id) ids.add(id);
    });

  const creator = group.creator && group.creator._id ? group.creator._id : group.creator;
  if (creator) ids.add(creator.toString());

  return Array.from(ids);
}

// ─── controllers ────────────────────────────────────────────────────────────

/**
 * POST /api/groups
 * Auth required. Creates a new group. Handles optional cover image upload.
 */
const createGroup = async (req, res, next) => {
  try {
    const { name, description, category, tags, semester, type } = req.body;

    const coverImage = req.file ? `/uploads/${req.file.filename}` : '';

    // Parse tags if sent as a JSON string (multipart form)
    let parsedTags = tags;
    if (typeof tags === 'string') {
      try {
        parsedTags = JSON.parse(tags);
      } catch {
        parsedTags = tags.split(',').map((t) => t.trim()).filter(Boolean);
      }
    }

    const group = await Group.create({
      name,
      description,
      category,
      tags: parsedTags || [],
      semester,
      type: type || 'Public',
      coverImage,
      creator: req.user._id,
      members: [{ user: req.user._id, role: 'admin' }],
    });

    const populated = await Group.findById(group._id)
      .populate('creator', 'name profilePicture')
      .populate('members.user', 'name profilePicture course');

    return res.status(201).json({ success: true, group: populated });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/groups?search=&category=&page=&limit=
 */
const getGroups = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 12);
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.query.search && req.query.search.trim()) {
      filter.$or = [
        { name: { $regex: req.query.search.trim(), $options: 'i' } },
        { description: { $regex: req.query.search.trim(), $options: 'i' } },
      ];
    }

    if (req.query.category && req.query.category.trim()) {
      filter.category = req.query.category.trim();
    }

    const [groups, total] = await Promise.all([
      Group.find(filter)
        .populate('creator', 'name profilePicture')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Group.countDocuments(filter),
    ]);

    const userId = req.user._id.toString();
    const groupIds = groups.map((g) => g._id);
    const pendingRequests = groupIds.length
      ? await GroupJoinRequest.find({
          group: { $in: groupIds },
          requester: req.user._id,
          status: 'pending',
        })
          .select('group')
          .lean()
      : [];
    const pendingGroupIds = new Set(pendingRequests.map((r) => r.group.toString()));

    const enriched = groups.map((g) => {
      const obj = g.toObject();
      obj.isJoined = !!findMember(g, userId);
      obj.isPending = !obj.isJoined && pendingGroupIds.has(g._id.toString());
      obj.isAdmin = isGroupAdmin(g, userId);
      return obj;
    });

    return res.status(200).json({
      success: true,
      groups: enriched,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/groups/:id
 */
const getGroupById = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id)
      .populate('creator', 'name profilePicture')
      .populate('members.user', 'name profilePicture course');

    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    const userId = req.user._id.toString();
    const memberEntry = findMember(group, userId);
    const creator = group.creator && group.creator._id ? group.creator._id : group.creator;
    const isCreator = !!creator && creator.toString() === userId;

    const obj = group.toObject();
    obj.isMember = !!memberEntry || isCreator;
    obj.isAdmin = isCreator || !!(memberEntry && memberEntry.role === 'admin');

    if (obj.isMember) {
      obj.isPending = false;
    } else {
      obj.isPending = !!(await GroupJoinRequest.exists({
        group: group._id,
        requester: req.user._id,
        status: 'pending',
      }));
    }

    return res.status(200).json({ success: true, group: obj });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/groups/:id
 * Only a group admin can update.
 */
const updateGroup = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only a group admin can update this group' });
    }

    const allowedFields = ['name', 'description', 'category', 'tags', 'semester', 'type'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === 'tags' && typeof req.body[field] === 'string') {
          try {
            group[field] = JSON.parse(req.body[field]);
          } catch {
            group[field] = req.body[field].split(',').map((t) => t.trim()).filter(Boolean);
          }
        } else {
          group[field] = req.body[field];
        }
      }
    });

    if (req.file) {
      group.coverImage = `/uploads/${req.file.filename}`;
    }

    await group.save();

    const updated = await Group.findById(group._id)
      .populate('creator', 'name profilePicture')
      .populate('members.user', 'name profilePicture course');

    return res.status(200).json({ success: true, group: updated });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/groups/:id
 * Group admin OR platform admin (req.user.role === 'admin').
 */
const deleteGroup = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    const isPlatformAdmin = req.user.role === 'admin';
    const isGroupAdminEntry = isGroupAdmin(group, req.user._id);

    if (!isPlatformAdmin && !isGroupAdminEntry) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this group' });
    }

    // Remove related data
    const groupConversations = await Conversation.find({ type: 'group', group: group._id })
      .select('_id')
      .lean();
    const conversationIds = groupConversations.map((c) => c._id);

    await Promise.all([
      Material.deleteMany({ group: group._id }),
      GroupJoinRequest.deleteMany({ group: group._id }),
      Post.deleteMany({ group: group._id }),
      Task.deleteMany({ group: group._id }),
      Message.deleteMany({ conversation: { $in: conversationIds } }),
      Conversation.deleteMany({ _id: { $in: conversationIds } }),
    ]);

    await Group.findByIdAndDelete(group._id);

    return res.status(200).json({ success: true, message: 'Group deleted successfully' });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/groups/:id/join
 */
const joinGroup = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    const userId = req.user._id;
    const alreadyMember = findMember(group, userId);
    const creator = group.creator && group.creator._id ? group.creator._id : group.creator;
    const isCreator = !!creator && creator.toString() === userId.toString();

    if (alreadyMember || isCreator) {
      return res.status(400).json({ success: false, message: 'You are already a member of this group' });
    }

    if (group.type === 'Public') {
      group.members.push({ user: userId, role: 'member' });
      await group.save();
      await syncGroupConversation(group);

      // Notify group creator
      if (creator && creator.toString() !== userId.toString()) {
        await createNotification({
          recipient: creator,
          type: 'group_join',
          message: `${req.user.name} joined your group "${group.name}"`,
          link: `/groups/${group._id}`,
        });
      }

      return res
        .status(200)
        .json({ success: true, message: 'Joined group successfully', isMember: true, isPending: false });
    }

    // Private group – create join request
    const existing = await GroupJoinRequest.findOne({ group: group._id, requester: userId, status: 'pending' });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'You already have a pending request for this group. Wait for an admin to approve it.',
        isPending: true,
      });
    }

    const joinRequest = await GroupJoinRequest.create({ group: group._id, requester: userId });

    // Notify group admin(s)
    await Promise.all(
      adminIdsOf(group).map((adminId) =>
        createNotification({
          recipient: adminId,
          type: 'group_join_request',
          message: `${req.user.name} requested to join your private group "${group.name}"`,
          link: `/groups/${group._id}?tab=members`,
        })
      )
    );

    return res.status(200).json({
      success: true,
      message: 'Join request sent. A group admin must approve it before you can join.',
      joinRequest,
      isMember: false,
      isPending: true,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/groups/:id/leave
 */
const leaveGroup = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    const userId = req.user._id.toString();
    const memberEntry = findMember(group, userId);
    if (!memberEntry) {
      return res.status(400).json({ success: false, message: 'You are not a member of this group' });
    }

    // Guard: last admin cannot leave
    if (memberEntry.role === 'admin') {
      const adminCount = group.members.filter((m) => m.role === 'admin').length;
      if (adminCount === 1) {
        return res.status(400).json({
          success: false,
          message: 'You are the only admin. Transfer admin role to another member before leaving.',
        });
      }
    }

    group.members = group.members.filter((m) => memberUserId(m) !== userId);
    await group.save();
    await syncGroupConversation(group);

    return res.status(200).json({ success: true, message: 'Left group successfully' });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/groups/:id/join-requests
 * Group admin only.
 */
const getJoinRequests = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only a group admin can view join requests' });
    }

    const requests = await GroupJoinRequest.find({ group: group._id, status: 'pending' })
      .populate('requester', 'name profilePicture course')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, requests });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/groups/:id/join-requests/:requestId
 * Group admin. Body: { status: 'approved' | 'rejected' }
 */
const respondToJoinRequest = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only a group admin can respond to join requests' });
    }

    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be "approved" or "rejected"' });
    }

    const joinRequest = await GroupJoinRequest.findById(req.params.requestId);
    if (!joinRequest || joinRequest.group.toString() !== group._id.toString()) {
      return res.status(404).json({ success: false, message: 'Join request not found' });
    }
    if (joinRequest.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'This request has already been responded to' });
    }

    joinRequest.status = status;
    await joinRequest.save();

    if (status === 'approved') {
      const alreadyMember = findMember(group, joinRequest.requester);
      if (!alreadyMember) {
        group.members.push({ user: joinRequest.requester, role: 'member' });
        await group.save();
      }
      await syncGroupConversation(group);

      await createNotification({
        recipient: joinRequest.requester,
        type: 'group_join_approved',
        message: `Your request to join "${group.name}" has been approved!`,
        link: `/groups/${group._id}`,
      });
    } else {
      await createNotification({
        recipient: joinRequest.requester,
        type: 'group_join_rejected',
        message: `Your request to join "${group.name}" was declined.`,
        link: `/groups`,
      });
    }

    return res.status(200).json({ success: true, message: `Join request ${status}`, joinRequest });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/groups/:id/members/:userId
 * Group admin removes a member.
 */
const removeMember = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only a group admin can remove members' });
    }

    const targetId = req.params.userId;

    // Cannot remove yourself through this endpoint
    if (targetId === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Use the leave endpoint to remove yourself' });
    }

    const targetEntry = findMember(group, targetId);
    if (!targetEntry) {
      return res.status(404).json({ success: false, message: 'User is not a member of this group' });
    }

    group.members = group.members.filter((m) => memberUserId(m) !== targetId);
    await group.save();
    await syncGroupConversation(group);

    await createNotification({
      recipient: targetId,
      type: 'group_removed',
      message: `You have been removed from the group "${group.name}"`,
      link: `/groups`,
    });

    return res.status(200).json({ success: true, message: 'Member removed successfully' });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/groups/:id/members
 */
const getGroupMembers = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id).populate('members.user', 'name profilePicture course');
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    return res.status(200).json({ success: true, members: group.members });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/groups/:id/announcements
 * Group admin only. Creates an announcement and notifies all members.
 */
const createAnnouncement = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only a group admin can post announcements' });
    }

    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Announcement text is required' });
    }

    const announcement = { text: text.trim(), pinnedBy: req.user._id, createdAt: new Date() };
    group.announcements.push(announcement);
    await group.save();

    // Notify all members (excluding the admin who posted)
    const adminId = req.user._id.toString();
    const notifyTargets = group.members
      .filter((m) => memberUserId(m) !== adminId)
      .map((m) =>
        createNotification({
          recipient: memberUserId(m),
          type: 'group_announcement',
          message: `New announcement in "${group.name}": ${text.trim().substring(0, 80)}`,
          link: `/groups/${group._id}`,
        })
      );

    await Promise.all(notifyTargets);

    return res.status(201).json({
      success: true,
      message: 'Announcement posted',
      announcement: group.announcements[group.announcements.length - 1],
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/groups/my
 * Returns groups where the authenticated user is a member.
 */
const getMyGroups = async (req, res, next) => {
  try {
    const groups = await Group.find({
      $or: [{ 'members.user': req.user._id }, { creator: req.user._id }],
    })
      .populate('creator', 'name profilePicture')
      .sort({ createdAt: -1 });

    const userId = req.user._id.toString();
    const enriched = groups.map((g) => {
      const obj = g.toObject();
      obj.isMember = true;
      obj.isJoined = true;
      obj.isPending = false;
      obj.isAdmin = isGroupAdmin(g, userId);
      return obj;
    });

    return res.status(200).json({ success: true, groups: enriched });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/groups/:id/invite-candidates?search=
 * Group admin only. Lists students who are not already in the group.
 */
const getInviteCandidates = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only a group admin can invite members' });
    }

    const search = (req.query.search || '').trim();
    const memberIds = group.members.map(memberUserId).filter(Boolean);
    const creator = group.creator && group.creator._id ? group.creator._id : group.creator;
    if (creator) memberIds.push(creator.toString());

    const filter = {
      _id: { $nin: memberIds, $ne: req.user._id },
      role: { $ne: 'admin' },
      isBlocked: false,
    };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { course: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(filter)
      .select('name email course yearOfStudy profilePicture')
      .sort({ name: 1 })
      .limit(20)
      .lean();

    return res.status(200).json({ success: true, users });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/groups/:id/invite
 * Group admin only. Adds a student directly to the group and notifies them.
 * Body: { userId }
 */
const inviteToGroup = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only a group admin can invite members' });
    }

    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'A student must be selected' });
    }

    if (String(userId) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You are already a member of this group' });
    }

    if (findMember(group, userId)) {
      return res.status(400).json({ success: false, message: 'This student is already a member of the group' });
    }

    const invitee = await User.findById(userId).select('name email isBlocked');
    if (!invitee) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    if (invitee.isBlocked) {
      return res.status(400).json({ success: false, message: 'This student account is blocked' });
    }

    group.members.push({ user: invitee._id, role: 'member' });
    await group.save();

    // If they already asked to join, treat the invite as an approval.
    await GroupJoinRequest.updateMany(
      { group: group._id, requester: invitee._id, status: 'pending' },
      { $set: { status: 'approved' } }
    );

    await syncGroupConversation(group);

    await createNotification({
      recipient: invitee._id,
      type: 'group_invite',
      message: `${req.user.name} invited you to join "${group.name}"`,
      link: `/groups/${group._id}`,
    });

    const updated = await Group.findById(group._id)
      .populate('creator', 'name profilePicture')
      .populate('members.user', 'name profilePicture course');

    return res.status(200).json({
      success: true,
      message: `${invitee.name} was added to the group`,
      group: updated,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createGroup,
  getGroups,
  getGroupById,
  updateGroup,
  deleteGroup,
  joinGroup,
  leaveGroup,
  getJoinRequests,
  respondToJoinRequest,
  removeMember,
  getGroupMembers,
  createAnnouncement,
  getMyGroups,
  getInviteCandidates,
  inviteToGroup,
};
