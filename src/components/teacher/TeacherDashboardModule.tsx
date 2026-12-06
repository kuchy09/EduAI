import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Sparkles,
  TrendingUp,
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

export function TeacherDashboardModule({
  workspace,
  onSelectModule,
  onToggleLessonStatus,
  onOpenAiLessonPlan,
  onOpenAssignmentReview,
}: TeacherDashboardModuleProps) {
  const { classrooms, students, assignments, activityHistory } = workspace;

  const uniqueSubjects = useMemo(() => {
    const set = new Set<string>();
    classrooms.forEach((c) => c.subject && set.add(c.subject));
    return Array.from(set);
  }, [classrooms]);

  const upcomingLessons = useMemo(() => {
    return classrooms
      .flatMap((c) => c.lessons.map((l) => ({ ...l, curriculum: c.curriculum })))
      .filter((l) => l.status === 'upcoming')
      .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());
  }, [classrooms]);

  const pendingReviewSubmissions = useMemo(() => {
    return assignments.flatMap((a) =>
      a.submissions
        .filter((s) => s.status === 'pending_review')
        .map((s) => ({
          assignmentId: a.id,
          assignmentTitle: a.title,
          className: a.className,
          submission: s,
        }))
    );
  }, [assignments]);

  const pendingAssignmentsCount = useMemo(() => {
    return assignments.filter((a) => {
      const classStudentCount = students.filter((s) => s.classId === a.classId).length;
      const needsReview = a.submissions.some((s) => s.status === 'pending_review');
      return needsReview || a.submissions.length < classStudentCount;
    }).length;
  }, [assignments, students]);

  const overallCohortAvg = useMemo(() => {
    if (students.length === 0) return 0;
    return Math.round(students.reduce((acc, s) => acc + s.averageScore, 0) / students.length);
  }, [students]);

  const supportNeededCount = useMemo(
    () => students.filter((s) => s.needsSupport || s.averageScore < 65).length,
    [students]
  );

  const formatDateTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onSelectModule('classrooms')}
          className="text-left p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-mono uppercase tracking-[0.06em]">Classes &amp; Subjects</span>
            <GraduationCap className="w-4 h-4 text-brand-600 dark:text-brand-400" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-display font-semibold text-slate-900 dark:text-white tabular-nums">
            {classrooms.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {uniqueSubjects.join(' · ') || 'No subjects yet'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectModule('intelligence')}
          className="text-left p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-mono uppercase tracking-[0.06em]">Total Students</span>
            <Users className="w-4 h-4 text-brand-600 dark:text-brand-400" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-display font-semibold text-slate-900 dark:text-white tabular-nums">
            {students.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {supportNeededCount} needing support
          </p>
        </button>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-mono uppercase tracking-[0.06em]">Upcoming Lessons</span>
            <Calendar className="w-4 h-4 text-ochre-600 dark:text-ochre-400" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-display font-semibold text-slate-900 dark:text-white tabular-nums">
            {upcomingLessons.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {upcomingLessons[0] ? `Next: ${upcomingLessons[0].topic}` : 'All lessons up to date'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectModule('assignments')}
          className="text-left p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-mono uppercase tracking-[0.06em]">Pending Assessments</span>
            <ClipboardCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-display font-semibold text-slate-900 dark:text-white tabular-nums">
            {pendingAssignmentsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {pendingReviewSubmissions.length} written response{pendingReviewSubmissions.length === 1 ? '' : 's'} to review
          </p>
        </button>
      </div>

      {/* Main Two-Column Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Class Performance Overview & Assigned Classes */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2DDD3] dark:border-[#26313A] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
                Class Performance Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                Cohort average mastery: {overallCohortAvg}% across {classrooms.length} assigned classes
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectModule('classrooms')}
              className="text-xs font-medium text-brand-700 dark:text-brand-400 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>Manage Classes</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
            {classrooms.map((cls) => {
              const roster = students.filter((s) => s.classId === cls.id);
              const atRisk = roster.filter((s) => s.needsSupport || s.averageScore < 65).length;
              return (
                <div key={cls.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                      <span className="text-brand-700 dark:text-brand-400 font-semibold">{cls.curriculum}</span>
                      <span>·</span>
                      <span>{cls.gradeOrForm}</span>
                      <span>·</span>
                      <span>{cls.room}</span>
                      <span>·</span>
                      <span>{cls.schedule}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                      {cls.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {roster.length} students · {cls.groups.length} learning groups · {cls.attendanceRate}% attendance
                      {atRisk > 0 ? ` · ${atRisk} requiring support` : ''}
                    </p>
                  </div>

                  <div className="sm:w-52 shrink-0 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">Class Avg</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{cls.averageScore}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#EFECE4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          cls.averageScore >= 75
                            ? 'bg-emerald-600 dark:bg-emerald-500'
                            : cls.averageScore >= 65
                            ? 'bg-brand-600 dark:bg-brand-500'
                            : 'bg-amber-600 dark:bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(4, cls.averageScore))}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Column: Upcoming Lessons & Pending Written Reviews */}
        <div className="xl:col-span-5 space-y-5">
          {/* Upcoming Lessons */}
          <section className="rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2DDD3] dark:border-[#26313A] flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
                Upcoming Lessons
              </h2>
              <button
                type="button"
                onClick={() => onSelectModule('ai-assistant')}
                className="text-xs font-medium text-brand-700 dark:text-brand-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Draft Plan</span>
              </button>
            </div>

            <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
              {upcomingLessons.length === 0 ? (
                <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                  No upcoming lessons scheduled. Add a lesson from My Classrooms.
                </div>
              ) : (
                upcomingLessons.slice(0, 4).map((lesson) => (
                  <div key={lesson.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="truncate">{lesson.className} · {lesson.room}</span>
                      <span className="shrink-0">{formatDateTime(lesson.scheduledFor)}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {lesson.topic}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenAiLessonPlan(lesson.classId, lesson.topic)}
                        className="text-xs font-medium text-brand-700 dark:text-brand-400 hover:underline cursor-pointer inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>AI Lesson Plan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleLessonStatus(lesson.classId, lesson.id, 'taught')}
                        className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Taught</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Pending Assignments & Written Review Queue */}
          <section className="rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2DDD3] dark:border-[#26313A] flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
                Pending Assignments &amp; Reviews
              </h2>
              <button
                type="button"
                onClick={() => onSelectModule('assignments')}
                className="text-xs font-medium text-brand-700 dark:text-brand-400 hover:underline cursor-pointer"
              >
                Open Gradebook
              </button>
            </div>

            <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
              {pendingReviewSubmissions.length === 0 ? (
                <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                  All submitted written responses have been reviewed.
                </div>
              ) : (
                pendingReviewSubmissions.slice(0, 4).map((item) => (
                  <div key={item.submission.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {item.submission.studentName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                        {item.assignmentTitle} · Obj {item.submission.objectiveScore}/{item.submission.objectiveMaxScore}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenAssignmentReview(item.assignmentId)}
                      className="px-3 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      Review
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Recent Teaching Activity */}
      <section className="rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              Recent Teaching Activity
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onSelectModule('resources')}
            className="text-xs text-brand-700 dark:text-brand-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Open Curriculum Resources</span>
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {activityHistory.slice(0, 3).map((act) => (
            <div
              key={act.id}
              className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A]"
            >
              <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 tabular-nums">
                {act.module} · {new Date(act.timestamp).toLocaleDateString()}
              </p>
              <p className="text-xs font-semibold text-slate-900 dark:text-white mt-1">{act.action}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">{act.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
