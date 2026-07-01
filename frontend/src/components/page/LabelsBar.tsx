'use client';

import { useState } from 'react';
import { Tag, X, Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useSetLabels } from '@/lib/queries';
import { useRouter } from '@/lib/router';

export function LabelsBar({
  pageId,
  space,
  labels,
  canEdit,
}: {
  pageId: string;
  space: string;
  labels: string[];
  canEdit: boolean;
}) {
  const setLabels = useSetLabels(pageId, space);
  const { goToLabel } = useRouter();
  const [adding, setAdding] = useState(false);
  const [value, setValue] = useState('');

  const commit = () => {
    const label = value.trim();
    if (label && !labels.some((l) => l.toLowerCase() === label.toLowerCase())) {
      setLabels.mutate([...labels, label]);
    }
    setValue('');
    setAdding(false);
  };

  const remove = (label: string) => setLabels.mutate(labels.filter((l) => l !== label));

  if (labels.length === 0 && !canEdit) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {labels.length > 0 && <Tag className="h-3.5 w-3.5 text-muted-foreground" />}
      {labels.map((label) => (
        <span
          key={label}
          className="group inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium"
        >
          <button onClick={() => goToLabel(space, label)} className="hover:text-brand">
            {label}
          </button>
          {canEdit && (
            <button onClick={() => remove(label)} className="text-muted-foreground hover:text-destructive">
              <X className="h-3 w-3" />
            </button>
          )}
        </span>
      ))}
      {canEdit &&
        (adding ? (
          <Input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') {
                setValue('');
                setAdding(false);
              }
            }}
            placeholder="Label..."
            className="h-6 w-28 px-2 py-0 text-xs"
          />
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-accent"
          >
            <Plus className="h-3 w-3" /> Add label
          </button>
        ))}
    </div>
  );
}
