'use client';

import { Bell, CheckCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNotifications, useUnreadCount, useMarkNotificationRead, useMarkAllRead } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { timeAgo } from '@/lib/format';
import { UserAvatar } from '@/components/common/UserAvatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { NotificationItem } from '@/lib/types';

export function NotificationBell() {
  const { data: notifications } = useNotifications();
  const { data: unread } = useUnreadCount();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllRead();
  const { goToPage } = useRouter();

  const open = (n: NotificationItem) => {
    if (!n.read) markRead.mutate(n.name);
    if (n.space && n.document_name) goToPage(n.space, n.document_name);
  };

  const count = unread ?? 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label="Notifications"
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Bell className="h-4 w-4" />
          {count > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
              {count > 9 ? '9+' : count}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-semibold">Notifications</span>
          {count > 0 && (
            <button
              onClick={() => markAll.mutate()}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          )}
        </div>
        <ScrollArea className="max-h-96">
          {(notifications ?? []).length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
          ) : (
            <ul>
              {notifications!.map((n) => (
                <li key={n.name}>
                  <button
                    onClick={() => open(n)}
                    className={cn(
                      'flex w-full items-start gap-2 border-b px-3 py-2.5 text-left text-sm hover:bg-accent/60',
                      !n.read && 'bg-primary/5'
                    )}
                  >
                    <UserAvatar user={n.from_user_info} className="mt-0.5 h-7 w-7" />
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug">{n.subject}</span>
                      <span className="text-xs text-muted-foreground">{timeAgo(n.creation)}</span>
                    </span>
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
