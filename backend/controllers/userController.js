'use strict';

const User = require('../models/User');
const Connection = require('../models/Connection');
const Notification = require('../models/Notification');

const parseTagList = (val) => {
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map((s) => String(s).trim()).filter(Boolean);
      } catch (_) {}
    }
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
};

// ─── setupProfile ─────────────────────────────────────────────────────────────
const setupProfile = async (req, res, next) => {
  try {
    const { bio, skills, interests, subjects, academicGoals } = req.body;

    const updateData = {
      isProfileSetup: true,
    };

    if (bio !== undefined) updateData.bio = bio;
    if (academicGoals !== undefined) updateData.academicGoals = academicGoals;

    if (skills !== undefined) updateData.skills = parseTagList(skills);
    if (interests !== undefined) updateData.interests = parseTagList(interests);
    if (subjects !== undefined) updateData.subjects = parseTagList(subjects);

    // Handle profile picture upload
    if (req.file) {
      updateData.profilePicture = `/uploads/${req.file.filename}`;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updateData, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// ─── updateProfile ────────────────────────────────────────────────────────────
const updateProfile = async (req, res, next) => {
  try {
    const { name, college, course, yearOfStudy, bio, skills, interests, subjects, academicGoals } =
      req.body;

    const updateData = {};

    if (name !== undefined) updateData.name = name;
    if (college !== undefined) updateData.college = college;
    if (course !== undefined) updateData.course = course;
    if (yearOfStudy !== undefined) updateData.yearOfStudy = yearOfStudy;
    if (bio !== undefined) updateData.bio = bio;
    if (academicGoals !== undefined) updateData.academicGoals = academicGoals;

    if (skills !== undefined) updateData.skills = parseTagList(skills);
    if (interests !== undefined) updateData.interests = parseTagList(interests);
    if (subjects !== undefined) updateData.subjects = parseTagList(subjects);

    if (req.file) {
      updateData.profilePicture = `/uploads/${req.file.filename}`;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updateData, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// ─── changePassword ───────────────────────────────────────────────────────────
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ success: false, message: 'currentPassword and newPassword are required' });
    }

    // Fetch user with password field
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = newPassword; // pre-save hook will hash it
    await user.save();

    return res.status(200).json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    next(err);
  }
};

// ─── getUserById ──────────────────────────────────────────────────────────────
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password').lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    let connectionStatus = 'none';
    let isConnected = false;
    if (req.user && req.user._id.toString() !== user._id.toString()) {
      const conn = await Connection.findOne({
        $or: [
          { requester: req.user._id, recipient: user._id },
          { requester: user._id, recipient: req.user._id },
        ],
      }).lean();
      if (conn) {
        if (conn.status === 'accepted') {
          connectionStatus = 'connected';
          isConnected = true;
        } else if (conn.status === 'pending') {
          connectionStatus = 'pending';
        }
      }
    }

    return res.status(200).json({
      success: true,
      user: { ...user, connectionStatus, isConnected },
    });
  } catch (err) {
    next(err);
  }
};

// ─── getStudentPartners ───────────────────────────────────────────────────────
const getStudentPartners = async (req, res, next) => {
  try {
    const {
      department,
      year,
      subject,
      interest,
      search,
      page = 1,
      limit = 12,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));

    // Base filter: exclude admins, blocked users, and self
    const filter = {
      role: { $ne: 'admin' },
      isBlocked: false,
      _id: { $ne: req.user._id },
    };

    if (department) {
      filter.course = { $regex: department, $options: 'i' };
    }
    if (year) {
      filter.yearOfStudy = parseInt(year, 10);
    }
    if (subject) {
      filter.subjects = { $in: [new RegExp(subject, 'i')] };
    }
    if (interest) {
      filter.interests = { $in: [new RegExp(interest, 'i')] };
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
      ];
    }

    const [rawUsers, myConnections] = await Promise.all([
      User.find(filter).select('-password').lean(),
      Connection.find({
        $or: [{ requester: req.user._id }, { recipient: req.user._id }],
      }).lean(),
    ]);

    const connectionMap = new Map();
    const myIdStr = req.user._id.toString();
    for (const c of myConnections) {
      const reqStr = c.requester.toString();
      const recStr = c.recipient.toString();
      const otherId = reqStr === myIdStr ? recStr : reqStr;
      let connStatus = 'none';
      if (c.status === 'accepted') connStatus = 'accepted';
      else if (c.status === 'pending') {
        connStatus = reqStr === myIdStr ? 'pending_sent' : 'pending_received';
      }
      connectionMap.set(otherId, { connectionStatus: connStatus, connectionId: c._id });
    }

    // Calculate match score against the requesting user
    const me = req.user;
    const mySubjects = Array.isArray(me.subjects) ? me.subjects : [];
    const myInterests = Array.isArray(me.interests) ? me.interests : [];

    const scored = rawUsers.map((u) => {
      let score = 0;

      // Same college and course: 30 pts
      if (
        me.college &&
        u.college &&
        me.college.toLowerCase() === u.college.toLowerCase() &&
        me.course &&
        u.course &&
        me.course.toLowerCase() === u.course.toLowerCase()
      ) {
        score += 30;
      }

      // Same year of study: 20 pts
      if (me.yearOfStudy && u.yearOfStudy && me.yearOfStudy === u.yearOfStudy) {
        score += 20;
      }

      // Common subjects: up to 30 pts
      const uSubjects = Array.isArray(u.subjects) ? u.subjects : [];
      if (mySubjects.length > 0 || uSubjects.length > 0) {
        const commonSubjects = mySubjects.filter((s) =>
          uSubjects.some((us) => us.toLowerCase() === s.toLowerCase())
        );
        const maxLen = Math.max(mySubjects.length, uSubjects.length, 1);
        score += (commonSubjects.length / maxLen) * 30;
      }

      // Common interests: up to 20 pts
      const uInterests = Array.isArray(u.interests) ? u.interests : [];
      if (myInterests.length > 0 || uInterests.length > 0) {
        const commonInterests = myInterests.filter((i) =>
          uInterests.some((ui) => ui.toLowerCase() === i.toLowerCase())
        );
        const maxLen = Math.max(myInterests.length, uInterests.length, 1);
        score += (commonInterests.length / maxLen) * 20;
      }

      const connInfo = connectionMap.get(u._id.toString()) || {
        connectionStatus: 'none',
        connectionId: null,
      };
      return {
        ...u,
        matchScore: Math.round(score * 10) / 10,
        connectionStatus: connInfo.connectionStatus,
        connectionId: connInfo.connectionId,
      };
    });

    // Sort by match score descending
    scored.sort((a, b) => b.matchScore - a.matchScore);

    const total = scored.length;
    const pages = Math.ceil(total / limitNum);
    const startIdx = (pageNum - 1) * limitNum;
    const paginated = scored.slice(startIdx, startIdx + limitNum);

    return res.status(200).json({
      success: true,
      users: paginated,
      total,
      page: pageNum,
      pages,
    });
  } catch (err) {
    next(err);
  }
};

