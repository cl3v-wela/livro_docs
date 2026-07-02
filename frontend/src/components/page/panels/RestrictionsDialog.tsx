'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lock, Globe, X, Plus, Users } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDebounce } from '@/hooks/use-debounce';
import { api } from '@/lib/api';
import { useSetRestrictions } from '@/lib/queries';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import type { PageRestriction } from '@/lib/types';

function entryKey(r: PageRestriction) {
  return r.user ? `user:${r.user}` : `role:${r.role}`;
}

function entryLabel(r: PageRestriction) {
  return r.full_name || r.role_label || r.user || r.role || 'Unknown';
}

export function RestrictionsDialog({
  pageId,
  space,
  initialRestricted,
  initialRestrictions,
  open,
  onOpenChange,
}: {
  pageId: string;
  space: string;
  initialRestricted: boolean;
  initialRestrictions: PageRestriction[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [restricted, setRestricted] = useState(initialRestricted);
  const [list, setList] = useState<PageRestriction[]>(initialRestrictions);
  const [userQuery, setUserQuery] = useState('');
  const [roleQuery, setRoleQuery] = useState('');
  const debouncedUser = useDebounce(userQuery, 200);
  const debouncedRole = useDebounce(roleQuery, 200);
  const save = useSetRestrictions(pageId);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setRestricted(initialRestricted);
      setList(initialRestrictions);
      setUserQuery('');
      setRoleQuery('');
    }
  }, [open, initialRestricted, initialRestrictions]);

  const { data: users } = useQuery({
    queryKey: ['mentionable', debouncedUser, space],
    queryFn: () => api.getMentionableUsers(debouncedUser, space),
    enabled: open && restricted,
  });

  const { data: roles } = useQuery({
    queryKey: ['roles', debouncedRole],
    queryFn: () => api.getAssignableRoles(debouncedRole),
    enabled: open && restricted,
  });

  const addEntry = (entry: PageRestriction) => {
    if (list.some((r) => entryKey(r) === entryKey(entry))) return;
    setList((prev) => [...prev, entry]);
    setUserQuery('');
    setRoleQuery('');
  };

  const handleSave = async () => {
    try {
      await save.mutateAsync({ isRestricted: restricted, restrictions: list });
      toast({ title: 'Restrictions updated' });
      onOpenChange(false);
    } catch (err) {
      toast({
        title: 'Could not update restrictions',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Page restrictions</DialogTitle>
          <DialogDescription>
            Further limit who can view or edit this page within the space.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setRestricted(false)}
              className={cn(
                'flex items-center gap-2 rounded-lg border p-3 text-left text-sm',
                !restricted ? 'border-brand bg-accent' : 'hover:bg-accent/50'
              )}
            >
              <Globe className="h-5 w-5 text-muted-foreground" />
              <span>
                <span className="block font-medium">Open</span>
                <span className="text-xs text-muted-foreground">All space members</span>
              </span>
            </button>
            <button
              onClick={() => setRestricted(true)}
              className={cn(
                'flex items-center gap-2 rounded-lg border p-3 text-left text-sm',
                restricted ? 'border-brand bg-accent' : 'hover:bg-accent/50'
              )}
            >
              <Lock className="h-5 w-5 text-muted-foreground" />
              <span>
                <span className="block font-medium">Restricted</span>
                <span className="text-xs text-muted-foreground">Specific people or roles</span>
              </span>
            </button>
          </div>

          {restricted && (
            <div className="space-y-3">
              <div className="relative">
                <Input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Add people by name..."
                />
                {userQuery && (users ?? []).length > 0 && (
                  <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
                    {users!.map((u) => (
                      <button
                        key={u.id}
                        onClick={() => addEntry({ user: u.id, full_name: u.label, level: 'View' })}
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
                        onClick={() => addEntry({ role: r.id, role_label: r.label, level: 'View' })}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                      >
                        <Users className="h-3.5 w-3.5" /> {r.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <ul className="space-y-1">
                {list.length === 0 ? (
                  <li className="text-sm text-muted-foreground">
                    No one added yet. Only space admins and the page owner can access this page.
                  </li>
                ) : (
                  list.map((r) => (
                    <li
                      key={entryKey(r)}
                      className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate">{entryLabel(r)}</span>
                      {r.role && (
                        <span className="text-xs text-muted-foreground">Role</span>
                      )}
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <button className="rounded border px-2 py-0.5 text-xs hover:bg-accent">
                            {r.level}
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {(['View', 'Edit'] as const).map((lvl) => (
                            <DropdownMenuItem
                              key={lvl}
                              onClick={() =>
                                setList((prev) =>
                                  prev.map((x) =>
                                    entryKey(x) === entryKey(r) ? { ...x, level: lvl } : x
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
                        onClick={() => setList((prev) => prev.filter((x) => entryKey(x) !== entryKey(r)))}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={save.isPending}>
            {save.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
