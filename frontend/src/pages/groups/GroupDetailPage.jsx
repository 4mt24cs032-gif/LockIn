import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Users,
  MessageSquare,
  BookOpen,
  CheckSquare,
  Send,
  Pin,
  Plus,
  Shield,
  Trash2,
  Edit3,
  UserMinus,
  UserPlus,
  Check,
  X,
  Upload,
  ArrowLeft,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../hooks/useSocket';
import { useDebounce } from '../../hooks/useDebounce';
import {
  getGroupById,
  joinGroup,
  leaveGroup,
  deleteGroup,
  removeMember,
  getJoinRequests,
  respondToJoinRequest,
  createAnnouncement,
  getInviteCandidates,
  inviteToGroup,
} from '../../api/groups';
import { getPosts, createPost } from '../../api/posts';
import { getMaterials, uploadMaterial } from '../../api/materials';
import { getTasks, createTask } from '../../api/tasks';
import { getGroupConversation, getMessages, sendMessage } from '../../api/messages';
import { PostCard } from '../../components/posts/PostCard';
import { MaterialCard } from '../../components/materials/MaterialCard';
import { TaskCard } from '../../components/tasks/TaskCard';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Select } from '../../components/ui/Select';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { getAssetUrl, timeAgo } from '../../utils/helpers';

