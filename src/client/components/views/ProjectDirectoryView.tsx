import React, { useMemo, useState } from 'react';
import { Plus, Star, Download, X, SlidersHorizontal } from 'lucide-react';
import { downloadCsv } from '../../services/exports';
import { useApp } from '../../context/AppContext';
import { Avatar, PriorityBadge, StatusBadge, formatDate, isOverdue } from '../ui/Badges';
import { Button, SearchInput, Segmented, toolbarSelectClass } from '../ui/Field';
import { PageShell } from '../layout/PageShell';
import { ProjectPriority } from '../../../types';

type Scope = 'all' | 'mine' | 'lead';
type DateFilter = 'all' | 'overdue' | 'week' | 'month' | 'recent';
type SortKey = 'name_asc' | 'name_desc' | 'newest' | 'oldest' | 'code_asc' | 'code_desc' | 'due_asc' | 'due_desc' | 'priority' | 'progress' | 'updated';

const PRIORITY_RANK: Record<ProjectPriority, number> = { urgent: 4, high: 3, medium: 2, low: 1 };

export const ProjectDirectoryView: React.FC = () => {
  const { currentUser, projects, favoriteIds, toggleFavorite, openProject, setIsCreateProjectOpen, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('open');
  const [stageFilter, setStageFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [clientFilter, setClientFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [scope, setScope] = useState<Scope>('all');
  const [sort, setSort] = useState<SortKey>('name_asc');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const canCreate = currentUser?.role === 'admin' || currentUser?.role === 'pm';

  const clientOptions = useMemo(
    () => [...new Set(projects.map((p) => p.clientName).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [projects]
  );
  const categoryOptions = useMemo(
    () => [...new Set(projects.map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [projects]
  );

  const todayStr = new Date().toISOString().split('T')[0];
  const weekStr = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
  const monthStr = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
  const thirtyDaysAgoStr = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

  const q = search.trim().toLowerCase();
  const visible = useMemo(() => {
    return projects
      .filter((p) => (statusFilter === 'all' ? true : statusFilter === 'open' ? p.status === 'active' || p.status === 'on_hold' : p.status === statusFilter))
      .filter((p) => stageFilter === 'all' || (p.stage ?? (p.status === 'completed' ? 'delivered' : 'in_progress')) === stageFilter)
      .filter((p) => priorityFilter === 'all' || p.priority === priorityFilter)
      .filter((p) => clientFilter === 'all' || p.clientName === clientFilter)
      .filter((p) => categoryFilter === 'all' || p.category === categoryFilter)
      .filter((p) => !favoritesOnly || favoriteIds.includes(p.id))
      .filter((p) => {
        if (dateFilter === 'all') return true;
        const closed = p.status === 'completed' || p.status === 'archived';
        if (dateFilter === 'overdue') return isOverdue(p.targetDate, closed);
        if (dateFilter === 'week') return !closed && p.targetDate >= todayStr && p.targetDate <= weekStr;
        if (dateFilter === 'month') return !closed && p.targetDate >= todayStr && p.targetDate <= monthStr;
        if (dateFilter === 'recent') return p.startDate >= thirtyDaysAgoStr;
        return true;
      })
      .filter((p) => scope === 'all' || (scope === 'lead' ? p.leadId === currentUser?.id : p.leadId === currentUser?.id || p.teamMemberIds.includes(currentUser?.id ?? '')))
      .filter((p) => !q || [p.name, p.code, p.clientName, p.category, p.leadName, p.description].some((v) => (v ?? '').toLowerCase().includes(q)))
      .sort((a, b) => {
        if (sort === 'name_desc') return b.name.localeCompare(a.name);
        if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
        if (sort === 'oldest') return a.createdAt.localeCompare(b.createdAt);
        if (sort === 'code_asc') return a.code.localeCompare(b.code);
        if (sort === 'code_desc') return b.code.localeCompare(a.code);
        if (sort === 'due_asc') return a.targetDate.localeCompare(b.targetDate);
        if (sort === 'due_desc') return b.targetDate.localeCompare(a.targetDate);
        if (sort === 'priority') return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        if (sort === 'progress') return b.completionPercentage - a.completionPercentage;
        if (sort === 'updated') return b.updatedAt.localeCompare(a.updatedAt);
        return a.name.localeCompare(b.name);
      });
  }, [
    projects,
    statusFilter,
    stageFilter,
    priorityFilter,
    clientFilter,
    categoryFilter,
    favoritesOnly,
    favoriteIds,
    dateFilter,
    scope,
    currentUser?.id,
    q,
    sort,
    todayStr,
    weekStr,
    monthStr,
    thirtyDaysAgoStr,
  ]);

  const activeFilterCount =
    (stageFilter !== 'all' ? 1 : 0) +
    (priorityFilter !== 'all' ? 1 : 0) +
    (clientFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (dateFilter !== 'all' ? 1 : 0);

  const hasActiveFilters = !!search || statusFilter !== 'open' || activeFilterCount > 0 || favoritesOnly || scope !== 'all';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('open');
    setStageFilter('all');
    setPriorityFilter('all');
    setClientFilter('all');
    setCategoryFilter('all');
    setDateFilter('all');
    setFavoritesOnly(false);
    setScope('all');
  };

  const scopes: Array<{ value: Scope; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'mine', label: "I'm on" },
    ...(currentUser?.role !== 'member' ? [{ value: 'lead' as const, label: 'I lead' }] : []),
  ];

  return (
    <PageShell
      title="All projects"
      description={`${visible.length} of ${projects.length} projects`}
      actions={
        <>
          <Button variant="secondary" className="touch-hidden" onClick={() => downloadCsv('/api/projects/export.csv', 'projects').catch((err) => showToast(err.message, 'error'))} title="All projects you can see, as a spreadsheet">
            <Download size={15} /> Export CSV
          </Button>
          {canCreate && (
            <Button onClick={() => setIsCreateProjectOpen(true)}>
              <Plus size={15} /> New project
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-2 mb-4">
        <div className={`${mobileFiltersOpen ? 'grid grid-cols-2' : 'hidden'} sm:flex sm:flex-wrap items-center gap-2`}>
          <SearchInput value={search} onChange={setSearch} placeholder="Search project name, client, code or lead…" label="Search projects" className="w-full sm:w-80" />
          <Segmented label="Scope" value={scope} onChange={setScope} options={scopes} />
          <button
            type="button"
            onClick={() => setFavoritesOnly((f) => !f)}
            aria-pressed={favoritesOnly}
            className={`h-10 pointer-fine:h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md border text-base pointer-fine:text-meta transition-colors ${
              favoritesOnly ? 'border-accent bg-accent-soft text-accent-ink font-medium' : 'border-line bg-surface text-fg-muted hover:text-fg hover:bg-hover'
            }`}
          >
            <Star size={14} fill={favoritesOnly ? 'currentColor' : 'none'} />
            Starred
          </button>
          <select aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${toolbarSelectClass} flex-1 sm:flex-none`}>
            <option value="open">Status: Active & on hold</option>
            <option value="all">Status: All</option>
            <option value="active">Status: Active</option>
            <option value="on_hold">Status: On hold</option>
            <option value="completed">Status: Completed</option>
            {currentUser?.role !== 'member' && <option value="archived">Status: Archived</option>}
          </select>
          <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={`${toolbarSelectClass} flex-1 sm:flex-none sm:ml-auto`}>
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="name_desc">Sort: Name (Z–A)</option>
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="code_asc">Sort: Code (A–Z)</option>
            <option value="code_desc">Sort: Code (Z–A)</option>
            <option value="due_asc">Sort: Due date (Earliest)</option>
            <option value="due_desc">Sort: Due date (Latest)</option>
            <option value="priority">Sort: Priority (Highest)</option>
            <option value="progress">Sort: Progress</option>
            <option value="updated">Sort: Last updated</option>
          </select>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((o) => !o)}
            aria-expanded={mobileFiltersOpen}
            className={`sm:hidden h-10 px-2.5 inline-flex items-center gap-1.5 rounded-md border text-base transition-colors ${
              activeFilterCount > 0 ? 'border-accent bg-accent-soft text-accent-ink font-medium' : 'border-line bg-surface text-fg-muted hover:text-fg'
            }`}
          >
            <SlidersHorizontal size={14} />
            More{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>

        <div className={`${mobileFiltersOpen ? 'grid grid-cols-2' : 'hidden'} sm:flex sm:flex-wrap items-center gap-2`}>
          <select aria-label="Stage" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className={toolbarSelectClass}>
            <option value="all">Stage: All</option>
            <option value="planning">Stage: Planning</option>
            <option value="in_progress">Stage: In progress</option>
            <option value="review">Stage: Review</option>
            <option value="delivered">Stage: Delivered</option>
          </select>
          <select aria-label="Priority" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className={toolbarSelectClass}>
            <option value="all">Priority: All</option>
            <option value="urgent">Priority: Urgent</option>
            <option value="high">Priority: High</option>
            <option value="medium">Priority: Medium</option>
            <option value="low">Priority: Low</option>
          </select>
          {clientOptions.length > 0 && (
            <select aria-label="Client" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} className={toolbarSelectClass}>
              <option value="all">Client: All</option>
              {clientOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
          {categoryOptions.length > 0 && (
            <select aria-label="Category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={toolbarSelectClass}>
              <option value="all">Category: All</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
          <select aria-label="Date range" value={dateFilter} onChange={(e) => setDateFilter(e.target.value as DateFilter)} className={toolbarSelectClass}>
            <option value="all">Date: Any</option>
            <option value="overdue">Date: Overdue</option>
            <option value="week">Date: Due this week</option>
            <option value="month">Date: Due in 30 days</option>
            <option value="recent">Date: Started last 30 days</option>
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-10 pointer-fine:h-8 px-2.5 inline-flex items-center gap-1 rounded-md text-meta text-fg-muted hover:text-fg hover:bg-hover"
            >
              <X size={13} /> Clear filters
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="py-16 px-6 text-center text-sm text-fg-muted border border-dashed border-line-strong rounded-lg">
          {projects.length === 0
            ? canCreate
              ? 'No projects yet. Create the first one with New project.'
              : "You're not on any project yet. When a project manager adds you to one, it appears here and in the sidebar."
            : 'No projects match these filters.'}
        </div>
      ) : (
        <div className="border border-line rounded-lg overflow-hidden">
          <div className="hidden lg:grid grid-cols-[28px_minmax(0,1fr)_150px_110px_85px_150px_100px_90px] gap-3 px-3 h-8 items-center bg-subtle border-b border-line text-xs font-medium text-fg-faint">
            <span aria-hidden="true" />
            <span>Project</span>
            <span>Client</span>
            <span>Status</span>
            <span>Priority</span>
            <span>Lead</span>
            <span>Target</span>
            <span>Progress</span>
          </div>
          <ul className="divide-y divide-line">
            {visible.map((p) => {
              const fav = favoriteIds.includes(p.id);
              const late = isOverdue(p.targetDate, p.status === 'completed' || p.status === 'archived');
              return (
                <li key={p.id} className="group grid grid-cols-[28px_minmax(0,1fr)_auto] lg:grid-cols-[28px_minmax(0,1fr)_150px_110px_85px_150px_100px_90px] gap-x-3 gap-y-1 px-3 py-2.5 items-center hover:bg-subtle">
                  <button
                    onClick={() => toggleFavorite(p.id)}
                    className={`w-10 h-10 -m-2 pointer-fine:w-6 pointer-fine:h-6 pointer-fine:m-0 flex items-center justify-center rounded hover:bg-hover ${fav ? 'text-tone-amber-fg' : 'text-fg-faint opacity-40 group-hover:opacity-100 focus:opacity-100'}`}
                    aria-label={fav ? `Remove ${p.name} from favorites` : `Add ${p.name} to favorites`}
                    aria-pressed={fav}
                  >
                    <Star size={14} fill={fav ? 'currentColor' : 'none'} />
                  </button>
                  <button onClick={() => openProject(p.id)} className="min-w-0 text-left">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-subtle border border-line font-mono text-[11px] leading-none text-fg-muted shrink-0">
                        {p.code}
                      </span>
                      <span className="text-sm font-medium text-fg truncate hover:underline underline-offset-2">{p.name}</span>
                    </span>
                    <span className="block text-xs text-fg-faint truncate mt-0.5">
                      {p.category}
                      <span className="lg:hidden"> · {p.clientName}</span>
                    </span>
                  </button>
                  <span className="hidden lg:block text-meta text-fg-muted truncate">{p.clientName}</span>
                  <span className="justify-self-end lg:justify-self-start">
                    <StatusBadge status={p.status} />
                  </span>
                  <span className="hidden lg:block">
                    <PriorityBadge priority={p.priority} />
                  </span>
                  <span className="hidden lg:flex items-center gap-1.5 min-w-0 text-meta text-fg-muted">
                    <Avatar src={p.leadAvatar} name={p.leadName} size={18} />
                    <span className="truncate">{p.leadName}</span>
                  </span>
                  <span className={`hidden lg:block text-meta tabular-nums ${late ? 'text-tone-red-fg' : 'text-fg-muted'}`}>{formatDate(p.targetDate)}</span>
                  <span className="hidden lg:flex items-center gap-2">
                    <span className="flex-1 h-1 rounded-full bg-hover overflow-hidden" aria-hidden="true">
                      <span className="block h-full bg-accent" style={{ width: `${p.completionPercentage}%` }} />
                    </span>
                    <span className="text-xs text-fg-faint tabular-nums w-8 text-right">{p.completionPercentage}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </PageShell>
  );
};
