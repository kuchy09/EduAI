import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  BookOpen,
  Check,
  ClipboardPlus,
  Copy,
  FileSpreadsheet,
  HelpCircle,
  Lightbulb,
  Loader2,
  Share2,
  Sparkles,
} from 'lucide-react';
import type {
  AiTeachingGeneration,
  AiTeachingMode,
  ObjectiveQuestion,
  TeacherPortalWorkspace,
} from '../../../shared/teacherPortalTypes';

interface TeacherAiAssistantModuleProps {
  workspace: TeacherPortalWorkspace;
  initialClassId?: string;
  initialTopic?: string;
  onConsumeInitialTopic?: () => void;
  onGenerate: (input: {
    mode: AiTeachingMode;
    classId?: string;
    subject?: string;
    curriculum?: string;
    gradeOrForm?: string;
    topic: string;
    extraInstructions?: string;
    questionCount?: number;
  }) => Promise<{
    generation: AiTeachingGeneration;
    writtenPrompt?: string;
    writtenMaxPoints?: number;
  }>;
  onPublishQuizAsAssignment: (input: {
    title: string;
    description: string;
    classId: string;
    objectiveQuestions: ObjectiveQuestion[];
    writtenPrompt?: string;
    writtenMaxPoints?: number;
  }) => Promise<void>;
  onShareGenerationAsResource: (gen: AiTeachingGeneration) => Promise<void>;
}

const MODES: Array<{
  id: AiTeachingMode;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'lesson_plan',
    label: 'Lesson Plan',
    description: 'Outcomes, apparatus & paced classroom phases',
    icon: BookOpen,
  },
  {
    id: 'explain_concept',
    label: 'Explain Concept',
    description: 'Intuition, misconceptions & visual breakdown',
    icon: Lightbulb,
  },
  {
    id: 'teaching_examples',
    label: 'Teaching Examples',
    description: 'Progressive worked board examples & mark points',
    icon: HelpCircle,
  },
  {
    id: 'revision_material',
    label: 'Revision Material',
    description: 'Formula sheets, recall prompts & worksheets',
    icon: FileSpreadsheet,
  },
  {
    id: 'quiz_exam',
    label: 'Quiz & Exam Builder',
    description: 'Auto-gradable objective items + structured essay',
    icon: Sparkles,
  },
];

