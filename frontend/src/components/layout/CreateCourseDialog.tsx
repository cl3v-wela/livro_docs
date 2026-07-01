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
import { useCreateCourse } from '@/lib/queries';
import { SpaceIconPicker } from '@/components/common/livro-icons';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from '@/lib/router';

export function CreateCourseDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [icon, setIcon] = useState('book-open');
  const [summary, setSummary] = useState('');
  const [keyEdited, setKeyEdited] = useState(false);
  const createCourse = useCreateCourse();
  const { toast } = useToast();
  const { goToCourse } = useRouter();

  const deriveKey = (value: string) =>
    value
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 16);

  const reset = () => {
    setName('');
    setKey('');
    setIcon('book-open');
    setSummary('');
    setKeyEdited(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalKey = (key || deriveKey(name)).trim();
    if (!name.trim() || !finalKey) return;
    try {
      const course = await createCourse.mutateAsync({
        course_name: name.trim(),
        course_key: finalKey,
        icon: icon || 'book-open',
        summary: summary.trim() || undefined,
      });
      toast({ title: 'Course created', description: course.course_name });
      onOpenChange(false);
      reset();
      goToCourse(course.name);
    } catch (err) {
      toast({
        title: 'Could not create course',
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
            <DialogTitle>Create course</DialogTitle>
            <DialogDescription>
              Courses organize modules and lessons into a guided learning path.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Course name</label>
              <Input
                autoFocus
                value={name}
                placeholder="Intro to Python"
                onChange={(e) => {
                  setName(e.target.value);
                  if (!keyEdited) setKey(deriveKey(e.target.value));
                }}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Course key</label>
              <Input
                value={key}
                placeholder="PYTHON101"
                onChange={(e) => {
                  setKeyEdited(true);
                  setKey(e.target.value.toUpperCase());
                }}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Icon</label>
              <SpaceIconPicker value={icon} onChange={setIcon} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Summary</label>
              <Textarea
                value={summary}
                placeholder="What will learners get out of this course?"
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createCourse.isPending}>
              {createCourse.isPending ? 'Creating...' : 'Create course'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
