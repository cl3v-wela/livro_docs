'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import { useQuiz, useSaveQuiz } from '@/lib/queries';
import type { QuestionType, QuizQuestion } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

const QUESTION_TYPES: QuestionType[] = ['Single Choice', 'Multiple Choice', 'True False'];

function newId() {
  return 'o' + Math.random().toString(36).slice(2, 8);
}

function blankQuestion(): QuizQuestion {
  return {
    question_text: '',
    question_type: 'Single Choice',
    points: 1,
    options: [
      { id: newId(), text: '' },
      { id: newId(), text: '' },
    ],
    correct_options: [],
    explanation: '',
  };
}

function trueFalseOptions() {
  return [
    { id: 'true', text: 'True' },
    { id: 'false', text: 'False' },
  ];
}

export function QuizEditor({
  courseKey,
  lessonId,
  lessonTitle,
  onSaved,
}: {
  courseKey: string;
  lessonId: string;
  lessonTitle: string;
  onSaved?: () => void;
}) {
  const { data: quiz, isLoading } = useQuiz(lessonId);
  const saveQuiz = useSaveQuiz(courseKey);
  const { toast } = useToast();

  const [title, setTitle] = useState(lessonTitle);
  const [passingScore, setPassingScore] = useState(70);
  const [shuffle, setShuffle] = useState(false);
  const [allowRetake, setAllowRetake] = useState(true);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded) return;
    if (quiz) {
      setTitle(quiz.title || lessonTitle);
      setPassingScore(quiz.passing_score ?? 70);
      setShuffle(!!quiz.shuffle);
      setAllowRetake(quiz.allow_retake !== 0);
      setQuestions(
        quiz.questions.length
          ? quiz.questions.map((q) => ({
              question_text: q.question_text,
              question_type: q.question_type,
              points: q.points || 1,
              options: q.options.length ? q.options : [{ id: newId(), text: '' }],
              correct_options: q.correct_options ?? [],
              explanation: q.explanation ?? '',
            }))
          : [blankQuestion()]
      );
      setLoaded(true);
    } else if (!isLoading) {
      setQuestions([blankQuestion()]);
      setLoaded(true);
    }
  }, [quiz, isLoading, loaded, lessonTitle]);

  const update = (i: number, patch: Partial<QuizQuestion>) =>
    setQuestions((prev) => prev.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));

  const changeType = (i: number, type: QuestionType) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== i) return q;
        if (type === 'True False') {
          return { ...q, question_type: type, options: trueFalseOptions(), correct_options: [] };
        }
        const options = q.options.length >= 2 ? q.options : [{ id: newId(), text: '' }, { id: newId(), text: '' }];
        return { ...q, question_type: type, options };
      })
    );
  };

  const toggleCorrect = (i: number, optionId: string) =>
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== i) return q;
        const multiple = q.question_type === 'Multiple Choice';
        const current = q.correct_options ?? [];
        if (multiple) {
          return {
            ...q,
            correct_options: current.includes(optionId)
              ? current.filter((o) => o !== optionId)
              : [...current, optionId],
          };
        }
        return { ...q, correct_options: [optionId] };
      })
    );

  const addOption = (i: number) =>
    update(i, { options: [...questions[i].options, { id: newId(), text: '' }] });

  const removeOption = (i: number, optionId: string) =>
    update(i, {
      options: questions[i].options.filter((o) => o.id !== optionId),
      correct_options: (questions[i].correct_options ?? []).filter((o) => o !== optionId),
    });

  const setOptionText = (i: number, optionId: string, text: string) =>
    update(i, {
      options: questions[i].options.map((o) => (o.id === optionId ? { ...o, text } : o)),
    });

  const handleSave = async () => {
    const cleaned = questions
      .filter((q) => q.question_text.trim())
      .map((q) => ({
        ...q,
        options: q.options.filter((o) => o.text.trim() || q.question_type === 'True False'),
      }));
    if (cleaned.length === 0) {
      toast({ title: 'Add at least one question', variant: 'destructive' });
      return;
    }
    const missingCorrect = cleaned.find((q) => (q.correct_options ?? []).length === 0);
    if (missingCorrect) {
      toast({ title: 'Each question needs a correct answer', variant: 'destructive' });
      return;
    }
    try {
      await saveQuiz.mutateAsync({
        lesson: lessonId,
        title: title || lessonTitle,
        passing_score: passingScore,
        shuffle: shuffle ? 1 : 0,
        allow_retake: allowRetake ? 1 : 0,
        questions: cleaned,
      });
      toast({ title: 'Quiz saved' });
      onSaved?.();
    } catch (err) {
      toast({
        title: 'Could not save quiz',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  if (isLoading && !loaded) {
    return <div className="py-8 text-center text-sm text-muted-foreground">Loading quiz...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label className="text-sm font-medium">Quiz title</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Passing score (%)</label>
          <Input
            type="number"
            min={0}
            max={100}
            value={passingScore}
            onChange={(e) => setPassingScore(Number(e.target.value))}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={shuffle}
            onChange={(e) => setShuffle(e.target.checked)}
            className="accent-brand"
          />
          Shuffle question order for learners
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={allowRetake}
            onChange={(e) => setAllowRetake(e.target.checked)}
            className="accent-brand"
          />
          Allow retakes
        </label>
      </div>

      <div className="space-y-4">
        {questions.map((q, i) => {
          const multiple = q.question_type === 'Multiple Choice';
          const disableOptionEdits = q.question_type === 'True False';
          return (
            <div key={i} className="rounded-xl border border-border/60 p-4">
              <div className="flex items-start gap-2">
                <GripVertical className="mt-2.5 h-4 w-4 shrink-0 text-muted-foreground/50" />
                <div className="flex-1 space-y-3">
                  <Textarea
                    value={q.question_text}
                    onChange={(e) => update(i, { question_text: e.target.value })}
                    placeholder={`Question ${i + 1}`}
                    rows={2}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={q.question_type}
                      onChange={(e) => changeType(i, e.target.value as QuestionType)}
                      className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    >
                      {QUESTION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5 text-sm">
                      <span className="text-muted-foreground">Points</span>
                      <Input
                        type="number"
                        min={1}
                        value={q.points}
                        onChange={(e) => update(i, { points: Number(e.target.value) || 1 })}
                        className="h-9 w-16"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Options ({multiple ? 'select all correct' : 'select the correct answer'})
                    </p>
                    {q.options.map((opt) => (
                      <div key={opt.id} className="flex items-center gap-2">
                        <input
                          type={multiple ? 'checkbox' : 'radio'}
                          name={`correct-${i}`}
                          checked={(q.correct_options ?? []).includes(opt.id)}
                          onChange={() => toggleCorrect(i, opt.id)}
                          className="accent-brand"
                          aria-label="Mark correct"
                        />
                        <Input
                          value={opt.text}
                          onChange={(e) => setOptionText(i, opt.id, e.target.value)}
                          placeholder="Option text"
                          disabled={disableOptionEdits}
                          className="h-9 flex-1"
                        />
                        {!disableOptionEdits && q.options.length > 2 && (
                          <button
                            onClick={() => removeOption(i, opt.id)}
                            className="rounded p-1.5 text-muted-foreground hover:bg-accent"
                            aria-label="Remove option"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {!disableOptionEdits && (
                      <button
                        onClick={() => addOption(i)}
                        className="flex items-center gap-1 text-sm text-brand hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add option
                      </button>
                    )}
                  </div>

                  <Input
                    value={q.explanation ?? ''}
                    onChange={(e) => update(i, { explanation: e.target.value })}
                    placeholder="Explanation shown after answering (optional)"
                    className="h-9"
                  />
                </div>
                <button
                  onClick={() => setQuestions((prev) => prev.filter((_, idx) => idx !== i))}
                  className="rounded p-1 text-destructive hover:bg-destructive/10"
                  aria-label="Delete question"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" onClick={() => setQuestions((prev) => [...prev, blankQuestion()])}>
          <Plus className="mr-1 h-4 w-4" /> Add question
        </Button>
        <Button onClick={handleSave} disabled={saveQuiz.isPending}>
          {saveQuiz.isPending ? 'Saving...' : 'Save quiz'}
        </Button>
      </div>
    </div>
  );
}
