import api from './axios';

export const getGroups = (params) => api.get('/groups', { params });
export const createGroup = (formData) =>
  api.post('/groups', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
export const getMyGroups = () => api.get('/groups/my');
export const getGroupById = (id) => api.get(`/groups/${id}`);
export const updateGroup = (id, formData) =>
  api.put(`/groups/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
export const deleteGroup = (id) => api.delete(`/groups/${id}`);
export const joinGroup = (id) => api.post(`/groups/${id}/join`);
export const leaveGroup = (id) => api.post(`/groups/${id}/leave`);
export const getGroupMembers = (id) => api.get(`/groups/${id}/members`);
export const removeMember = (groupId, userId) =>
  api.delete(`/groups/${groupId}/members/${userId}`);
export const getJoinRequests = (groupId) => api.get(`/groups/${groupId}/join-requests`);
export const respondToJoinRequest = (groupId, requestId, status) =>
  api.put(`/groups/${groupId}/join-requests/${requestId}`, { status });
export const createAnnouncement = (groupId, data) =>
  api.post(`/groups/${groupId}/announcements`, data);
export const getInviteCandidates = (groupId, params) =>
  api.get(`/groups/${groupId}/invite-candidates`, { params });
export const inviteToGroup = (groupId, userId) =>
  api.post(`/groups/${groupId}/invite`, { userId });
