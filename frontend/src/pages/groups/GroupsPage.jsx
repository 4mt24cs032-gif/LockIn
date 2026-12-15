import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Users, Plus, Search, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import { getGroups, joinGroup, leaveGroup } from '../../api/groups';
import { useAuth } from '../../context/AuthContext';
import { GroupCard } from '../../components/groups/GroupCard';
import { Button } from '../../components/ui/Button';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { useDebounce } from '../../hooks/useDebounce';

const CATEGORIES = [
  'All',
  'Computer Science',
  'Programming',
  'Engineering',
  'Mathematics',
  'Artificial Intelligence',
  'Design',
  'Business',
  'Physics',
  'Psychology',
];

export function GroupsPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const debouncedSearch = useDebounce(search, 300);

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 9,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (category !== 'All') params.category = category;

      const res = await getGroups(params);
      const data = res.data?.groups || res.data || [];
      setGroups(data);
      setTotalPages(res.data?.pages || 1);
    } catch (err) {
      console.error('Failed to load groups', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, [debouncedSearch, category, page]);

  // Refresh membership/pending badges when the user returns to this tab.
  useEffect(() => {
    const refresh = () => fetchGroups();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [debouncedSearch, category, page]);

  const handleJoin = async (group) => {
    try {
      const res = await joinGroup(group._id);
      toast.success(res.data?.message || 'Joined group!');
      fetchGroups();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to join group');
    }
  };

  const handleLeave = async (group) => {
    try {
      await leaveGroup(group._id);
      toast.success('Left group');
      fetchGroups();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to leave group');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-text">Study Groups</h1>
          <p className="text-xs sm:text-sm text-text-muted mt-0.5">
            Join student communities, share course materials & study collectively.
          </p>
        </div>
        <Link to="/groups/create">
          <Button variant="primary">
            <Plus className="h-4 w-4 mr-1.5" />
            Create Group
          </Button>
        </Link>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
          <input
            type="text"
            placeholder="Search groups by name, description, or tags..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-border bg-input pl-10 pr-4 py-2.5 text-sm text-text placeholder-text-muted focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-text focus:border-primary focus:outline-none cursor-pointer"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : groups.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {groups.map((group) => (
              <GroupCard
                key={group._id}
                group={group}
                currentUserId={user?._id || user?.id}
                isMember={group.isJoined}
                isPending={group.isPending}
                onJoin={handleJoin}
                onLeave={handleLeave}
              />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="pt-4 flex justify-center">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={(p) => setPage(p)}
              />
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon={Users}
          title="No groups found"
          description={
            search || category !== 'All'
              ? 'Try adjusting your search criteria or category filter.'
              : 'Be the first to start a study group on LockIn!'
          }
          action={{
            label: 'Create Group',
            onClick: () => (window.location.href = '/groups/create'),
          }}
        />
      )}
    </div>
  );
}

export default GroupsPage;
