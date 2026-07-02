"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lock, Globe, X, Plus, Users, Settings, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDeleteDialog } from "@/components/common/ConfirmDeleteDialog";
import { useDebounce } from "@/hooks/use-debounce";
import { api } from "@/lib/api";
import {
  useDeleteSpace,
  useSetSpacePermissions,
  useUpdateSpace,
} from "@/lib/queries";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "@/lib/router";
import { cn } from "@/lib/utils";
import { SpaceIconPicker } from "@/components/common/livro-icons";
import type { Space, SpacePermission } from "@/lib/types";

function entryKey(p: SpacePermission) {
  return p.user ? `user:${p.user}` : `role:${p.role}`;
}

function entryLabel(p: SpacePermission) {
  return p.full_name || p.role_label || p.user || p.role || "Unknown";
}

export function SpaceSettingsDialog({
  space,
  open,
  onOpenChange,
}: {
  space: Space;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [tab, setTab] = useState<"general" | "permissions">("general");
  const [spaceName, setSpaceName] = useState(space.space_name);
  const [description, setDescription] = useState(space.description ?? "");
  const [icon, setIcon] = useState(space.icon ?? "book-open");
  const [restricted, setRestricted] = useState(!!space.is_restricted);
  const [list, setList] = useState<SpacePermission[]>(space.permissions ?? []);
  const [userQuery, setUserQuery] = useState("");
  const [roleQuery, setRoleQuery] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const debouncedUser = useDebounce(userQuery, 200);
  const debouncedRole = useDebounce(roleQuery, 200);
  const savePerms = useSetSpacePermissions(space.name);
  const updateSpace = useUpdateSpace();
  const deleteSpace = useDeleteSpace();
  const { goHome } = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setTab("general");
      setSpaceName(space.space_name);
      setDescription(space.description ?? "");
      setIcon(space.icon ?? "book-open");
      setRestricted(!!space.is_restricted);
      setList(space.permissions ?? []);
      setUserQuery("");
      setRoleQuery("");
    }
  }, [open, space]);

  const { data: users } = useQuery({
    queryKey: ["mentionable", debouncedUser],
    queryFn: () => api.getMentionableUsers(debouncedUser),
    enabled: open && restricted && tab === "permissions",
  });

  const { data: roles } = useQuery({
    queryKey: ["roles", debouncedRole],
    queryFn: () => api.getAssignableRoles(debouncedRole),
    enabled: open && restricted && tab === "permissions",
  });

  const addEntry = (entry: SpacePermission) => {
    if (list.some((p) => entryKey(p) === entryKey(entry))) return;
    setList((prev) => [...prev, entry]);
    setUserQuery("");
    setRoleQuery("");
  };

  const saveGeneral = async () => {
    try {
      await updateSpace.mutateAsync({
        name: space.name,
        space_name: spaceName,
        description,
        icon: icon || undefined,
      });
      toast({ title: "Space updated" });
    } catch (err) {
      toast({
        title: "Could not update space",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const savePermissions = async () => {
    try {
      await savePerms.mutateAsync({
        isRestricted: restricted,
        permissions: list,
      });
      toast({ title: "Space permissions updated" });
    } catch (err) {
      toast({
        title: "Could not update permissions",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteSpace.mutateAsync(space.name);
      toast({ title: "Space deleted" });
      onOpenChange(false);
      goHome();
    } catch (err) {
      toast({
        title: "Could not delete space",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" /> Space settings
            </DialogTitle>
            <DialogDescription>
              Manage this space permissions.
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-1 border-b pb-2">
            {(["general", "permissions"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm capitalize",
                  tab === t
                    ? "bg-accent font-medium"
                    : "text-muted-foreground hover:bg-accent/50",
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "general" ? (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <label htmlFor="space-name" className="text-sm font-medium">
                  Name
                </label>
                <Input
                  id="space-name"
                  value={spaceName}
                  onChange={(e) => setSpaceName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="space-icon" className="text-sm font-medium">
                  Icon
                </label>
                <SpaceIconPicker value={icon} onChange={setIcon} />
              </div>
              <div className="space-y-2">
                <label htmlFor="space-desc" className="text-sm font-medium">
                  Description
                </label>
                <Textarea
                  id="space-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="flex justify-between pt-2">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="mr-1 h-4 w-4" /> Delete space
                </Button>
                <Button onClick={saveGeneral} disabled={updateSpace.isPending}>
                  {updateSpace.isPending ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setRestricted(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border p-3 text-left text-sm",
                    !restricted
                      ? "border-brand bg-accent"
                      : "hover:bg-accent/50",
                  )}
                >
                  <Globe className="h-5 w-5 text-muted-foreground" />
                  <span>
                    <span className="block font-medium">Open</span>
                    <span className="text-xs text-muted-foreground">
                      All logged-in users
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => setRestricted(true)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border p-3 text-left text-sm",
                    restricted
                      ? "border-brand bg-accent"
                      : "hover:bg-accent/50",
                  )}
                >
                  <Lock className="h-5 w-5 text-muted-foreground" />
                  <span>
                    <span className="block font-medium">Restricted</span>
                    <span className="text-xs text-muted-foreground">
                      Named users & roles only
                    </span>
                  </span>
                </button>
              </div>

              {restricted && (
                <div className="space-y-3">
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
                            onClick={() =>
                              addEntry({
                                user: u.id,
                                full_name: u.label,
                                level: "View",
                              })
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
                      placeholder="Add roles (groups)..."
                    />
                    {roleQuery && (roles ?? []).length > 0 && (
                      <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
                        {roles!.map((r) => (
                          <button
                            key={r.id}
                            onClick={() =>
                              addEntry({
                                role: r.id,
                                role_label: r.label,
                                level: "View",
                              })
                            }
                            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                          >
                            <Users className="h-3.5 w-3.5" /> {r.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <ul className="max-h-48 space-y-1 overflow-y-auto">
                    {list.length === 0 ? (
                      <li className="text-sm text-muted-foreground">
                        Add users or roles. View = browse, Edit = create pages,
                        Admin = manage space.
                      </li>
                    ) : (
                      list.map((p) => (
                        <li
                          key={entryKey(p)}
                          className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm"
                        >
                          <span className="min-w-0 flex-1 truncate">
                            {entryLabel(p)}
                          </span>
                          {p.role && (
                            <span className="text-xs text-muted-foreground">
                              Role
                            </span>
                          )}
                          <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                              <button className="rounded border px-2 py-0.5 text-xs hover:bg-accent">
                                {p.level}
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {(["View", "Edit", "Admin"] as const).map(
                                (lvl) => (
                                  <DropdownMenuItem
                                    key={lvl}
                                    onClick={() =>
                                      setList((prev) =>
                                        prev.map((x) =>
                                          entryKey(x) === entryKey(p)
                                            ? { ...x, level: lvl }
                                            : x,
                                        ),
                                      )
                                    }
                                  >
                                    {lvl}
                                  </DropdownMenuItem>
                                ),
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                          <button
                            onClick={() =>
                              setList((prev) =>
                                prev.filter((x) => entryKey(x) !== entryKey(p)),
                              )
                            }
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

              <DialogFooter className="px-0">
                <Button variant="ghost" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
                <Button
                  onClick={savePermissions}
                  disabled={savePerms.isPending}
                >
                  {savePerms.isPending ? "Saving..." : "Save permissions"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete space"
        description={
          <>
            Delete &quot;{space.space_name}&quot; and all its pages? This cannot
            be undone.
          </>
        }
        onConfirm={handleDelete}
        pending={deleteSpace.isPending}
      />
    </>
  );
}
