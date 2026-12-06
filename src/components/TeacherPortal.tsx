import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { Book, ViewState } from '../types';
import type {
  AiTeachingGeneration,
  CommunicationMessage,
  DirectoryStudentCandidate,
  TeacherPortalModuleId,
  TeacherPortalWorkspace,
  TeacherStudentRecord,
} from '../../shared/teacherPortalTypes';
import {
  assignStudentToGroup,
  createLearningGroup,
  createTeacherAssignment,
  createTeacherClassroom,
  enrollClassStudent,
  fetchTeacherWorkspace,
  generateTeacherAiContent,
  gradeWrittenSubmission,
  scheduleTeacherLesson,
  sendTeacherCommunication,
  shareTeacherResource,
  submitStudentAssignmentResponse,
  updateLessonStatus,
  updateTeacherProfileSettings,
} from '../lib/teacherPortalService';
import { TeacherDashboardModule } from './teacher/TeacherDashboardModule';
import { TeacherClassroomsModule } from './teacher/TeacherClassroomsModule';
import { TeacherAiAssistantModule } from './teacher/TeacherAiAssistantModule';
import { TeacherAssignmentsModule } from './teacher/TeacherAssignmentsModule';
import { TeacherIntelligenceModule } from './teacher/TeacherIntelligenceModule';
import { TeacherResourcesModule } from './teacher/TeacherResourcesModule';
import { TeacherCommunicationModule } from './teacher/TeacherCommunicationModule';
import { TeacherProfileModule } from './teacher/TeacherProfileModule';

interface TeacherPortalProps {
  books: Book[];
  user: any;
  profile?: any;
  onOpenBook: (book: Book) => void;
  onNavigate: (view: ViewState) => void;
}

const MODULES: Array<{
  id: TeacherPortalModuleId;
  num: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'dashboard',
    num: '01',
    label: 'Teacher Dashboard',
    subtitle: 'Classes, upcoming lessons, pending reviews & overview',
    icon: LayoutDashboard,
  },
  {
    id: 'classrooms',
    num: '02',
    label: 'My Classrooms',
    subtitle: 'Manage classes, student lists, progress & learning groups',
    icon: Users,
  },
  {
    id: 'ai-assistant',
    num: '03',
    label: 'AI Teaching Assistant',
    subtitle: 'Lesson plans, concept breakdowns, examples, revision & quizzes',
    icon: Sparkles,
  },
  {
    id: 'assignments',
    num: '04',
    label: 'Assignments & Assessments',
    subtitle: 'Create, distribute, auto-grade objective & review written work',
    icon: ClipboardCheck,
  },
  {
    id: 'intelligence',
    num: '05',
    label: 'Student Intelligence',
    subtitle: 'Analytics, trends, strengths, weaknesses & support triage',
    icon: BarChart3,
  },
  {
    id: 'resources',
    num: '06',
    label: 'Teaching Resources',
    subtitle: 'EduAI Library, curriculum materials & book recommendations',
    icon: BookOpen,
  },
  {
    id: 'communication',
    num: '07',
    label: 'Communication',
    subtitle: 'Students, parents, announcements & progress reports',
    icon: MessageSquare,
  },
  {
    id: 'profile',
    num: '08',
    label: 'Teacher Profile',
    subtitle: 'Credentials, assigned school, subjects, settings & history',
    icon: UserCheck,
  },
];

