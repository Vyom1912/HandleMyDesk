import React, { useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  SquareCheck,
  Columns3,
  CalendarDays,
  Flag,
  PackageCheck,
  Paperclip,
  StickyNote,
  Link as LinkIcon,
  MessageCircle,
  Users,
  Activity,
  Settings,
  FileText,
} from 'lucide-react';
import { ProjectSection } from '../../../types';

export const SECTION_ICONS: Record<string, React.ElementType> = {
  overview: LayoutDashboard,
  tasks: SquareCheck,
  kanban: Columns3,
  calendar: CalendarDays,
  timeline: Flag,
  deliverables: PackageCheck,
  files: Paperclip,
  notes: StickyNote,
  links: LinkIcon,
  chat: MessageCircle,
  team: Users,
  activity: Activity,
  settings: Settings,
  report: FileText,
};

export type SectionItem = { id: ProjectSection; label: string; count?: number };

/**
 * Unified GitHub-style horizontal underline project navbar.
 * Shows icons, labels, and count badges across mobile, tablet, and desktop
 * with smooth horizontal scrolling on narrow screens.
 */
export const MobileSectionBar: React.FC<{
  sections: SectionItem[];
  active: ProjectSection;
  onOpen: (s: ProjectSection) => void;
  onCopyLink?: () => void;
}> = ({ sections, active, onOpen }) => {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [active]);

  return (
    <nav
      aria-label="Project sections"
      className="-mx-4 sm:mx-0 px-4 sm:px-0 border-b border-line bg-canvas/80 overflow-x-auto no-scrollbar"
    >
      <div className="flex items-center gap-1 min-w-max">
        {sections.map((s) => {
          const isActive = active === s.id;
          const Icon = SECTION_ICONS[s.id] ?? LayoutDashboard;
          return (
            <button
              key={s.id}
              ref={isActive ? activeRef : undefined}
              onClick={() => onOpen(s.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative shrink-0 h-11 pointer-fine:h-10 px-2.5 flex items-center gap-1.5 text-sm whitespace-nowrap transition-colors ${
                isActive ? 'text-fg font-semibold' : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Icon size={15} className={isActive ? 'text-fg' : 'text-fg-faint'} />
              <span>{s.label}</span>
              {s.count !== undefined && s.count > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-subtle border border-line text-[11px] leading-none text-fg-muted tabular-nums">
                  {s.count > 99 ? '99+' : s.count}
                </span>
              )}
              {isActive && <span aria-hidden="true" className="absolute left-1 right-1 bottom-0 h-0.5 bg-accent rounded-full" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
