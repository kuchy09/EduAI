import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  GraduationCap,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  TeacherPortalModuleId,
  TeacherPortalWorkspace,
} from '../../../shared/teacherPortalTypes';

interface TeacherDashboardModuleProps {
  workspace: TeacherPortalWorkspace;
  onSelectModule: (module: TeacherPortalModuleId) => void;
  onToggleLessonStatus: (classId: string, lessonId: string, status: 'upcoming' | 'taught') => Promise<void>;
  onOpenAiLessonPlan: (classId: string, topic: string) => void;
  onOpenAssignmentReview: (assignmentId: string) => void;
}

const panel = 'rounded-2xl border border-[#E2DDD3] bg-white dark:border-[#26313A] dark:bg-[#171E24]';
const muted = 'text-slate-500 dark:text-slate-400';

function PanelHeading({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 border-b border-[#E2DDD3] dark:border-[#26313A]">
      <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-white">{children}</h2>
      {action}
    </div>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className={`px-4 py-5 text-xs ${muted}`}>{children}</p>;
}

export function TeacherDashboardModule({
  workspace,
  onSelectModule,
  onToggleLessonStatus,
  onOpenAiLessonPlan,
  onOpenAssignmentReview,
}: TeacherDashboardModuleProps) {
  const { classrooms, students, assignments, communications } = workspace;

  const upcomingLessons = useMemo(() => classrooms
    .flatMap((classroom) => classroom.lessons.map((lesson) => ({ ...lesson, curriculum: classroom.curriculum })))
    .filter((lesson) => lesson.status === 'upcoming')
    .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime()), [classrooms]);

  const pendingReviewSubmissions = useMemo(() => assignments.flatMap((assignment) =>
    assignment.submissions
      .filter((submission) => submission.status === 'pending_review')
      .map((submission) => ({ assignment, submission }))), [assignments]);

  const pendingAssignmentsCount = useMemo(() => assignments.filter((assignment) => {
    const rosterSize = students.filter((student) => student.classId === assignment.classId).length;
    return assignment.submissions.some((submission) => submission.status === 'pending_review')
      || assignment.submissions.length < rosterSize;
  }).length, [assignments, students]);

  const cohortAverage = students.length
    ? Math.round(students.reduce((total, student) => total + student.averageScore, 0) / students.length)
    : null;

  const studentsNeedingSupport = [...students]
    .filter((student) => student.needsSupport || student.averageScore < 65)
    .sort((a, b) => a.averageScore - b.averageScore)
    .slice(0, 4);

  const topStudents = [...students]
    .sort((a, b) => b.averageScore - a.averageScore)
    .slice(0, 4);

  const recentAssignments = [...assignments]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const announcements = [...communications]
    .filter((message) => message.channel === 'announcement')
    .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime())
    .slice(0, 3);

  const trendLabels = students.find((student) => student.trendHistory.length > 0)?.trendHistory.map((point) => point.label) ?? [];
  const performanceSeries = classrooms.slice(0, 4).map((classroom) => {
    const roster = students.filter((student) => student.classId === classroom.id);
    const scores = trendLabels.map((_, index) => {
      const values = roster.map((student) => student.trendHistory[index]?.score).filter((score): score is number => typeof score === 'number');
      return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
    });
    return { name: classroom.name, subject: classroom.subject, scores };
  });

  const formatDateTime = (value: string) => new Date(value).toLocaleString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  const stats = [
    { label: 'Assigned Classes', value: classrooms.length, detail: 'View all classes', icon: GraduationCap, tone: 'violet', module: 'classrooms' as const },
    { label: 'Total Students', value: students.length, detail: `${studentsNeedingSupport.length} needing support`, icon: Users, tone: 'green', module: 'intelligence' as const },
    { label: 'Upcoming Lessons', value: upcomingLessons.length, detail: upcomingLessons[0] ? `Next: ${upcomingLessons[0].topic}` : 'No lessons scheduled', icon: CalendarDays, tone: 'blue', module: 'classrooms' as const },
    { label: 'Pending Assignments', value: pendingAssignmentsCount, detail: `${pendingReviewSubmissions.length} written to review`, icon: ClipboardCheck, tone: 'orange', module: 'assignments' as const },
  ];

  const toneClasses: Record<string, string> = {
    violet: 'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300',
    green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    blue: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
    orange: 'bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300',
  };

  const chartColors = ['#3478f6', '#10a66a', '#8451dc', '#f28b26'];

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <p className={`text-xs ${muted}`}>Welcome back,</p>
          <h1 className="mt-0.5 text-2xl sm:text-3xl font-display font-semibold tracking-tight text-slate-900 dark:text-white">
            {workspace.profile.fullName.split(' ')[0]} <span aria-hidden="true">👋</span>
          </h1>
          <p className={`mt-1 text-sm ${muted}`}>Here&apos;s what&apos;s happening in your classes today.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#E2DDD3] bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-[#26313A] dark:bg-[#171E24] dark:text-slate-200">
          <CalendarDays className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
      </header>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {stats.map(({ label, value, detail, icon: Icon, tone, module }) => (
          <button key={label} type="button" onClick={() => onSelectModule(module)} className={`${panel} group flex min-w-0 items-center gap-3 p-3.5 sm:p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md`}>
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${toneClasses[tone]}`}><Icon className="h-5 w-5" /></span>
            <span className="min-w-0">
              <span className={`block truncate text-[11px] sm:text-xs ${muted}`}>{label}</span>
              <span className="mt-0.5 block text-2xl font-semibold leading-none tabular-nums text-slate-900 dark:text-white">{value}</span>
              <span className={`mt-1 block truncate text-[10px] sm:text-[11px] ${muted}`}>{detail}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className={`${panel} xl:col-span-7 overflow-hidden`}>
          <PanelHeading action={<span className={`text-[11px] ${muted}`}>Current term</span>}>Class Performance Overview</PanelHeading>
          {students.length === 0 || trendLabels.length < 2 ? (
            <div className="p-5">
              <p className="text-xs text-slate-700 dark:text-slate-200">{cohortAverage === null ? 'Student performance will appear here once learners join your classes.' : `Current cohort average: ${cohortAverage}%`}</p>
              <p className={`mt-1 text-xs ${muted}`}>Weekly trends appear as students complete assessments.</p>
            </div>
          ) : (
            <div className="p-4 sm:p-5">
              <div className="flex justify-between text-[10px] tabular-nums text-slate-400"><span>100%</span><span>{cohortAverage}% cohort average</span></div>
              <svg viewBox="0 0 600 190" role="img" aria-label="Class performance trend by week" className="mt-1 h-40 w-full overflow-visible">
                {[20, 60, 100, 140, 180].map((y, index) => <g key={y}><line x1="34" x2="596" y1={y} y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeDasharray={index === 4 ? undefined : '3 5'} /><text x="0" y={y + 3} fontSize="9" fill="currentColor" className="text-slate-400">{100 - index * 25}%</text></g>)}
                {performanceSeries.map((series, seriesIndex) => {
                  const points = series.scores.map((score, index) => score === null ? null : `${45 + index * (535 / Math.max(1, trendLabels.length - 1))},${180 - (Math.max(0, Math.min(100, score)) * 1.6)}`).filter((point): point is string => point !== null);
                  return points.length > 1 ? <polyline key={series.name} points={points.join(' ')} fill="none" stroke={chartColors[seriesIndex]} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /> : null;
                })}
              </svg>
              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
                {performanceSeries.map((series, index) => <span key={series.name} className={`flex min-w-0 items-center gap-1.5 truncate text-[10px] ${muted}`}><i className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: chartColors[index] }} />{series.name}</span>)}
              </div>
            </div>
          )}
        </section>

        <section className={`${panel} xl:col-span-5 overflow-hidden`}>
          <PanelHeading action={<button type="button" onClick={() => onSelectModule('classrooms')} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">View timetable <ArrowRight className="h-3.5 w-3.5" /></button>}>Upcoming Lessons</PanelHeading>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
            {upcomingLessons.length === 0 ? <EmptyState>No upcoming lessons. Schedule one from My Classrooms.</EmptyState> : upcomingLessons.slice(0, 4).map((lesson, index) => (
              <div key={lesson.id} className="flex gap-3 px-4 py-3.5 sm:px-5">
                <div className={`w-14 shrink-0 border-r border-[#E2DDD3] pr-2 text-[10px] leading-5 tabular-nums dark:border-[#26313A] ${muted}`}>{formatDateTime(lesson.scheduledFor).split(', ').slice(-1)[0]}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{lesson.className} · {lesson.subject}</p>
                  <p className={`mt-0.5 truncate text-[11px] ${muted}`}>{lesson.topic}</p>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <button type="button" onClick={() => onOpenAiLessonPlan(lesson.classId, lesson.topic)} className="text-[10px] font-medium text-brand-700 hover:underline dark:text-brand-400">Draft lesson plan</button>
                    <button type="button" onClick={() => void onToggleLessonStatus(lesson.classId, lesson.id, 'taught')} className="text-[10px] font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400">Mark taught</button>
                  </div>
                </div>
                <span className={`h-fit shrink-0 rounded-full px-2 py-1 text-[9px] ${index === 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{index === 0 ? 'Next' : 'Upcoming'}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className={`${panel} xl:col-span-4 overflow-hidden`}>
          <PanelHeading action={<button type="button" onClick={() => onSelectModule('assignments')} aria-label="Open assignments" className="text-slate-400 hover:text-brand-600"><ArrowRight className="h-4 w-4" /></button>}>To Do</PanelHeading>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
            {pendingReviewSubmissions.slice(0, 3).map(({ assignment, submission }) => <button key={submission.id} type="button" onClick={() => onOpenAssignmentReview(assignment.id)} className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-[#FAF8F4] dark:hover:bg-white/[0.03]"><span className="mt-0.5 h-4 w-4 rounded border border-slate-400" /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-slate-900 dark:text-white">Review {submission.studentName}&apos;s response</span><span className="mt-1 block text-[10px] text-rose-600">{assignment.title}</span></span><ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400" /></button>)}
            {upcomingLessons.slice(0, Math.max(0, 3 - pendingReviewSubmissions.slice(0, 3).length)).map((lesson) => <button key={`todo-${lesson.id}`} type="button" onClick={() => onOpenAiLessonPlan(lesson.classId, lesson.topic)} className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-[#FAF8F4] dark:hover:bg-white/[0.03]"><span className="mt-0.5 h-4 w-4 rounded border border-slate-400" /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-slate-900 dark:text-white">Prepare lesson: {lesson.topic}</span><span className={`mt-1 block text-[10px] ${muted}`}>{lesson.className} · {formatDateTime(lesson.scheduledFor)}</span></span><ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400" /></button>)}
            {pendingReviewSubmissions.length === 0 && upcomingLessons.length === 0 && <EmptyState>You&apos;re all caught up. New tasks will appear here.</EmptyState>}
          </div>
        </section>

        <section className={`${panel} xl:col-span-4 overflow-hidden`}>
          <PanelHeading action={<button type="button" onClick={() => onSelectModule('ai-assistant')} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">Open assistant <ArrowRight className="h-3.5 w-3.5" /></button>}>AI Teaching Assistant</PanelHeading>
          <div className="bg-gradient-to-br from-indigo-700 to-violet-700 p-5 text-white">
            <Sparkles className="h-6 w-6 text-violet-200" />
            <p className="mt-3 text-sm font-semibold">Plan your next lesson with AI</p>
            <p className="mt-1 text-xs leading-relaxed text-white/80">Create curriculum-aware lesson plans, examples, revision notes, and quizzes for your classes.</p>
            <button type="button" onClick={() => onSelectModule('ai-assistant')} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">Open assistant <Sparkles className="h-3.5 w-3.5" /></button>
          </div>
        </section>

        <section className={`${panel} xl:col-span-4 overflow-hidden`}>
          <PanelHeading action={<button type="button" onClick={() => onSelectModule('communication')} className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">View all</button>}>Recent Announcements</PanelHeading>
          <div className="space-y-2 p-3">
            {announcements.length === 0 ? <EmptyState>No announcements yet. Share a class update from Communication.</EmptyState> : announcements.map((message) => <div key={message.id} className="rounded-xl bg-[#FAF8F4] p-3 dark:bg-[#11161A]"><div className="flex items-center justify-between gap-2"><p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{message.title}</p><span className={`shrink-0 text-[9px] ${muted}`}>{new Date(message.sentAt).toLocaleDateString()}</span></div><p className={`mt-1 line-clamp-2 text-[10px] ${muted}`}>{message.body}</p></div>)}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <section className={`${panel} overflow-hidden`}>
          <PanelHeading action={<button type="button" onClick={() => onSelectModule('intelligence')} className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">View all</button>}>Students Needing Support</PanelHeading>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
            {studentsNeedingSupport.length === 0 ? <EmptyState>No students currently flagged for extra support.</EmptyState> : studentsNeedingSupport.map((student) => <button key={student.id} type="button" onClick={() => onSelectModule('intelligence')} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAF8F4] dark:hover:bg-white/[0.03]"><span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">{student.name}</span><span className={`mt-0.5 block truncate text-[10px] ${muted}`}>{student.className}</span></span><span className="rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">{student.averageScore}%</span></button>)}
          </div>
        </section>

        <section className={`${panel} overflow-hidden`}>
          <PanelHeading action={<button type="button" onClick={() => onSelectModule('intelligence')} className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">View all</button>}>Top Performing Students</PanelHeading>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
            {topStudents.length === 0 ? <EmptyState>Student results will appear as assessments are completed.</EmptyState> : topStudents.map((student) => <button key={student.id} type="button" onClick={() => onSelectModule('intelligence')} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAF8F4] dark:hover:bg-white/[0.03]"><span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">{student.name}</span><span className={`mt-0.5 block truncate text-[10px] ${muted}`}>{student.className}</span></span><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{student.averageScore}%</span></button>)}
          </div>
        </section>

        <section className={`${panel} overflow-hidden`}>
          <PanelHeading action={<button type="button" onClick={() => onSelectModule('assignments')} className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">View all</button>}>Recent Assignments</PanelHeading>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
            {recentAssignments.length === 0 ? <EmptyState>Create an assignment to see it here.</EmptyState> : recentAssignments.map((assignment) => {
              const submitted = assignment.submissions.filter((submission) => submission.status !== 'missing').length;
              const rosterSize = students.filter((student) => student.classId === assignment.classId).length;
              return <button key={assignment.id} type="button" onClick={() => assignment.submissions.some((submission) => submission.status === 'pending_review') ? onOpenAssignmentReview(assignment.id) : onSelectModule('assignments')} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAF8F4] dark:hover:bg-white/[0.03]"><span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">{assignment.title}</span><span className={`mt-0.5 block truncate text-[10px] ${muted}`}>{assignment.className} · {assignment.subject}</span></span><span className="shrink-0 text-right"><span className="block text-[10px] font-semibold text-slate-700 dark:text-slate-200">{submitted}/{rosterSize}</span><span className="text-[9px] text-emerald-600">submitted</span></span></button>;
            })}
          </div>
        </section>
      </div>

      <section className={`${panel} p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-display font-semibold text-slate-900 dark:text-white"><Clock3 className="h-4 w-4 text-brand-600 dark:text-brand-400" />Recent Teaching Activity</h2>
          <button type="button" onClick={() => onSelectModule('resources')} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"><BookOpen className="h-3.5 w-3.5" />Resources <ArrowRight className="h-3.5 w-3.5" /></button>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {workspace.activityHistory.slice(0, 3).map((activity) => <div key={activity.id} className="min-w-0 rounded-xl bg-[#FAF8F4] p-3 dark:bg-[#11161A]"><p className={`text-[10px] ${muted}`}>{activity.module} · {new Date(activity.timestamp).toLocaleDateString()}</p><p className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-white">{activity.action}</p><p className={`mt-0.5 line-clamp-2 text-[10px] ${muted}`}>{activity.detail}</p></div>)}
          {workspace.activityHistory.length === 0 && <p className={`text-xs ${muted}`}>Your latest teaching activity will appear here.</p>}
        </div>
      </section>
    </div>
  );
}

