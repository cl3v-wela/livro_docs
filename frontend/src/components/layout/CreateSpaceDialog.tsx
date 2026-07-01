'use client';

import * as React from 'react';
import { useState } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { useCreateSpace } from '@/lib/queries';
import { SpaceIconPicker } from '@/components/common/livro-icons';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from '@/lib/router';

export function CreateSpaceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [icon, setIcon] = useState('book-open');
  const [description, setDescription] = useState('');
  const [keyEdited, setKeyEdited] = useState(false);
  const createSpace = useCreateSpace();
  const { toast } = useToast();
  const { goToSpace } = useRouter();

  const deriveKey = (value: string) =>
    value
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 12);

  const reset = () => {
    setName('');
    setKey('');
    setIcon('book-open');
    setDescription('');
    setKeyEdited(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalKey = (key || deriveKey(name)).trim();
    if (!name.trim() || !finalKey) return;
    try {
      const space = await createSpace.mutateAsync({
        space_name: name.trim(),
        space_key: finalKey,
        icon: icon || 'book-open',
        description: description.trim() || undefined,
      });
      toast({ title: 'Space created', description: space.space_name });
      onOpenChange(false);
      reset();
      goToSpace(space.name);
    } catch (err) {
      toast({
        title: 'Could not create space',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create space</DialogTitle>
            <DialogDescription>
              Spaces group related pages, like a team or project workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Space name</label>
              <Input
                autoFocus
                value={name}
                placeholder="Engineering"
                onChange={(e) => {
                  setName(e.target.value);
                  if (!keyEdited) setKey(deriveKey(e.target.value));
                }}
                required
              />
            </div>
            <div className="grid grid-cols-[1fr_5rem] gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Space key</label>
                <Input
                  value={key}
                  placeholder="ENG"
                  onChange={(e) => {
                    setKeyEdited(true);
                    setKey(e.target.value.toUpperCase());
                  }}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Icon</label>
              <SpaceIconPicker value={icon} onChange={setIcon} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={description}
                placeholder="What is this space about?"
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createSpace.isPending}>
              {createSpace.isPending ? 'Creating...' : 'Create space'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
