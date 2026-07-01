'use client';

import {
  BookOpen,
  Box,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  Code2,
  FileText,
  Folder,
  Globe,
  Heart,
  Layers,
  Lightbulb,
  RefreshCw,
  Rocket,
  Settings,
  Star,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const TEMPLATE_ICON_MAP: Record<string, LucideIcon> = {
  'file-text': FileText,
  'clipboard-list': ClipboardList,
  'check-circle': CheckCircle2,
  'book-open': BookOpen,
  'refresh-cw': RefreshCw,
};

export const SPACE_ICON_OPTIONS: { key: string; label: string; Icon: LucideIcon }[] = [
  { key: 'book-open', label: 'Book', Icon: BookOpen },
  { key: 'folder', label: 'Folder', Icon: Folder },
  { key: 'briefcase', label: 'Work', Icon: Briefcase },
  { key: 'users', label: 'Team', Icon: Users },
  { key: 'code', label: 'Code', Icon: Code2 },
  { key: 'rocket', label: 'Launch', Icon: Rocket },
  { key: 'layers', label: 'Layers', Icon: Layers },
  { key: 'globe', label: 'Global', Icon: Globe },
  { key: 'building', label: 'Office', Icon: Building2 },
  { key: 'lightbulb', label: 'Ideas', Icon: Lightbulb },
  { key: 'star', label: 'Star', Icon: Star },
  { key: 'heart', label: 'Heart', Icon: Heart },
  { key: 'zap', label: 'Energy', Icon: Zap },
  { key: 'box', label: 'Box', Icon: Box },
  { key: 'settings', label: 'Settings', Icon: Settings },
];

const SPACE_ICON_MAP = Object.fromEntries(
  SPACE_ICON_OPTIONS.map(({ key, Icon }) => [key, Icon])
) as Record<string, LucideIcon>;

export function getSpaceIcon(key?: string | null): LucideIcon | null {
  if (!key) return null;
  return SPACE_ICON_MAP[key] ?? null;
}

export function getTemplateIcon(key: string): LucideIcon {
  return TEMPLATE_ICON_MAP[key] ?? FileText;
}

export function SpaceIconDisplay({
  icon,
  name,
  className,
  iconClassName,
}: {
  icon?: string | null;
  name: string;
  className?: string;
  iconClassName?: string;
}) {
  const Icon = getSpaceIcon(icon);

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-md bg-brand-subtle text-brand',
        className ?? 'h-6 w-6 text-sm'
      )}
    >
      {Icon ? (
        <Icon className={cn('h-4 w-4', iconClassName)} />
      ) : (
        <span className="text-xs font-semibold text-brand">{name.charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}

export function TemplateIcon({ icon, className }: { icon: string; className?: string }) {
  const Icon = getTemplateIcon(icon);
  return (
    <span
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-md bg-brand-subtle text-brand',
        className
      )}
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}

export function SpaceIconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {SPACE_ICON_OPTIONS.map(({ key, label, Icon }) => {
        const selected = value === key;
        return (
          <button
            key={key}
            type="button"
            title={label}
            onClick={() => onChange(key)}
            className={cn(
              'flex h-10 w-full items-center justify-center rounded-md border transition-colors',
              selected
                ? 'border-brand bg-brand/5 text-foreground'
                : 'border-transparent bg-muted/60 text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" />
          </button>
        );
      })}
    </div>
  );
}
