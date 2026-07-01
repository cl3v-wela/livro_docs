'use client';

import { useEffect, useMemo, useState } from 'react';
import { CircleCheck, CircleX, Trophy, RotateCcw, HelpCircle, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useQuiz, useSubmitQuiz } from '@/lib/queries';
import type { QuizResult } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export function QuizPlayer({ courseKey, lessonId }: { courseKey: string; lessonId: string }) {
  const { data: quiz, isLoading } = useQuiz(lessonId);
  const submit = useSubmitQuiz(courseKey, lessonId);
  const { toast } = useToast();

  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const canRetake = quiz?.allow_retake !== 0;
  const locked = !canRetake && !!quiz?.last_result;

  useEffect(() => {
    if (hydrated || !quiz) return;
    if (quiz.last_result) {
      setResult(quiz.last_result);
      if (quiz.last_result.answers) {
        setAnswers(quiz.last_result.answers);
      }
    }
    setHydrated(true);
  }, [quiz, hydrated]);

  const feedbackByIdx = useMemo(() => {
    const map = new Map<number, QuizResult['feedback'][number]>();
    (result?.feedback ?? []).forEach((f) => map.set(f.idx, f));
    return map;
  }, [result]);

  if (isLoading) {
    return <div className="py-8 text-center text-sm text-muted-foreground">Loading quiz...</div>;
  }

  if (!quiz) {
    return (
      <div className="rounded-xl border border-dashed border-border/60 px-4 py-12 text-center text-sm text-muted-foreground">
        <HelpCircle className="mx-auto mb-2 h-8 w-8 opacity-50" />
        This quiz has no questions yet.
      </div>
    );
  }

  const toggle = (idx: number, optionId: string, multiple: boolean) => {
    if (result) return;
    setAnswers((prev) => {
      const key = String(idx);
      const current = prev[key] ?? [];
      if (multiple) {
        return {
          ...prev,
          [key]: current.includes(optionId)
            ? current.filter((o) => o !== optionId)
            : [...current, optionId],
        };
      }
      return { ...prev, [key]: [optionId] };
    });
  };

  const handleSubmit = async () => {
    try {
      const res = await submit.mutateAsync(answers);
      setResult(res);
    } catch (err) {
      toast({
        title: 'Could not submit quiz',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  const retake = () => {
    setAnswers({});
    setResult(null);
  };

  return (
    <div className="space-y-6">
      {locked && (
        <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-accent/30 px-3 py-2 text-sm text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0" />
          This quiz allows one attempt only. Your submitted answers are shown below.
        </div>
      )}

      {result && (
        <div
          className={cn(
            'flex items-center gap-3 rounded-xl border p-4',
            result.passed
              ? 'border-brand/30 bg-brand-subtle/40'
              : 'border-destructive/30 bg-destructive/5'
          )}
        >
          {result.passed ? (
            <Trophy className="h-8 w-8 shrink-0 text-brand" />
          ) : (
            <CircleX className="h-8 w-8 shrink-0 text-destructive" />
          )}
          <div className="flex-1">
            <p className="font-semibold">
              {result.passed ? 'Passed!' : 'Not quite'} — {Math.round(result.score)}%
            </p>
            <p className="text-sm text-muted-foreground">
              {result.passed
                ? locked
                  ? 'This lesson has been marked complete.'
                  : 'This lesson has been marked complete.'
                : locked
                  ? `You needed ${Math.round(result.passing_score)}% to pass.`
                  : `You need ${Math.round(result.passing_score)}% to pass. Review and try again.`}
            </p>
          </div>
          {canRetake && (
            <Button variant="outline" size="sm" onClick={retake}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Retake
            </Button>
          )}
        </div>
      )}

      {quiz.questions.map((q, i) => {
        const idx = q.idx ?? i + 1;
        const multiple = q.question_type === 'Multiple Choice';
        const selected = answers[String(idx)] ?? [];
        const fb = feedbackByIdx.get(idx);
        return (
          <div key={idx} className="rounded-xl border border-border/60 p-4">
            <div className="mb-3 flex items-start gap-2">
              <span className="text-sm font-semibold text-muted-foreground">{i + 1}.</span>
              <p className="flex-1 font-medium">{q.question_text}</p>
              {fb && (
                <span className="shrink-0">
                  {fb.is_correct ? (
                    <CircleCheck className="h-5 w-5 text-brand" />
                  ) : (
                    <CircleX className="h-5 w-5 text-destructive" />
                  )}
                </span>
              )}
            </div>
            <div className="space-y-2">
              {q.options.map((opt) => {
                const isSelected = selected.includes(opt.id);
                const isCorrect = fb?.correct_options.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={cn(
                      'flex items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors',
                      result
                        ? isCorrect
                          ? 'border-brand/40 bg-brand-subtle/40'
                          : isSelected
                            ? 'border-destructive/40 bg-destructive/5'
                            : 'border-border/60'
                        : isSelected
                          ? 'border-brand/40 bg-accent'
                          : 'border-border/60 hover:bg-accent/50',
                      locked && 'cursor-default'
                    )}
                  >
                    <input
                      type={multiple ? 'checkbox' : 'radio'}
                      name={`q-${idx}`}
                      checked={isSelected}
                      onChange={() => toggle(idx, opt.id, multiple)}
                      disabled={!!result}
                      className="accent-brand"
                    />
                    <span className="flex-1">{opt.text}</span>
                  </label>
                );
              })}
            </div>
            {fb?.explanation && (
              <p className="mt-3 rounded-md bg-accent/50 px-3 py-2 text-sm text-muted-foreground">
                {fb.explanation}
              </p>
            )}
          </div>
        );
      })}

      {!result && (
        <Button onClick={handleSubmit} disabled={submit.isPending}>
          {submit.isPending ? 'Submitting...' : 'Submit answers'}
        </Button>
      )}
    </div>
  );
}