export function GroupDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [searchParams] = useSearchParams();

  const VALID_TABS = ['posts', 'members', 'materials', 'tasks', 'chat'];
  const tabParam = searchParams.get('tab') || '';
  const initialTab = VALID_TABS.includes(tabParam) ? tabParam : 'posts';

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialTab);

  // Posts & Announcements
  const [posts, setPosts] = useState([]);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostDesc, setNewPostDesc] = useState('');
  const [showPostModal, setShowPostModal] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);

  // Members & Join Requests
  const [joinRequests, setJoinRequests] = useState([]);

  // Invitations (group admin)
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  const [inviteCandidates, setInviteCandidates] = useState([]);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [invitingId, setInvitingId] = useState(null);
  const debouncedInviteSearch = useDebounce(inviteSearch, 300);

  // Materials
  const [materials, setMaterials] = useState([]);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [materialForm, setMaterialForm] = useState({ title: '', subject: '', description: '' });
  const [materialFile, setMaterialFile] = useState(null);

  // Tasks
  const [tasks, setTasks] = useState([]);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    deadline: '',
    priority: 'Medium',
    assignAll: true,
  });

  // Chat
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const chatBottomRef = useRef(null);

  const fetchGroupData = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await getGroupById(id);
      const grp = res.data?.group || res.data;
      setGroup(grp);

      // Load active tab data
      loadTabData(activeTab, grp);
    } catch (err) {
      toast.error('Group not found or error loading group');
      navigate('/groups');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadTabData = async (tab, grpData = group) => {
    if (!grpData) return;
    try {
      if (tab === 'posts') {
        const pRes = await getPosts({ group: id });
        setPosts(pRes.data?.posts || pRes.data || []);
      } else if (tab === 'materials') {
        const mRes = await getMaterials({ group: id });
        setMaterials(mRes.data?.materials || mRes.data || []);
      } else if (tab === 'tasks') {
        const tRes = await getTasks({ group: id });
        setTasks(tRes.data?.tasks || tRes.data || []);
      } else if (tab === 'members') {
        if (grpData.isAdmin) {
          const reqRes = await getJoinRequests(id);
          setJoinRequests(reqRes.data?.requests || reqRes.data || []);
        }
      } else if (tab === 'chat') {
        const convRes = await getGroupConversation(id);
        const conv = convRes.data?.data ?? convRes.data?.conversation ?? convRes.data;
        setConversation(conv);
        if (conv?._id) {
          const msgRes = await getMessages(conv._id);
          const list = msgRes.data?.data ?? msgRes.data?.messages ?? msgRes.data ?? [];
          setMessages(Array.isArray(list) ? list : []);
        }
      }
    } catch (err) {
      console.error('Error loading tab content', err);
    }
  };

  useEffect(() => {
    fetchGroupData();
  }, [id]);

  // While a private-group request is pending, poll so that an admin approving
  // it unlocks the page (and the chat) without a manual reload.
  useEffect(() => {
    if (!group?.isPending) return undefined;

    const timer = setInterval(async () => {
      try {
        const res = await getGroupById(id);
        const grp = res.data?.group || res.data;
        if (grp?.isMember) {
          setGroup(grp);
          loadTabData(activeTab, grp);
          toast.success(`You're in! Welcome to ${grp.name}.`);
        }
      } catch {
        // Ignore transient errors while polling.
      }
    }, 8000);

    return () => clearInterval(timer);
  }, [group?.isPending, id, activeTab]);

  // Keep tab in sync with ?tab= (e.g. notification links to the members tab).
  useEffect(() => {
    if (VALID_TABS.includes(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    if (group) {
      loadTabData(activeTab, group);
    }
  }, [activeTab]);

  // Socket chat listener
  useEffect(() => {
    if (!socket || !conversation?._id) return;

    socket.emit('join_conversation', conversation._id);

    const handleNewMessage = (payload) => {
      const msg = payload?.message || payload;
      const msgConvId = msg?.conversation?._id || msg?.conversation || payload?.conversationId;
      if (msg && msgConvId === conversation._id) {
        setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      }
    };

    socket.on('new_message', handleNewMessage);

    return () => {
      socket.emit('leave_conversation', conversation._id);
      socket.off('new_message', handleNewMessage);
    };
  }, [socket, conversation]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleJoin = async () => {
    try {
      const res = await joinGroup(id);
      toast.success(res.data?.message || 'Joined group!');
      fetchGroupData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to join');
    }
  };

  const handleLeave = async () => {
    if (!window.confirm('Are you sure you want to leave this group?')) return;
    try {
      await leaveGroup(id);
      toast.success('You left the group');
      fetchGroupData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to leave');
    }
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm('Permanently delete this group and all its materials?')) return;
    try {
      await deleteGroup(id);
      toast.success('Group deleted');
      navigate('/groups');
    } catch (err) {
      toast.error('Failed to delete group');
    }
  };

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    if (!announcementText.trim()) return;
    try {
      await createAnnouncement(id, { text: announcementText });
      toast.success('Announcement posted');
      setAnnouncementText('');
      setShowAnnouncementModal(false);
      fetchGroupData();
    } catch (err) {
      toast.error('Failed to post announcement');
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!newPostTitle.trim() || !newPostDesc.trim()) return;
    try {
      await createPost({
        title: newPostTitle,
        description: newPostDesc,
        group: id,
        subject: group.category ? [group.category] : [],
      });
      toast.success('Post created in group');
      setNewPostTitle('');
      setNewPostDesc('');
      setShowPostModal(false);
      loadTabData('posts');
    } catch (err) {
      toast.error('Failed to create post');
    }
  };

  const handleUploadMaterial = async (e) => {
    e.preventDefault();
    if (!materialFile || !materialForm.title) {
      toast.error('Please choose a file and enter a title');
      return;
    }
    try {
      const fd = new FormData();
      fd.append('file', materialFile);
      fd.append('title', materialForm.title);
      fd.append('subject', materialForm.subject || group.category || 'General');
      fd.append('description', materialForm.description);
      fd.append('group', id);

      await uploadMaterial(fd);
      toast.success('Material shared with group!');
      setMaterialForm({ title: '', subject: '', description: '' });
      setMaterialFile(null);
      setShowMaterialModal(false);
      loadTabData('materials');
    } catch (err) {
      toast.error('Failed to upload material');
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskForm.title) return;
    try {
      await createTask({
        title: taskForm.title,
        description: taskForm.description,
        deadline: taskForm.deadline || null,
        priority: taskForm.priority,
        group: id,
        isGroupTask: taskForm.assignAll,
      });
      toast.success('Group task assigned');
      setTaskForm({ title: '', description: '', deadline: '', priority: 'Medium', assignAll: true });
      setShowTaskModal(false);
      loadTabData('tasks');
    } catch (err) {
      toast.error('Failed to create task');
    }
  };

  const handleSendChatMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !conversation?._id) return;
    try {
      const text = chatInput.trim();
      setChatInput('');
      const res = await sendMessage(conversation._id, { content: text });
      const newMsg = res.data?.data ?? res.data?.message ?? res.data;
      if (newMsg?._id) {
        setMessages((prev) => (prev.some((m) => m._id === newMsg._id) ? prev : [...prev, newMsg]));
      }
    } catch (err) {
      toast.error('Failed to send message');
    }
  };

  const handleJoinResponse = async (reqId, status) => {
    try {
      await respondToJoinRequest(id, reqId, status);
      toast.success(`Request ${status}`);
      setJoinRequests((prev) => prev.filter((r) => r._id !== reqId));
      fetchGroupData();
    } catch (err) {
      toast.error('Failed to update request');
    }
  };

  const handleRemoveMember = async (memberId) => {
    if (!window.confirm('Remove this member from the group?')) return;
    try {
      await removeMember(id, memberId);
      toast.success('Member removed');
      fetchGroupData();
    } catch (err) {
      toast.error('Failed to remove member');
    }
  };

  // Load students who can be invited while the invite modal is open.
  useEffect(() => {
    if (!showInviteModal) return undefined;

    let cancelled = false;
    const loadCandidates = async () => {
      setInviteLoading(true);
      try {
        const res = await getInviteCandidates(id, { search: debouncedInviteSearch });
        if (!cancelled) setInviteCandidates(res.data?.users || []);
      } catch (err) {
        if (!cancelled) {
          setInviteCandidates([]);
          toast.error(err.response?.data?.message || 'Failed to load students');
        }
      } finally {
        if (!cancelled) setInviteLoading(false);
      }
    };

    loadCandidates();
    return () => {
      cancelled = true;
    };
  }, [showInviteModal, debouncedInviteSearch, id]);

  const handleInvite = async (candidate) => {
    try {
      setInvitingId(candidate._id);
      const res = await inviteToGroup(id, candidate._id);
      toast.success(res.data?.message || 'Student added to the group');
      setInviteCandidates((prev) => prev.filter((u) => u._id !== candidate._id));
      await fetchGroupData({ silent: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to invite student');
    } finally {
      setInvitingId(null);
    }
  };

  if (loading) {
    return <Spinner fullScreen label="Loading study group..." />;
  }

  const isMember = !!group?.isMember;
  const isAdmin = !!group?.isAdmin;
  const canDelete = isAdmin || user?.role === 'admin';

  return (
    <div className="space-y-6">
      <Link
        to="/groups"
        className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Groups
      </Link>

      {/* Banner & Header */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="relative h-44 sm:h-56 bg-surface-2 overflow-hidden">
          {group.coverImage ? (
            <img
              src={getAssetUrl(group.coverImage)}
              alt={group.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-primary-soft to-accent-soft flex items-center justify-center">
              <Users className="h-16 w-16 text-primary/40" />
            </div>
          )}
          <div className="absolute top-4 right-4 flex gap-2">
            <Badge variant={group.type === 'Private' ? 'peach' : 'accent'}>
              {group.type}
            </Badge>
            {isMember && <Badge variant="accent">Joined</Badge>}
            {isAdmin && <Badge variant="primary">Admin</Badge>}
          </div>
        </div>

        <div className="p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold font-display text-text">{group.name}</h1>
              <p className="text-xs sm:text-sm text-text-muted mt-1 max-w-2xl">
                {group.description || 'No description provided.'}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-text-secondary">
                <span>Category: <strong className="text-text">{group.category}</strong></span>
                {group.semester && <span>• {group.semester}</span>}
                <span>• {group.members?.length || 0} members</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              {isAdmin && (
                <Link to={`/groups/${id}/edit`}>
                  <Button variant="secondary" size="sm">
                    <Edit3 className="h-4 w-4 mr-1" /> Edit
                  </Button>
                </Link>
              )}
              {canDelete && (
                <Button variant="danger" size="sm" onClick={handleDeleteGroup}>
                  <Trash2 className="h-4 w-4 mr-1" /> Delete
                </Button>
              )}
              {isMember ? (
                <Button variant="ghost" size="sm" onClick={handleLeave} className="text-danger hover:bg-danger/10">
                  Leave Group
                </Button>
              ) : group?.isPending ? (
                <Button variant="secondary" size="sm" disabled>
                  Request Pending
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={handleJoin}>
                  {group.type === 'Private' ? 'Request to Join' : 'Join Group'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border gap-6 text-sm font-semibold">
        {[
          { id: 'posts', label: 'Posts & Announcements', icon: MessageSquare },
          { id: 'members', label: `Members (${group.members?.length || 0})`, icon: Users },
          { id: 'materials', label: 'Materials', icon: BookOpen },
          { id: 'tasks', label: 'Tasks', icon: CheckSquare },
          { id: 'chat', label: 'Group Chat', icon: Send },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 py-3 border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-muted hover:text-text'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Posts & Announcements */}
      {activeTab === 'posts' && (
        <div className="space-y-6">
          {/* Pinned Announcements */}
          {group.announcements?.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold font-display uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Pin className="h-3.5 w-3.5 text-warning" /> Pinned Announcements
              </h3>
              {group.announcements.map((ann, idx) => (
                <div key={idx} className="rounded-xl border border-warning/30 bg-warning-soft/20 p-4">
                  <p className="text-sm text-text font-medium">{ann.text}</p>
                  <p className="text-[11px] text-text-muted mt-1">{timeAgo(ann.createdAt)}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold font-display text-text">Group Discussions</h2>
            <div className="flex gap-2">
              {isAdmin && (
                <Button variant="secondary" size="sm" onClick={() => setShowAnnouncementModal(true)}>
                  <Pin className="h-4 w-4 mr-1" /> Post Announcement
                </Button>
              )}
              {isMember && (
                <Button variant="primary" size="sm" onClick={() => setShowPostModal(true)}>
                  <Plus className="h-4 w-4 mr-1" /> New Post
                </Button>
              )}
            </div>
          </div>

          {posts.length > 0 ? (
            <div className="space-y-3">
              {posts.map((p) => (
                <PostCard key={p._id} post={p} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={MessageSquare}
              title="No posts in this group yet"
              description="Start a topic or share a question with your group members."
              action={isMember ? { label: 'Create Post', onClick: () => setShowPostModal(true) } : null}
            />
          )}
        </div>
      )}

      {/* Tab 2: Members & Requests */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold font-display text-text">
              Members ({group.members?.length || 0})
            </h2>
            {isAdmin && (
              <Button variant="primary" size="sm" onClick={() => setShowInviteModal(true)}>
                <UserPlus className="h-4 w-4 mr-1" /> Invite Member
              </Button>
            )}
          </div>

          {/* Join Requests if Admin */}
          {isAdmin && joinRequests.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
              <h3 className="text-sm font-bold text-text">Pending Join Requests ({joinRequests.length})</h3>
              <div className="divide-y divide-border">
                {joinRequests.map((req) => (
                  <div key={req._id} className="py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar src={req.requester?.profilePicture} name={req.requester?.name} size="md" />
                      <div>
                        <p className="text-sm font-semibold text-text">{req.requester?.name}</p>
                        <p className="text-xs text-text-muted">{req.requester?.course}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="primary" size="sm" onClick={() => handleJoinResponse(req._id, 'approved')}>
                        <Check className="h-4 w-4" /> Approve
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleJoinResponse(req._id, 'rejected')}>
                        <X className="h-4 w-4" /> Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {group.members?.map((m) => {
              const u = m.user || m;
              const isGroupAdmin = m.role === 'admin' || group.creator?._id === u?._id;
              return (
                <div key={u?._id} className="rounded-xl border border-border bg-surface p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={u?.profilePicture} name={u?.name} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-text truncate">{u?.name}</p>
                      <p className="text-[11px] text-text-muted truncate">{u?.course || 'Student'}</p>
                      {isGroupAdmin && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-primary font-bold">
                          <Shield className="h-3 w-3" /> Admin
                        </span>
                      )}
                    </div>
                  </div>

                  {isAdmin && u?._id !== user?._id && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(u?._id)}
                      title="Remove member"
                      className="text-text-muted hover:text-danger p-1 rounded-lg cursor-pointer"
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Materials */}
      {activeTab === 'materials' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold font-display text-text">Shared Materials</h2>
            {isMember && (
              <Button variant="primary" size="sm" onClick={() => setShowMaterialModal(true)}>
                <Upload className="h-4 w-4 mr-1" /> Upload to Group
              </Button>
            )}
          </div>

          {materials.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {materials.map((mat) => (
                <MaterialCard key={mat._id} material={mat} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="No materials uploaded to this group"
              description="Share lecture notes, cheatsheets or assignment references."
              action={isMember ? { label: 'Upload File', onClick: () => setShowMaterialModal(true) } : null}
            />
          )}
        </div>
      )}

      {/* Tab 4: Tasks */}
      {activeTab === 'tasks' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold font-display text-text">Group Tasks & Deadlines</h2>
            {isAdmin && (
              <Button variant="primary" size="sm" onClick={() => setShowTaskModal(true)}>
                <Plus className="h-4 w-4 mr-1" /> Assign Group Task
              </Button>
            )}
          </div>

          {tasks.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {tasks.map((t) => (
                <TaskCard key={t._id} task={t} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CheckSquare}
              title="No tasks assigned"
              description="Group admins can assign collaborative deadlines to all members."
              action={isAdmin ? { label: 'Assign Task', onClick: () => setShowTaskModal(true) } : null}
            />
          )}
        </div>
      )}

      {/* Tab 5: Group Chat */}
      {activeTab === 'chat' && (
        <div className="rounded-2xl border border-border bg-surface flex flex-col h-[600px] overflow-hidden">
          <div className="p-4 border-b border-border bg-surface-2/40 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-primary-soft text-primary flex items-center justify-center font-bold">
                #
              </div>
              <div>
                <h3 className="text-sm font-semibold text-text">{group.name} Chat</h3>
                <p className="text-[11px] text-text-muted">Real-time study room</p>
              </div>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length > 0 ? (
              messages.map((msg, i) => {
                const isMe = msg.sender?._id === user?._id || msg.sender === user?._id;
                return (
                  <div key={i} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div className="max-w-[75%] space-y-1">
                      {!isMe && (
                        <p className="text-[10px] text-text-muted font-medium ml-1">
                          {msg.sender?.name || 'Member'}
                        </p>
                      )}
                      <div
                        className={`p-3 rounded-2xl text-sm leading-relaxed ${
                          isMe
                            ? 'bg-primary text-on-primary rounded-br-xs'
                            : 'bg-surface-2 text-text rounded-bl-xs'
                        }`}
                      >
                        {msg.content}
                      </div>
                      <p className={`text-[10px] text-text-muted ${isMe ? 'text-right' : 'text-left'} px-1`}>
                        {timeAgo(msg.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-text-muted">
                No messages yet. Send a greeting to start chatting with your group!
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleSendChatMessage} className="p-3 border-t border-border bg-surface-2/20 flex gap-2">
            <input
              type="text"
              placeholder={isMember ? 'Type a message to the group...' : 'Join the group to chat'}
              value={chatInput}
              disabled={!isMember}
              onChange={(e) => setChatInput(e.target.value)}
              className="flex-1 rounded-xl border border-border bg-input px-4 py-2.5 text-sm text-text placeholder-text-muted focus:border-primary focus:outline-none"
            />
            <Button type="submit" variant="primary" disabled={!isMember || !chatInput.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}

      {/* Modals */}
      {/* 1. Announcement Modal */}
      <Modal isOpen={showAnnouncementModal} onClose={() => setShowAnnouncementModal(false)} title="Post Announcement">
        <form onSubmit={handleCreateAnnouncement} className="space-y-4">
          <Textarea
            label="Announcement Message"
            placeholder="Type your important update for all group members..."
            rows={4}
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowAnnouncementModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Post Announcement
            </Button>
          </div>
        </form>
      </Modal>

      {/* 2. New Post Modal */}
      <Modal isOpen={showPostModal} onClose={() => setShowPostModal(false)} title="Create Post in Group">
        <form onSubmit={handleCreatePost} className="space-y-4">
          <Input
            label="Title"
            placeholder="What's your question or topic?"
            value={newPostTitle}
            onChange={(e) => setNewPostTitle(e.target.value)}
            required
          />
          <Textarea
            label="Content"
            placeholder="Provide context, code, or details..."
            rows={4}
            value={newPostDesc}
            onChange={(e) => setNewPostDesc(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowPostModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Publish Post
            </Button>
          </div>
        </form>
      </Modal>

      {/* 3. Upload Material Modal */}
      <Modal isOpen={showMaterialModal} onClose={() => setShowMaterialModal(false)} title="Upload Study Material">
        <form onSubmit={handleUploadMaterial} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-text mb-1.5 block">File (PDF, DOCX, PPTX, Images)</label>
            <input
              type="file"
              accept=".pdf,.docx,.pptx,.png,.jpg,.jpeg"
              onChange={(e) => setMaterialFile(e.target.files?.[0] || null)}
              className="text-xs text-text file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-on-primary hover:file:bg-primary-hover"
              required
            />
          </div>
          <Input
            label="Title"
            placeholder="e.g. Chapter 4 Lecture Notes"
            value={materialForm.title}
            onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })}
            required
          />
          <Input
            label="Subject"
            placeholder={group.category || 'e.g. Algorithms'}
            value={materialForm.subject}
            onChange={(e) => setMaterialForm({ ...materialForm, subject: e.target.value })}
          />
          <Textarea
            label="Description (Optional)"
            placeholder="Short overview of the material..."
            rows={2}
            value={materialForm.description}
            onChange={(e) => setMaterialForm({ ...materialForm, description: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowMaterialModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Upload
            </Button>
          </div>
        </form>
      </Modal>

      {/* 4. Assign Task Modal */}
      <Modal isOpen={showTaskModal} onClose={() => setShowTaskModal(false)} title="Assign Group Task">
        <form onSubmit={handleCreateTask} className="space-y-4">
          <Input
            label="Task Title"
            placeholder="e.g. Review Week 6 Slides"
            value={taskForm.title}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            required
          />
          <Textarea
            label="Description"
            placeholder="Instructions or requirements..."
            rows={2}
            value={taskForm.description}
            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Deadline"
              type="date"
              value={taskForm.deadline}
              onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
            />
            <Select
              label="Priority"
              value={taskForm.priority}
              onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
              options={[
                { value: 'Low', label: 'Low' },
                { value: 'Medium', label: 'Medium' },
                { value: 'High', label: 'High' },
              ]}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowTaskModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Assign Task
            </Button>
          </div>
        </form>
      </Modal>
      {/* 5. Invite Member Modal */}
      <Modal isOpen={showInviteModal} onClose={() => setShowInviteModal(false)} title="Invite a Student">
        <div className="space-y-4">
          <Input
            label="Search students"
            placeholder="Search by name, email, or course..."
            value={inviteSearch}
            onChange={(e) => setInviteSearch(e.target.value)}
          />

          <div className="max-h-80 overflow-y-auto divide-y divide-border rounded-xl border border-border">
            {inviteLoading ? (
              <div className="flex justify-center p-6">
                <Spinner label="Loading students..." />
              </div>
            ) : inviteCandidates.length === 0 ? (
              <p className="p-6 text-center text-xs text-text-muted">
                {inviteSearch.trim()
                  ? 'No matching students found.'
                  : 'No students available to invite — everyone is already in this group.'}
              </p>
            ) : (
              inviteCandidates.map((candidate) => (
                <div key={candidate._id} className="flex items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      src={candidate.profilePicture}
                      name={candidate.name}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text">{candidate.name}</p>
                      <p className="truncate text-[11px] text-text-muted">
                        {candidate.course || 'Student'}
                        {candidate.yearOfStudy ? ` • Year ${candidate.yearOfStudy}` : ''}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={invitingId === candidate._id}
                    onClick={() => handleInvite(candidate)}
                  >
                    <UserPlus className="mr-1 h-4 w-4" /> Invite
                  </Button>
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end">
            <Button type="button" variant="ghost" onClick={() => setShowInviteModal(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default GroupDetailPage;
