import React from 'react';
import { ArrowLeft, ChevronsRight, HelpCircle, Menu, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOffice } from '../../services/office';
import { BrandMark } from '../ui/BrandMark';
import { Avatar } from '../ui/Badges';

/** Top bar shared by every page: branded mobile app bar + desktop breadcrumb trail & page actions. */
export const TopBar: React.FC<{ crumbs: React.ReactNode[]; actions?: React.ReactNode }> = ({ crumbs, actions }) => {
  const office = useOffice();
  const { currentUser, connection, sidebarCollapsed, setSidebarCollapsed, setMobileNavOpen, setIsProjectPickerOpen, setIsShortcutsOpen, setIsAccountOpen, navigate } = useApp();
  return (
    <header className="h-13 pointer-fine:h-11 shrink-0 flex items-center justify-between gap-2 px-3 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-fg-muted hover:bg-hover hover:text-fg shrink-0"
          aria-label="Open navigation menu"
          title="Menu"
        >
          <Menu size={18} />
        </button>

        {/* Mobile branded header */}
        <button
          onClick={() => navigate({ view: 'home' })}
          className="lg:hidden flex items-center gap-2 min-w-0 text-left"
          aria-label="Go to Home"
        >
          <BrandMark brand={office} size="sm" />
          <span className="text-sm font-semibold tracking-tight text-fg truncate">
            {office?.name ?? 'HandleMyDesk'}
          </span>
        </button>

        {sidebarCollapsed && (
          <button
            onClick={() => setSidebarCollapsed(false)}
            className="hidden lg:flex w-7 h-7 items-center justify-center rounded-md text-fg-muted hover:bg-hover"
            aria-label="Show sidebar (Ctrl+\)"
            title="Show sidebar (Ctrl+\)"
          >
            <ChevronsRight size={16} />
          </button>
        )}
        <nav aria-label="Breadcrumb" className="hidden lg:block min-w-0">
          <ol className="flex items-center gap-1 text-sm min-w-0">
            {crumbs.map((c, i) => (
              // Only the last crumb (usually a long name) shortens; earlier ones stay readable
              <li key={i} className={`flex items-center gap-1 ${i === crumbs.length - 1 ? 'text-fg min-w-0' : 'text-fg-muted shrink-0'}`}>
                {i > 0 && (
                  <span className="text-fg-faint" aria-hidden="true">
                    /
                  </span>
                )}
                <span className="truncate">{c}</span>
              </li>
            ))}
          </ol>
        </nav>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {actions}
        <button
          onClick={() => setIsProjectPickerOpen(true)}
          className="hidden lg:inline-flex items-center gap-2 h-7 px-2.5 rounded-md border border-line bg-subtle/70 hover:bg-hover text-xs text-fg-muted hover:text-fg transition-colors"
          aria-label="Quick search (Ctrl+K)"
          title="Quick search (Ctrl+K)"
        >
          <Search size={13} />
          <span>Search</span>
          <kbd className="font-mono text-[10px] px-1 py-0.5 rounded bg-canvas border border-line text-fg-faint">Ctrl K</kbd>
        </button>
        <span
          className="hidden md:inline-flex items-center gap-1.5 h-7 px-2 rounded-md border border-line bg-subtle/50 text-[11px] font-medium text-fg-muted"
          title={connection === 'online' ? 'Live updates connected' : connection === 'reconnecting' ? 'Reconnecting live updates…' : 'Offline'}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              connection === 'online'
                ? 'bg-tone-green-fg'
                : connection === 'reconnecting'
                  ? 'bg-tone-amber-fg animate-pulse'
                  : 'bg-tone-red-fg'
            }`}
            aria-hidden="true"
          />
          <span>{connection === 'online' ? 'Live' : connection === 'reconnecting' ? 'Syncing' : 'Offline'}</span>
        </span>
        <button
          onClick={() => setIsShortcutsOpen(true)}
          className="hidden lg:inline-flex w-7 h-7 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg transition-colors"
          aria-label="Keyboard shortcuts & help (?)"
          title="Keyboard shortcuts (?)"
        >
          <HelpCircle size={15} />
        </button>
        <button
          onClick={() => setIsProjectPickerOpen(true)}
          className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-fg-muted hover:bg-hover hover:text-fg"
          aria-label="Search"
          title="Search"
        >
          <Search size={18} />
        </button>
        {currentUser && (
          <button
            onClick={() => setIsAccountOpen(true)}
            className="lg:hidden w-9 h-9 flex items-center justify-center rounded-full hover:bg-hover"
            aria-label="Account"
            title={currentUser.name}
          >
            <Avatar src={currentUser.avatar} name={currentUser.name} size={26} />
          </button>
        )}
      </div>
    </header>
  );
};

/** Standard page: top bar, then a scrolling column with a title. */
export const PageShell: React.FC<{
  title: string;
  eyebrow?: string;
  crumb?: string;
  description?: string;
  actions?: React.ReactNode;
  topActions?: React.ReactNode;
  width?: 'narrow' | 'wide';
  children: React.ReactNode;
}> = ({ title, eyebrow, crumb, description, actions, topActions, width = 'wide', children }) => {
  const { canGoBack, goBack, route } = useApp();
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <TopBar crumbs={[crumb ?? title]} actions={topActions} />
      <div className="flex-1 overflow-y-auto">
        <div className={`mx-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-8 animate-page-enter ${width === 'narrow' ? 'max-w-4xl' : 'max-w-6xl'}`}>
          {canGoBack && route.view !== 'home' && (
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 text-meta font-medium text-fg-muted hover:text-fg mb-2 -ml-1.5 px-1.5 py-1 rounded-md hover:bg-hover transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
          )}
          <header className="flex flex-wrap items-end justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
          <div>
            {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-fg">{title}</h1>
            {description && <p className="text-sm text-fg-muted mt-1">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
        {children}
      </div>
    </div>
  </div>
  );
};
