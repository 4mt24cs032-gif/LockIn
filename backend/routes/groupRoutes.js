'use strict';

const express = require('express');
const { body } = require('express-validator');

const { protect } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { runValidation } = require('../middleware/validate');

const {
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
} = require('../controllers/groupController');

const router = express.Router();

// ─── Validation rules ───────────────────────────────────────────────────────

const createGroupValidation = [
  body('name').trim().notEmpty().withMessage('Group name is required'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('type')
    .optional()
    .isIn(['Public', 'Private'])
    .withMessage('Type must be Public or Private'),
];

// ─── Routes ─────────────────────────────────────────────────────────────────

// GET  /api/groups          → list / search all groups
router.get('/', protect, getGroups);

// POST /api/groups          → create a group (with optional cover image)
router.post(
  '/',
  protect,
  upload.single('coverImage'),
  createGroupValidation,
  runValidation,
  createGroup
);

// GET  /api/groups/my       → groups the current user belongs to
// NOTE: must be before /:id so "my" is not treated as an id param
router.get('/my', protect, getMyGroups);

// GET  /api/groups/:id
router.get('/:id', protect, getGroupById);

// PUT  /api/groups/:id      → update group (admin only)
router.put('/:id', protect, upload.single('coverImage'), updateGroup);

// DELETE /api/groups/:id    → delete group (group admin or platform admin)
router.delete('/:id', protect, deleteGroup);

// POST /api/groups/:id/join
router.post('/:id/join', protect, joinGroup);

// POST /api/groups/:id/leave
router.post('/:id/leave', protect, leaveGroup);

// GET  /api/groups/:id/members
router.get('/:id/members', protect, getGroupMembers);

// DELETE /api/groups/:id/members/:userId  → remove a member (admin only)
router.delete('/:id/members/:userId', protect, removeMember);

// GET  /api/groups/:id/join-requests      → list pending requests (admin only)
router.get('/:id/join-requests', protect, getJoinRequests);

// PUT  /api/groups/:id/join-requests/:requestId  → approve / reject
router.put('/:id/join-requests/:requestId', protect, respondToJoinRequest);

// POST /api/groups/:id/announcements      → create announcement (admin only)
router.post('/:id/announcements', protect, createAnnouncement);

// GET  /api/groups/:id/invite-candidates  → students who can be invited (admin only)
router.get('/:id/invite-candidates', protect, getInviteCandidates);

// POST /api/groups/:id/invite             → invite/add a student directly (admin only)
router.post(
  '/:id/invite',
  protect,
  body('userId').isMongoId().withMessage('A valid student id is required'),
  runValidation,
  inviteToGroup
);

module.exports = router;
