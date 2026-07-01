import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { UserInfo } from '@/lib/types';

function initials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function UserAvatar({
  user,
  className,
}: {
  user?: UserInfo | null;
  className?: string;
}) {
  return (
    <Avatar className={cn('h-7 w-7 border-2 border-background', className)}>
      {user?.image ? <AvatarImage src={user.image} alt={user.full_name} /> : null}
      <AvatarFallback>{initials(user?.full_name || user?.name)}</AvatarFallback>
    </Avatar>
  );
}
