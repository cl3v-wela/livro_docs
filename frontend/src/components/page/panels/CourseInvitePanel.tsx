'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Users, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDebounce } from '@/hooks/use-debounce';
import { api } from '@/lib/api';
import type { CoursePermission } from '@/lib/types';

function entryKey(p: CoursePermission) {
  return p.user ? `user:${p.user}` : `role:${p.role}`;
}

function entryLabel(p: CoursePermission) {
  return p.full_name || p.role_label || p.user || p.role || 'Unknown';
}

export function CourseInvitePanel({
  list,
  onChange,
  enabled,
}: {
  list: CoursePermission[];
  onChange: (next: CoursePermission[]) => void;
  enabled: boolean;
}) {
  const [userQuery, setUserQuery] = useState('');
  const [roleQuery, setRoleQuery] = useState('');
  const debouncedUser = useDebounce(userQuery, 200);
  const debouncedRole = useDebounce(roleQuery, 200);

  const { data: users } = useQuery({
    queryKey: ['mentionable', debouncedUser],
    queryFn: () => api.getMentionableUsers(debouncedUser),
    enabled: enabled && userQuery.length > 0,
  });

  const { data: roles } = useQuery({
    queryKey: ['roles', debouncedRole],
    queryFn: () => api.getAssignableRoles(debouncedRole),
    enabled: enabled && roleQuery.length > 0,
  });

  const addEntry = (entry: CoursePermission) => {
    if (list.some((p) => entryKey(p) === entryKey(entry))) return;
    onChange([...list, entry]);
    setUserQuery('');
    setRoleQuery('');
  };

  if (!enabled) return null;

  return (
    <div className="space-y-3 rounded-lg border border-border/60 bg-accent/20 p-4">
      <div>
        <p className="text-sm font-medium">Invited users & roles</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Only listed users and roles can see and enroll in this course once it is published.
          Use View for learners, Edit or Admin for co-authors.
        </p>
      </div>

      <div className="relative">
        <Input
          value={userQuery}
          onChange={(e) => setUserQuery(e.target.value)}
          placeholder="Add users..."
        />
        {userQuery && (users ?? []).length > 0 && (
          <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
            {users!.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() =>
                  addEntry({ user: u.id, full_name: u.label, level: 'View' })
                }
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
              >
                <Plus className="h-3.5 w-3.5" /> {u.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <Input
          value={roleQuery}
          onChange={(e) => setRoleQuery(e.target.value)}
          placeholder="Add roles..."
        />
        {roleQuery && (roles ?? []).length > 0 && (
          <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
            {roles!.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() =>
                  addEntry({ role: r.id, role_label: r.label, level: 'View' })
                }
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
              >
                <Users className="h-3.5 w-3.5" /> {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <ul className="max-h-52 space-y-1 overflow-y-auto">
        {list.length === 0 ? (
          <li className="text-sm text-muted-foreground">
            No invites yet. Add at least one user or role.
          </li>
        ) : (
          list.map((p) => (
            <li
              key={entryKey(p)}
              className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-sm"
            >
              <span className="min-w-0 flex-1 truncate">{entryLabel(p)}</span>
              {p.role && <span className="text-xs text-muted-foreground">Role</span>}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="rounded border px-2 py-0.5 text-xs hover:bg-accent"
                  >
                    {p.level}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {(['View', 'Edit', 'Admin'] as const).map((lvl) => (
                    <DropdownMenuItem
                      key={lvl}
                      onClick={() =>
                        onChange(
                          list.map((x) =>
                            entryKey(x) === entryKey(p) ? { ...x, level: lvl } : x
                          )
                        )
                      }
                    >
                      {lvl}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                type="button"
                onClick={() => onChange(list.filter((x) => entryKey(x) !== entryKey(p)))}
                className="text-muted-foreground hover:text-destructive"
                aria-label="Remove"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
