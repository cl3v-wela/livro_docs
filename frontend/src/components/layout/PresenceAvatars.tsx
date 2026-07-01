'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { usePresence } from '@/lib/realtime';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const MAX_SHOWN = 4;

export function PresenceAvatars({ pageId }: { pageId: string | null }) {
  const viewers = usePresence(pageId);

  const { data: avatars } = useQuery({
    queryKey: ['avatars', [...viewers].sort()],
    queryFn: () => api.getUserAvatars(viewers),
    enabled: viewers.length > 0,
    staleTime: 60_000,
  });

  if (viewers.length === 0) return null;

  const shown = viewers.slice(0, MAX_SHOWN);
  const overflow = viewers.length - shown.length;

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {shown.map((u) => (
          <Tooltip key={u}>
            <TooltipTrigger asChild>
              <span>
                <UserAvatar user={avatars?.[u] ?? { name: u, full_name: u, image: null }} />
              </span>
            </TooltipTrigger>
            <TooltipContent>{avatars?.[u]?.full_name ?? u} is viewing</TooltipContent>
          </Tooltip>
        ))}
      </div>
      {overflow > 0 && (
        <span className="ml-2 text-xs text-muted-foreground">+{overflow}</span>
      )}
    </div>
  );
}