export function TeacherPortal({
  books,
  user,
  onOpenBook,
  onNavigate,
}: TeacherPortalProps) {
  const [activeModule, setActiveModule] = useState<TeacherPortalModuleId>('dashboard');
  const [workspace, setWorkspace] = useState<TeacherPortalWorkspace | null>(null);
  const [directoryStudents, setDirectoryStudents] = useState<DirectoryStudentCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cross-module contextual handoffs
  const [aiPreset, setAiPreset] = useState<{ classId?: string; topic?: string }>({});
  const [assignmentPresetId, setAssignmentPresetId] = useState<string | undefined>(undefined);
  const [intelPresetStudentId, setIntelPresetStudentId] = useState<string | undefined>(undefined);
  const [commPreset, setCommPreset] = useState<{
    studentId?: string;
    channel?: CommunicationMessage['channel'];
  }>({});

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTeacherWorkspace();
      setWorkspace(data.workspace);
      setDirectoryStudents(data.directoryStudents || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load EduAI Teacher Portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace, user?.id]);

  const activeModuleMeta = MODULES.find((m) => m.id === activeModule) || MODULES[0];

  if (loading && !workspace) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600 dark:text-brand-400" />
        <p className="text-xs font-mono uppercase tracking-[0.08em]">
          Loading EduAI Teacher Portal...
        </p>
      </div>
    );
  }

  if (error && !workspace) {
    return (
      <div className="max-w-xl mx-auto my-12 p-6 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] space-y-3 text-center">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          Could not initialize Teacher Portal
        </p>
        <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
        <div className="pt-2 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => void loadWorkspace()}
            className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="px-4 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Open EduAI Library
          </button>
        </div>
      </div>
    );
  }

  if (!workspace) return null;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 pt-16 sm:pt-20 pb-28 space-y-5">
      {/* Top Portal Identity Header */}
      <header className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono uppercase tracking-[0.08em] text-brand-700 dark:text-brand-400 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>EduAI Teacher Portal</span>
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-slate-600 dark:text-slate-300 font-normal">
              {workspace.profile.assignedSchool}
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-slate-500 dark:text-slate-400 font-normal">
              {workspace.profile.fullName}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-display font-semibold text-slate-900 dark:text-white tracking-tight">
            EduAI for Teachers
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
            Empowering teachers with AI-assisted teaching, classroom management, student performance intelligence and curriculum resources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('ai-assistant')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Teaching Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span>Browse Textbooks</span>
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Horizontal Module Switcher */}
      <nav
        aria-label="Teacher Portal Modules"
        className="lg:hidden flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
      >
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          const isActive = activeModule === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveModule(mod.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                isActive
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white dark:bg-[#171E24] text-slate-700 dark:text-slate-200 border-[#E2DDD3] dark:border-[#26313A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{mod.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main 2-Column Workspace (Left 8-Module Navigation + Active Module Workbench) */}
      <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-5 items-start">
        {/* Desktop 8-Module Left Navigation Rail */}
        <aside className="hidden lg:block sticky top-20 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] p-2.5 space-y-1">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            const isActive = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveModule(mod.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-brand-50 dark:bg-brand-950/40 text-brand-800 dark:text-brand-300 border border-brand-200 dark:border-brand-700/40 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-[#FAF8F4] dark:hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <span className="text-xs block truncate">{mod.label}</span>
                </div>
                <span className="ml-auto text-[10px] font-mono text-slate-400 tabular-nums">
                  {mod.num}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Active Module Container */}
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-white">
                {activeModuleMeta.num} · {activeModuleMeta.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeModuleMeta.subtitle}
              </p>
            </div>
          </div>

          {activeModule === 'dashboard' && (
            <TeacherDashboardModule
              workspace={workspace}
              onSelectModule={setActiveModule}
              onToggleLessonStatus={async (clsId, lesId, status) => {
                const res = await updateLessonStatus(clsId, lesId, status);
                setWorkspace(res.workspace);
              }}
              onOpenAiLessonPlan={(clsId, topic) => {
                setAiPreset({ classId: clsId, topic });
                setActiveModule('ai-assistant');
              }}
              onOpenAssignmentReview={(asgId) => {
                setAssignmentPresetId(asgId);
                setActiveModule('assignments');
              }}
            />
          )}

          {activeModule === 'classrooms' && (
            <TeacherClassroomsModule
              workspace={workspace}
              directoryStudents={directoryStudents}
              onCreateClassroom={async (input) => {
                const res = await createTeacherClassroom(input);
                setWorkspace(res.workspace);
              }}
              onScheduleLesson={async (clsId, input) => {
                const res = await scheduleTeacherLesson(clsId, input);
                setWorkspace(res.workspace);
              }}
              onCreateGroup={async (clsId, input) => {
                const res = await createLearningGroup(clsId, input);
                setWorkspace(res.workspace);
              }}
              onEnrollStudent={async (clsId, input) => {
                const res = await enrollClassStudent(clsId, input);
                setWorkspace(res.workspace);
              }}
              onAssignStudentGroup={async (stuId, grpId) => {
                const res = await assignStudentToGroup(stuId, grpId);
                setWorkspace(res.workspace);
              }}
              onInspectStudent={(stuId) => {
                setIntelPresetStudentId(stuId);
                setActiveModule('intelligence');
              }}
            />
          )}

          {activeModule === 'ai-assistant' && (
            <TeacherAiAssistantModule
              workspace={workspace}
              initialClassId={aiPreset.classId}
              initialTopic={aiPreset.topic}
              onConsumeInitialTopic={() => setAiPreset({})}
              onGenerate={async (input) => {
                const res = await generateTeacherAiContent(input);
                setWorkspace(res.workspace);
                return {
                  generation: res.generation,
                  writtenPrompt: res.writtenPrompt,
                  writtenMaxPoints: res.writtenMaxPoints,
                };
              }}
              onPublishQuizAsAssignment={async (input) => {
                const d = new Date();
                d.setDate(d.getDate() + 4);
                const res = await createTeacherAssignment({
                  ...input,
                  type: input.writtenPrompt ? 'mixed' : 'objective',
                  dueDate: d.toISOString(),
                  distributed: true,
                });
                setWorkspace(res.workspace);
                setAssignmentPresetId(res.assignment.id);
              }}
              onShareGenerationAsResource={async (gen: AiTeachingGeneration) => {
                const targetClassId = gen.classId || workspace.classrooms[0]?.id;
                if (!targetClassId) return;
                const res = await shareTeacherResource({
                  title: `${gen.subject}: ${gen.topic} (${gen.mode.replace('_', ' ')})`,
                  resourceType: gen.mode === 'revision_material' ? 'revision_pack' : 'lesson_note',
                  subject: gen.subject,
                  curriculum: gen.curriculum === 'CBC' ? 'CBC' : 'KCSE',
                  targetClassId,
                  notes: gen.content.slice(0, 180),
                });
                setWorkspace(res.workspace);
              }}
            />
          )}

          {activeModule === 'assignments' && (
            <TeacherAssignmentsModule
              workspace={workspace}
              initialAssignmentId={assignmentPresetId}
              onCreateAssignment={async (input) => {
                const res = await createTeacherAssignment(input);
                setWorkspace(res.workspace);
                setAssignmentPresetId(res.assignment.id);
              }}
              onRecordSubmission={async (asgId, input) => {
                const res = await submitStudentAssignmentResponse(asgId, input);
                setWorkspace(res.workspace);
              }}
              onGradeWritten={async (asgId, subId, input) => {
                const res = await gradeWrittenSubmission(asgId, subId, input);
                setWorkspace(res.workspace);
              }}
            />
          )}

          {activeModule === 'intelligence' && (
            <TeacherIntelligenceModule
              workspace={workspace}
              initialStudentId={intelPresetStudentId}
              onMessageParentOrStudent={(stuId, ch) => {
                setCommPreset({ studentId: stuId, channel: ch });
                setActiveModule('communication');
              }}
              onRecommendResourceForStudent={(_stu: TeacherStudentRecord) => {
                setActiveModule('resources');
              }}
            />
          )}

          {activeModule === 'resources' && (
            <TeacherResourcesModule
              workspace={workspace}
              books={books}
              onOpenBook={onOpenBook}
              onShareResource={async (input) => {
                const res = await shareTeacherResource(input);
                setWorkspace(res.workspace);
              }}
            />
          )}

          {activeModule === 'communication' && (
            <TeacherCommunicationModule
              workspace={workspace}
              initialStudentId={commPreset.studentId}
              initialChannel={commPreset.channel}
              onSendCommunication={async (input) => {
                const res = await sendTeacherCommunication(input);
                setWorkspace(res.workspace);
              }}
            />
          )}

          {activeModule === 'profile' && (
            <TeacherProfileModule
              workspace={workspace}
              onSaveProfile={async (patch) => {
                const res = await updateTeacherProfileSettings(patch);
                setWorkspace(res.workspace);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
