import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Send,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AssignmentSubmission,
  ObjectiveQuestion,
  TeacherAssignment,
  TeacherPortalWorkspace,
} from '../../../shared/teacherPortalTypes';

interface TeacherAssignmentsModuleProps {
  workspace: TeacherPortalWorkspace;
  initialAssignmentId?: string;
  onCreateAssignment: (input: {
    title: string;
    description: string;
    classId: string;
    type: 'objective' | 'written' | 'mixed';
    dueDate: string;
    distributed?: boolean;
    objectiveQuestions?: Array<{
      prompt: string;
      options: string[];
      correctIndex: number;
      points?: number;
      explanation?: string;
    }>;
    writtenPrompt?: string;
    writtenMaxPoints?: number;
  }) => Promise<void>;
  onRecordSubmission: (
    assignmentId: string,
    input: { studentId: string; objectiveAnswers?: number[]; writtenPromptResponse?: string }
  ) => Promise<void>;
  onGradeWritten: (
    assignmentId: string,
    submissionId: string,
    input: { writtenScore: number; teacherFeedback: string }
  ) => Promise<void>;
}

export function TeacherAssignmentsModule({
  workspace,
  initialAssignmentId,
  onCreateAssignment,
  onRecordSubmission,
  onGradeWritten,
}: TeacherAssignmentsModuleProps) {
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>(
    () => initialAssignmentId || workspace.assignments[0]?.id || ''
  );
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string>('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showRecordSubmission, setShowRecordSubmission] = useState(false);
  const [busy, setBusy] = useState(false);

  // Create Assignment State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState(() => workspace.classrooms[0]?.id || '');
  const [asgType, setAsgType] = useState<'objective' | 'written' | 'mixed'>('mixed');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return d.toISOString().slice(0, 10);
  });
  const [writtenPrompt, setWrittenPrompt] = useState('');
  const [writtenMaxPoints, setWrittenMaxPoints] = useState(6);
  const [questions, setQuestions] = useState<
    Array<{ prompt: string; options: [string, string, string, string]; correctIndex: number; points: number }>
  >([
    {
      prompt: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      points: 2,
    },
  ]);

  // Review Written State
  const [reviewScore, setReviewScore] = useState<number>(0);
  const [reviewFeedback, setReviewFeedback] = useState('');

  // Record Student Submission State
  const [recordStudentId, setRecordStudentId] = useState('');
  const [recordAnswers, setRecordAnswers] = useState<number[]>([]);
  const [recordWrittenText, setRecordWrittenText] = useState('');

  useEffect(() => {
    if (initialAssignmentId) {
      setSelectedAssignmentId(initialAssignmentId);
    }
  }, [initialAssignmentId]);

  const activeAssignment: TeacherAssignment | null = useMemo(
    () =>
      workspace.assignments.find((a) => a.id === selectedAssignmentId) ||
      workspace.assignments[0] ||
      null,
    [workspace.assignments, selectedAssignmentId]
  );

  const classStudents = useMemo(() => {
    if (!activeAssignment) return [];
    return workspace.students.filter((s) => s.classId === activeAssignment.classId);
  }, [activeAssignment, workspace.students]);

  const activeSubmission: AssignmentSubmission | null = useMemo(() => {
    if (!activeAssignment) return null;
    return (
      activeAssignment.submissions.find((s) => s.id === selectedSubmissionId) ||
      activeAssignment.submissions.find((s) => s.status === 'pending_review') ||
      activeAssignment.submissions[0] ||
      null
    );
  }, [activeAssignment, selectedSubmissionId]);

  useEffect(() => {
    if (activeSubmission) {
      setReviewScore(
        typeof activeSubmission.writtenScore === 'number'
          ? activeSubmission.writtenScore
          : Math.round((activeSubmission.writtenMaxScore || 6) * 0.75)
      );
      setReviewFeedback(activeSubmission.teacherFeedback || '');
    }
  }, [activeSubmission?.id]);

  useEffect(() => {
    if (activeAssignment) {
      setRecordAnswers(activeAssignment.objectiveQuestions.map(() => 0));
      const firstUnassigned =
        classStudents.find((s) => !activeAssignment.submissions.some((sub) => sub.studentId === s.id)) ||
        classStudents[0];
      setRecordStudentId(firstUnassigned?.id || '');
    }
  }, [activeAssignment?.id]);

  const handleCreateAssignmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !classId) return;
    setBusy(true);
    try {
      const validQuestions =
        asgType === 'written'
          ? []
          : questions
              .filter((q) => q.prompt.trim() && q.options.some((o) => o.trim()))
              .map((q) => ({
                prompt: q.prompt.trim(),
                options: q.options.map((o) => o.trim() || 'Option'),
                correctIndex: q.correctIndex,
                points: q.points,
              }));

      await onCreateAssignment({
        title: title.trim(),
        description: description.trim(),
        classId,
        type: asgType,
        dueDate: new Date(dueDate).toISOString(),
        distributed: true,
        objectiveQuestions: validQuestions,
        writtenPrompt: asgType === 'objective' ? '' : writtenPrompt.trim(),
        writtenMaxPoints: asgType === 'objective' ? 0 : writtenMaxPoints,
      });

      setTitle('');
      setDescription('');
      setWrittenPrompt('');
      setShowCreateForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordSubmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || !recordStudentId) return;
    setBusy(true);
    try {
      await onRecordSubmission(activeAssignment.id, {
        studentId: recordStudentId,
        objectiveAnswers: recordAnswers,
        writtenPromptResponse: recordWrittenText.trim(),
      });
      setRecordWrittenText('');
      setShowRecordSubmission(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWrittenReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || !activeSubmission) return;
    setBusy(true);
    try {
      await onGradeWritten(activeAssignment.id, activeSubmission.id, {
        writtenScore: reviewScore,
        teacherFeedback: reviewFeedback.trim(),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {workspace.assignments.map((asg) => {
            const isSelected = activeAssignment?.id === asg.id;
            const pendingCount = asg.submissions.filter((s) => s.status === 'pending_review').length;
            return (
              <button
                key={asg.id}
                type="button"
                onClick={() => {
                  setSelectedAssignmentId(asg.id);
                  setSelectedSubmissionId('');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-brand-600 text-white border-brand-600 dark:bg-brand-500'
                    : 'bg-white dark:bg-[#171E24] text-slate-700 dark:text-slate-200 border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500/50'
                }`}
              >
                <span>{asg.title}</span>
                {pendingCount > 0 && (
                  <span className="ml-2 font-mono opacity-85 tabular-nums">
                    · {pendingCount} review
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create &amp; Distribute Assignment</span>
        </button>
      </div>

      {/* Create Assignment Drawer */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateAssignmentSubmit}
          className="p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              New Assignment or Assessment
            </h3>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Assessment Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            />
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            >
              {workspace.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={asgType}
                onChange={(e) => setAsgType(e.target.value as any)}
                className="flex-1 px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              >
                <option value="mixed">Mixed (Auto + Written)</option>
                <option value="objective">Objective Only (Auto-Graded)</option>
                <option value="written">Written Response Only</option>
              </select>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          <input
            type="text"
            placeholder="Instructions / Assessment Brief..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
          />

          {asgType !== 'written' && (
            <div className="space-y-3 pt-2 border-t border-[#E2DDD3] dark:border-[#26313A]">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                  Objective Questions (Auto-Graded Key)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setQuestions((prev) => [
                      ...prev,
                      { prompt: '', options: ['', '', '', ''], correctIndex: 0, points: 2 },
                    ])
                  }
                  className="text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline cursor-pointer"
                >
                  + Add Question
                </button>
              </div>
              {questions.map((q, qIdx) => (
                <div
                  key={qIdx}
                  className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] space-y-2.5"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={`Question ${qIdx + 1} prompt`}
                      value={q.prompt}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuestions((prev) =>
                          prev.map((item, idx) => (idx === qIdx ? { ...item, prompt: val } : item))
                        );
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={q.points}
                      onChange={(e) => {
                        const pts = Number(e.target.value) || 2;
                        setQuestions((prev) =>
                          prev.map((item, idx) => (idx === qIdx ? { ...item, points: pts } : item))
                        );
                      }}
                      className="w-16 px-2 py-1.5 rounded-lg bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs font-mono text-slate-900 dark:text-white"
                      title="Marks"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct_${qIdx}`}
                          checked={q.correctIndex === oIdx}
                          onChange={() =>
                            setQuestions((prev) =>
                              prev.map((item, idx) =>
                                idx === qIdx ? { ...item, correctIndex: oIdx } : item
                              )
                            )
                          }
                          title="Mark as correct option"
                        />
                        <input
                          type="text"
                          placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                          value={opt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestions((prev) =>
                              prev.map((item, idx) => {
                                if (idx !== qIdx) return item;
                                const nextOpts = [...item.options] as [string, string, string, string];
                                nextOpts[oIdx] = val;
                                return { ...item, options: nextOpts };
                              })
                            );
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {asgType !== 'objective' && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E2DDD3] dark:border-[#26313A]">
              <textarea
                rows={2}
                placeholder="Written / Essay Response Prompt..."
                value={writtenPrompt}
                onChange={(e) => setWrittenPrompt(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white resize-none"
              />
              <div className="space-y-1">
                <label className="text-[11px] font-mono text-slate-500 block">Written Marks</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={writtenMaxPoints}
                  onChange={(e) => setWrittenMaxPoints(Number(e.target.value) || 6)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{busy ? 'Distributing...' : 'Distribute to Class'}</span>
            </button>
          </div>
        </form>
      )}

      {activeAssignment && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Submission Tracker List */}
          <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
            <div className="p-5 border-b border-[#E2DDD3] dark:border-[#26313A] space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                <span>
                  {activeAssignment.className} · {activeAssignment.type}
                </span>
                <span className="tabular-nums">
                  Due {new Date(activeAssignment.dueDate).toLocaleDateString()}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-display font-semibold text-slate-900 dark:text-white">
                {activeAssignment.title}
              </h2>
              {activeAssignment.description && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeAssignment.description}
                </p>
              )}

              <div className="pt-2 flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span className="text-slate-600 dark:text-slate-300">
                  Submissions: {activeAssignment.submissions.length}/{classStudents.length} tracked
                </span>
                <button
                  type="button"
                  onClick={() => setShowRecordSubmission((v) => !v)}
                  className="text-brand-700 dark:text-brand-400 hover:underline font-sans font-semibold cursor-pointer"
                >
                  + Record Submission
                </button>
              </div>
            </div>

            {/* Record & Auto-Grade Submission Panel */}
            {showRecordSubmission && (
              <form
                onSubmit={handleRecordSubmissionSubmit}
                className="p-4 bg-[#FAF8F4] dark:bg-[#11161A] border-b border-[#E2DDD3] dark:border-[#26313A] space-y-3"
              >
                <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500">
                  Enter Student Responses (Auto-Grades Objective Section)
                </p>
                <select
                  value={recordStudentId}
                  onChange={(e) => setRecordStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                >
                  {classStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.admissionNo})
                    </option>
                  ))}
                </select>

                {activeAssignment.objectiveQuestions.map((q, qIdx) => (
                  <div key={q.id} className="space-y-1">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      Q{qIdx + 1}: {q.prompt}
                    </p>
                    <select
                      value={recordAnswers[qIdx] ?? 0}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setRecordAnswers((prev) => {
                          const next = [...prev];
                          next[qIdx] = val;
                          return next;
                        });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                    >
                      {q.options.map((opt, oIdx) => (
                        <option key={oIdx} value={oIdx}>
                          {String.fromCharCode(65 + oIdx)}. {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}

                {activeAssignment.writtenPrompt && (
                  <textarea
                    rows={3}
                    placeholder="Student's written response..."
                    value={recordWrittenText}
                    onChange={(e) => setRecordWrittenText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white resize-none"
                  />
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRecordSubmission(false)}
                    className="px-2.5 py-1 text-xs text-slate-500 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !recordStudentId}
                    className="px-3.5 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Submit &amp; Auto-Grade
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
              {activeAssignment.submissions.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
                  No submissions recorded yet. Click &ldquo;+ Record Submission&rdquo; to enter or test auto-grading.
                </div>
              ) : (
                activeAssignment.submissions.map((sub) => {
                  const isSel = activeSubmission?.id === sub.id;
                  const totalEarned = sub.objectiveScore + (sub.writtenScore ?? 0);
                  const totalMax = sub.objectiveMaxScore + sub.writtenMaxScore;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubmissionId(sub.id)}
                      className={`w-full text-left p-4 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-[#FAF8F4] dark:bg-white/[0.04]'
                          : 'hover:bg-[#FAF8F4]/60 dark:hover:bg-white/[0.02]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {sub.studentName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          {sub.status === 'pending_review'
                            ? 'Needs Written Review'
                            : sub.status === 'graded'
                            ? 'Graded'
                            : 'Auto-Graded'}
                          {' · '}Obj {sub.objectiveScore}/{sub.objectiveMaxScore}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                        {totalEarned}/{totalMax}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right: Objective Auto-Grading Breakdown + Written Response Review */}
          <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] p-5 sm:p-6 space-y-5">
            {!activeSubmission ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                Select a student submission to inspect auto-graded objective answers and review written responses.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2DDD3] dark:border-[#26313A]">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                      Submission Review · Submitted {new Date(activeSubmission.submittedAt).toLocaleString()}
                    </p>
                    <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-white mt-0.5">
                      {activeSubmission.studentName}
                    </h3>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Total Score</p>
                    <p className="text-lg font-semibold text-brand-700 dark:text-brand-400">
                      {activeSubmission.objectiveScore + (activeSubmission.writtenScore ?? 0)} /{' '}
                      {activeSubmission.objectiveMaxScore + activeSubmission.writtenMaxScore}
                    </p>
                  </div>
                </div>

                {/* Objective Auto-Grade Breakdown */}
                {activeAssignment.objectiveQuestions.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        <span>Automatic Objective Grading</span>
                      </h4>
                      <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {activeSubmission.objectiveScore}/{activeSubmission.objectiveMaxScore} pts
                      </span>
                    </div>

                    <div className="space-y-2">
                      {activeAssignment.objectiveQuestions.map((q: ObjectiveQuestion, idx: number) => {
                        const item = activeSubmission.objectiveBreakdown?.[idx];
                        const isCorrect = item?.correct;
                        const selectedIdx = item?.selectedIndex ?? -1;
                        return (
                          <div
                            key={q.id}
                            className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] space-y-1"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-medium text-slate-900 dark:text-white">
                                Q{idx + 1}. {q.prompt}
                              </p>
                              {isCorrect ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                              Selected: {selectedIdx >= 0 ? q.options[selectedIdx] || `Option ${selectedIdx + 1}` : 'None'}
                              {!isCorrect && (
                                <span className="text-emerald-700 dark:text-emerald-400">
                                  {' · '}Key: {q.options[q.correctIndex]}
                                </span>
                              )}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Written Response Grading */}
                {activeAssignment.writtenPrompt && (
                  <form
                    onSubmit={handleSaveWrittenReview}
                    className="space-y-4 pt-3 border-t border-[#E2DDD3] dark:border-[#26313A]"
                  >
                    <div>
                      <h4 className="text-xs font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <ClipboardCheck className="w-3.5 h-3.5 text-ochre-600 dark:text-ochre-400" />
                        <span>Written Response Review</span>
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">
                        <strong>Prompt:</strong> {activeAssignment.writtenPrompt}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A]">
                      <p className="text-[11px] font-mono text-slate-400 mb-1.5">Student Response</p>
                      <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                        {activeSubmission.writtenPromptResponse || 'No written response submitted.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-mono uppercase text-slate-500 block">
                          Score (Max {activeSubmission.writtenMaxScore})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={activeSubmission.writtenMaxScore}
                          value={reviewScore}
                          onChange={(e) => setReviewScore(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-3 space-y-1">
                        <label className="text-[11px] font-mono uppercase text-slate-500 block">
                          Teacher Feedback
                        </label>
                        <input
                          type="text"
                          placeholder="Constructive feedback for student and parent digest..."
                          value={reviewFeedback}
                          onChange={(e) => setReviewFeedback(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {busy ? 'Saving Grade...' : 'Save Written Grade & Feedback'}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
