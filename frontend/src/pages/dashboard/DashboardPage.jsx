import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  MessageSquare,
  CheckSquare,
  Plus,
  ArrowRight,
  Sparkles,
  TrendingUp,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getMyGroups, getGroups } from '../../api/groups';
import { getPosts } from '../../api/posts';
import { getMaterials } from '../../api/materials';
import { getTasks, getTaskStats } from '../../api/tasks';
import { GroupCard } from '../../components/groups/GroupCard';
import { PostCard } from '../../components/posts/PostCard';
import { MaterialCard } from '../../components/materials/MaterialCard';
import { TaskCard } from '../../components/tasks/TaskCard';
import { Avatar } from '../../components/ui/Avatar';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

export function DashboardPage() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [myGroups, setMyGroups] = useState([]);
  const [recommendedGroups, setRecommendedGroups] = useState([]);
  const [recentPosts, setRecentPosts] = useState([]);
  const [recentMaterials, setRecentMaterials] = useState([]);
  const [upcomingTasks, setUpcomingTasks] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    pending: 0,
    inProgress: 0,
    postsCount: 0,
    uploadsCount: 0,
  });

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [
          groupsRes,
          allGroupsRes,
          postsRes,
          materialsRes,
          tasksRes,
          statsRes,
        ] = await Promise.allSettled([
          getMyGroups(),
          getGroups({ limit: 4 }),
          getPosts({ limit: 3, sort: 'newest' }),
          getMaterials({ limit: 3, sort: 'newest' }),
          getTasks({ limit: 4 }),
          getTaskStats(),
        ]);

        if (groupsRes.status === 'fulfilled') {
          setMyGroups(groupsRes.value.data?.groups || groupsRes.value.data || []);
        }

        if (allGroupsRes.status === 'fulfilled') {
          const all = allGroupsRes.value.data?.groups || allGroupsRes.value.data || [];
          setRecommendedGroups(all.slice(0, 3));
        }

        if (postsRes.status === 'fulfilled') {
          setRecentPosts(postsRes.value.data?.posts || postsRes.value.data || []);
        }

        if (materialsRes.status === 'fulfilled') {
          setRecentMaterials(materialsRes.value.data?.materials || materialsRes.value.data || []);
        }

        if (tasksRes.status === 'fulfilled') {
          setUpcomingTasks(tasksRes.value.data?.tasks || tasksRes.value.data || []);
        }

        if (statsRes.status === 'fulfilled') {
          setStats(statsRes.value.data || {});
        }
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const totalTasks = stats.total || 0;
  const completedTasks = stats.completed || 0;
  const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-sm">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 h-64 w-64 rounded-full bg-primary-soft blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <Avatar src={user?.profilePicture} name={user?.name} size="xl" />
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-soft text-primary mb-1 border border-primary/20">
                <Sparkles className="h-3 w-3" />
                <span>{user?.college || 'Student'}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-text">
                {getGreeting()}, {user?.name?.split(' ')[0] || 'Scholar'}!
              </h1>
              <p className="text-xs sm:text-sm text-text-muted mt-0.5">
                {user?.course ? `${user.course} • Year ${user.yearOfStudy || 1}` : 'Stay locked in and achieve your academic goals.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <Link
              to="/discussions/create"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-on-primary hover:bg-primary-hover transition-colors shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create Post</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Action Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Link
          to="/discussions/create"
          className="group rounded-2xl border border-border bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary group-hover:scale-105 transition-transform">
            <MessageSquare className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-text">Create Post</h3>
          <p className="text-xs text-text-muted mt-0.5">Start a question or topic</p>
        </Link>

        <Link
          to="/groups/create"
          className="group rounded-2xl border border-border bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface-2"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent group-hover:scale-105 transition-transform">
            <Users className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-text">Create Group</h3>
          <p className="text-xs text-text-muted mt-0.5">Form a new study circle</p>
        </Link>

        <Link
          to="/tasks"
          className="group rounded-2xl border border-border bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky/40 hover:bg-surface-2"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky/15 text-sky group-hover:scale-105 transition-transform">
            <CheckSquare className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-text">Create Task</h3>
          <p className="text-xs text-text-muted mt-0.5">Plan deadlines & goals</p>
        </Link>

        <Link
          to="/materials/upload"
          className="group rounded-2xl border border-border bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-pink/40 hover:bg-surface-2"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink/15 text-pink group-hover:scale-105 transition-transform">
            <BookOpen className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-text">Upload Material</h3>
          <p className="text-xs text-text-muted mt-0.5">Share notes, guide or slides</p>
        </Link>
      </div>

      {/* Main Grid: Left 2 Cols Main Content, Right 1 Col Stats & Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-8">
          {/* My Study Groups */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold font-display text-text">My Study Groups</h2>
                <p className="text-xs text-text-muted">Groups you participate in</p>
              </div>
              <Link
                to="/groups"
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : myGroups.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {myGroups.slice(0, 4).map((group) => (
                  <GroupCard
                    key={group._id}
                    group={group}
                    currentUserId={user?._id || user?.id}
                    isMember={true}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title="No joined groups yet"
                description="Explore public study groups or create one to collaborate with peers."
                action={{ label: 'Explore Groups', onClick: () => window.location.href = '/groups' }}
              />
            )}
          </div>

          {/* Recent Discussions */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold font-display text-text">Recent Discussions</h2>
                <p className="text-xs text-text-muted">Latest student questions & debates</p>
              </div>
              <Link
                to="/discussions"
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : recentPosts.length > 0 ? (
              <div className="space-y-3">
                {recentPosts.map((post) => (
                  <PostCard
                    key={post._id}
                    post={post}
                    currentUserId={user?._id || user?.id}
                    isUpvoted={post.isUpvoted}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={MessageSquare}
                title="No discussions started yet"
                description="Be the first to post a study question or discussion topic."
                action={{ label: 'Start Discussion', onClick: () => window.location.href = '/discussions/create' }}
              />
            )}
          </div>

          {/* Recent Materials */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold font-display text-text">Recent Study Materials</h2>
                <p className="text-xs text-text-muted">Freshly uploaded guides and notes</p>
              </div>
              <Link
                to="/materials"
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : recentMaterials.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {recentMaterials.map((mat) => (
                  <MaterialCard
                    key={mat._id}
                    material={mat}
                    currentUserId={user?._id || user?.id}
                    isHelpful={mat.isHelpful}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={BookOpen}
                title="No materials shared yet"
                description="Upload study sheets, past papers or presentation slides."
                action={{ label: 'Upload Material', onClick: () => window.location.href = '/materials/upload' }}
              />
            )}
          </div>
        </div>

        {/* Right 1 Column: Stats, Upcoming Tasks, Recommended Groups */}
        <div className="space-y-6">
          {/* Study Statistics Card */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold font-display text-text flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-accent" />
                <span>Study Progress</span>
              </h3>
              <span className="text-xs font-semibold text-accent">{progressPercent}% done</span>
            </div>

            <ProgressBar value={progressPercent} variant="success" size="md" />

            <div className="grid grid-cols-2 gap-3 mt-5">
              <div className="rounded-xl border border-border bg-surface-2 p-3 text-center">
                <p className="text-2xl font-bold font-display text-text">{stats.total || 0}</p>
                <p className="text-[11px] text-text-muted mt-0.5">Total Tasks</p>
              </div>
              <div className="rounded-xl border border-border bg-surface-2 p-3 text-center">
                <p className="text-2xl font-bold font-display text-accent">{stats.completed || 0}</p>
                <p className="text-[11px] text-text-muted mt-0.5">Completed</p>
              </div>
              <div className="rounded-xl border border-border bg-surface-2 p-3 text-center">
                <p className="text-2xl font-bold font-display text-primary">{stats.postsCount || 0}</p>
                <p className="text-[11px] text-text-muted mt-0.5">Discussions</p>
              </div>
              <div className="rounded-xl border border-border bg-surface-2 p-3 text-center">
                <p className="text-2xl font-bold font-display text-pink">{stats.uploadsCount || 0}</p>
                <p className="text-[11px] text-text-muted mt-0.5">Uploaded Files</p>
              </div>
            </div>
          </div>

          {/* Upcoming Tasks */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold font-display text-text flex items-center gap-2">
                <Clock className="h-4 w-4 text-warning" />
                <span>Upcoming Tasks</span>
              </h3>
              <Link to="/tasks" className="text-xs font-semibold text-primary hover:underline">
                View all
              </Link>
            </div>

            {upcomingTasks.length > 0 ? (
              <div className="space-y-2.5">
                {upcomingTasks.slice(0, 4).map((task) => (
                  <TaskCard key={task._id} task={task} />
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-text-muted">
                <CheckCircle2 className="h-8 w-8 mx-auto text-accent mb-2 opacity-80" />
                No pending tasks right now. All caught up!
              </div>
            )}
          </div>

          {/* Recommended Groups */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold font-display text-text">Recommended Groups</h3>
              <Link to="/groups" className="text-xs font-semibold text-primary hover:underline">
                Explore
              </Link>
            </div>

            {recommendedGroups.length > 0 ? (
              <div className="space-y-3">
                {recommendedGroups.map((g) => (
                  <Link
                    key={g._id}
                    to={`/groups/${g._id}`}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-surface-2/60 hover:bg-surface-2 hover:border-primary/40 transition-colors"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-semibold text-text truncate">{g.name}</p>
                      <p className="text-[11px] text-text-muted">{g.category} • {g.members?.length || 1} members</p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-text-muted shrink-0" />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted text-center py-4">No recommendations at this time.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