// ─── getConnections ───────────────────────────────────────────────────────────
const getConnections = async (req, res, next) => {
  try {
    const connections = await Connection.find({
      $or: [{ requester: req.user._id }, { recipient: req.user._id }],
      status: 'accepted',
    })
      .populate('requester', '-password')
      .populate('recipient', '-password');

    // Return the "other" user in each accepted connection
    const partners = connections.map((conn) => {
      const isRequester = conn.requester._id.toString() === req.user._id.toString();
      const otherUser = isRequester ? conn.recipient : conn.requester;
      return {
        _id: conn._id,
        connectionId: conn._id,
        targetUser: otherUser,
        user: otherUser,
        createdAt: conn.createdAt,
      };
    });

    return res.status(200).json({ success: true, connections: partners, total: partners.length });
  } catch (err) {
    next(err);
  }
};

// ─── getPendingRequests ───────────────────────────────────────────────────────
const getPendingRequests = async (req, res, next) => {
  try {
    const [received, sent] = await Promise.all([
      Connection.find({
        recipient: req.user._id,
        status: 'pending',
      }).populate('requester', '-password'),
      Connection.find({
        requester: req.user._id,
        status: 'pending',
      }).populate('recipient', '-password'),
    ]);

    return res.status(200).json({
      success: true,
      received,
      sent,
      requests: received,
      total: received.length,
    });
  } catch (err) {
    next(err);
  }
};

// ─── sendConnectionRequest ────────────────────────────────────────────────────
const sendConnectionRequest = async (req, res, next) => {
  try {
    const { userId } = req.params;

    if (userId === req.user._id.toString()) {
      return res
        .status(400)
        .json({ success: false, message: 'You cannot connect with yourself' });
    }

    const targetUser = await User.findById(userId).select('-password');
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check if a connection already exists (either direction)
    const existing = await Connection.findOne({
      $or: [
        { requester: req.user._id, recipient: userId },
        { requester: userId, recipient: req.user._id },
      ],
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message:
          existing.status === 'accepted'
            ? 'You are already connected'
            : 'A connection request already exists',
      });
    }

    const connection = await Connection.create({
      requester: req.user._id,
      recipient: userId,
      status: 'pending',
    });

    await Notification.create({
      recipient: userId,
      type: 'connection_request',
      message: `${req.user.name} sent you a study partner connection request`,
      link: '/partners/requests',
    });

    return res.status(201).json({ success: true, connection });
  } catch (err) {
    next(err);
  }
};

// ─── respondToConnection ──────────────────────────────────────────────────────
const respondToConnection = async (req, res, next) => {
  try {
    const { connectionId } = req.params;
    const { status } = req.body;

    if (!['accepted', 'rejected'].includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "status must be 'accepted' or 'rejected'" });
    }

    const connection = await Connection.findById(connectionId);

    if (!connection) {
      return res.status(404).json({ success: false, message: 'Connection request not found' });
    }

    // Only the recipient can respond
    if (connection.recipient.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ success: false, message: 'Not authorized to respond to this request' });
    }

    if (connection.status !== 'pending') {
      return res
        .status(400)
        .json({ success: false, message: 'This request has already been responded to' });
    }

    connection.status = status;
    await connection.save();

    if (status === 'accepted') {
      await Notification.create({
        recipient: connection.requester,
        type: 'connection_accepted',
        message: `${req.user.name} accepted your study partner request`,
        link: `/users/${req.user._id}`,
      });
    }

    return res.status(200).json({ success: true, connection });
  } catch (err) {
    next(err);
  }
};

// ─── searchUsers (admin) ──────────────────────────────────────────────────────
const searchUsers = async (req, res, next) => {
  try {
    const { search, role, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const filter = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }
    if (role) {
      filter.role = role;
    }

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select('-password')
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      users,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  setupProfile,
  updateProfile,
  changePassword,
  getUserById,
  getStudentPartners,
  getConnections,
  getPendingRequests,
  sendConnectionRequest,
  respondToConnection,
  searchUsers,
};
