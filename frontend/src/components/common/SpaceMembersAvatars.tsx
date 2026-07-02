"use client";

import { UserAvatar } from "@/components/common/UserAvatar";
import { AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { SpaceMember } from "@/lib/types";

const MAX_SHOWN = 4;

export function SpaceMembersAvatars({
  members,
}: {
  members?: SpaceMember[];
}) {
  if (!members || members.length === 0) return null;

  const shown = members.slice(0, MAX_SHOWN);
  const overflow = members.length - shown.length;

  return (
    <AvatarGroup>
      {shown.map((m) => (
        <Tooltip key={m.user}>
          <TooltipTrigger asChild>
            <span>
              <UserAvatar
                user={{ name: m.user, full_name: m.full_name, image: m.image ?? null }}
                className="h-8 w-8"
              />
            </span>
          </TooltipTrigger>
          <TooltipContent>
            {m.full_name} · {m.level}
          </TooltipContent>
        </Tooltip>
      ))}
      {overflow > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <AvatarGroupCount>+{overflow}</AvatarGroupCount>
          </TooltipTrigger>
          <TooltipContent>
            {members
              .slice(MAX_SHOWN)
              .map((m) => m.full_name)
              .join(", ")}
          </TooltipContent>
        </Tooltip>
      )}
    </AvatarGroup>
  );
}