export function TeacherAiAssistantModule({
  workspace,
  initialClassId,
  initialTopic,
  onConsumeInitialTopic,
  onGenerate,
  onPublishQuizAsAssignment,
  onShareGenerationAsResource,
}: TeacherAiAssistantModuleProps) {
  const [mode, setMode] = useState<AiTeachingMode>('lesson_plan');
  const [classId, setClassId] = useState<string>(
    () => initialClassId || workspace.classrooms[0]?.id || ''
  );
  const [topic, setTopic] = useState<string>(initialTopic || '');
  const [extraInstructions, setExtraInstructions] = useState('');
  const [questionCount, setQuestionCount] = useState(4);

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeGeneration, setActiveGeneration] = useState<AiTeachingGeneration | null>(
    () => workspace.aiHistory[0] || null
  );
  const [latestWrittenPrompt, setLatestWrittenPrompt] = useState('');
  const [latestWrittenPoints, setLatestWrittenPoints] = useState(6);
  const [copied, setCopied] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
      if (initialClassId) setClassId(initialClassId);
      setMode('lesson_plan');
      onConsumeInitialTopic?.();
    }
  }, [initialTopic, initialClassId, onConsumeInitialTopic]);

  const selectedClass = workspace.classrooms.find((c) => c.id === classId) || workspace.classrooms[0];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setIsGenerating(true);
    setError(null);
    setActionNotice(null);
    try {
      const res = await onGenerate({
        mode,
        classId: selectedClass?.id,
        subject: selectedClass?.subject || workspace.profile.assignedSubjects[0] || 'Physics',
        curriculum: selectedClass?.curriculum || 'KCSE',
        gradeOrForm: selectedClass?.gradeOrForm || 'Form 3',
        topic: topic.trim(),
        extraInstructions: extraInstructions.trim(),
        questionCount,
      });
      setActiveGeneration(res.generation);
      setLatestWrittenPrompt(res.writtenPrompt || '');
      setLatestWrittenPoints(res.writtenMaxPoints || 6);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate teaching content.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!activeGeneration?.content) return;
    navigator.clipboard?.writeText(activeGeneration.content).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleConvertToAssignment = async () => {
    if (!activeGeneration || !activeGeneration.quizQuestions?.length) return;
    const targetCls = activeGeneration.classId || selectedClass?.id || workspace.classrooms[0]?.id;
    if (!targetCls) return;
    await onPublishQuizAsAssignment({
      title: `${activeGeneration.subject}: ${activeGeneration.topic} Assessment`,
      description: `Generated with EduAI Teacher Assistant (${activeGeneration.curriculum}).`,
      classId: targetCls,
      objectiveQuestions: activeGeneration.quizQuestions,
      writtenPrompt: latestWrittenPrompt,
      writtenMaxPoints: latestWrittenPoints,
    });
    setActionNotice('Published directly to Assignments & Assessments.');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Left Studio Controls */}
      <div className="xl:col-span-5 space-y-5">
        <form
          onSubmit={handleGenerate}
          className="p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] space-y-4"
        >
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              AI Teaching Studio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Curriculum-grounded preparation aligned with your assigned classes.
            </p>
          </div>

          {/* 5 Modes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {MODES.map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-brand-50 dark:bg-brand-950/30 border-brand-500 text-brand-900 dark:text-brand-200'
                      : 'bg-[#FAF8F4] dark:bg-[#11161A] border-[#E2DDD3] dark:border-[#26313A] text-slate-700 dark:text-slate-300 hover:border-brand-500/50'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Icon className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                    <span>{m.label}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                    {m.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Target Classroom */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 block">
              Target Class &amp; Curriculum
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            >
              {workspace.classrooms.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({cls.curriculum} · {cls.gradeOrForm})
                </option>
              ))}
            </select>
          </div>

          {/* Topic */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 block">
              Topic or Difficult Concept
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Snell's Law & Total Internal Reflection"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs sm:text-sm text-slate-900 dark:text-white"
            />
          </div>

          {mode === 'quiz_exam' && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 block">
                Objective Question Count
              </label>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white font-mono"
              >
                <option value={3}>3 Objective + 1 Essay</option>
                <option value={4}>4 Objective + 1 Essay</option>
                <option value={6}>6 Objective + 1 Essay</option>
              </select>
            </div>
          )}

          {/* Extra notes */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 block">
              Differentiation or Teaching Focus (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Include scaffolding for Formula Foundations group and a lab safety check..."
              value={extraInstructions}
              onChange={(e) => setExtraInstructions(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={isGenerating || !topic.trim()}
            className="w-full py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Preparing Curriculum Output...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate {MODES.find((m) => m.id === mode)?.label}</span>
              </>
            )}
          </button>
        </form>

        {/* Recent Generations History */}
        {workspace.aiHistory.length > 0 && (
          <div className="rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
            <div className="px-5 py-3 border-b border-[#E2DDD3] dark:border-[#26313A]">
              <h3 className="text-xs font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                Recent Studio Generations
              </h3>
            </div>
            <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A] max-h-64 overflow-y-auto">
              {workspace.aiHistory.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveGeneration(item)}
                  className={`w-full text-left px-4 py-3 hover:bg-[#FAF8F4] dark:hover:bg-white/[0.02] cursor-pointer ${
                    activeGeneration?.id === item.id ? 'bg-[#FAF8F4] dark:bg-white/[0.04]' : ''
                  }`}
                >
                  <p className="text-[11px] font-mono text-brand-700 dark:text-brand-400">
                    {item.mode.replace('_', ' ')} · {item.subject}
                  </p>
                  <p className="text-xs font-medium text-slate-900 dark:text-white truncate mt-0.5">
                    {item.topic}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Output Workbench */}
      <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] flex flex-col min-h-[520px] overflow-hidden">
        {!activeGeneration ? (
          <div className="flex-1 p-8 flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
            <Sparkles className="w-8 h-8 text-brand-600 dark:text-brand-400" />
            <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-white">
              Ready to Co-Prepare Your Next Class
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Select a teaching mode on the left—lesson plans, difficult concept breakdowns, worked board examples, revision sheets, or auto-gradable quizzes grounded in EduAI textbooks.
            </p>
          </div>
        ) : (
          <>
            <div className="px-5 py-4 border-b border-[#E2DDD3] dark:border-[#26313A] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                  {activeGeneration.mode.replace('_', ' ')} · {activeGeneration.curriculum} · {activeGeneration.subject}
                </p>
                <h3 className="text-base sm:text-lg font-display font-semibold text-slate-900 dark:text-white">
                  {activeGeneration.topic}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await onShareGenerationAsResource(activeGeneration);
                    setActionNotice('Saved and shared to class Teaching Resources.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                  <span>Share to Class</span>
                </button>

                {activeGeneration.quizQuestions && activeGeneration.quizQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleConvertToAssignment()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <ClipboardPlus className="w-3.5 h-3.5" />
                    <span>Distribute as Assessment</span>
                  </button>
                )}
              </div>
            </div>

            {actionNotice && (
              <div className="px-5 py-2.5 bg-emerald-50 dark:bg-emerald-950/30 border-b border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                {actionNotice}
              </div>
            )}

            <div className="p-5 sm:p-6 overflow-y-auto flex-1 prose prose-sm dark:prose-invert max-w-none prose-headings:font-display">
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                {activeGeneration.content}
              </ReactMarkdown>
            </div>

            {activeGeneration.sources && activeGeneration.sources.length > 0 && (
              <div className="px-5 py-3 border-t border-[#E2DDD3] dark:border-[#26313A] bg-[#FAF8F4] dark:bg-[#11161A]">
                <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 mb-1">
                  EduAI Curriculum Grounding
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {activeGeneration.sources.map((s) => s.title).join(' · ')}
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
