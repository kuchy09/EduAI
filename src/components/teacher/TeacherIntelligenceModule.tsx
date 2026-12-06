import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  MessageSquare,
  Search,
  TrendingUp,
} from 'lucide-react';
import type {
  TeacherPortalWorkspace,
  TeacherStudentRecord,
} from '../../../shared/teacherPortalTypes';

interface TeacherIntelligenceModuleProps {
  workspace: TeacherPortalWorkspace;
  initialStudentId?: string;
  onMessageParentOrStudent: (studentId: string, channel: 'parent' | 'student' | 'progress_report') => void;
  onRecommendResourceForStudent: (student: TeacherStudentRecord) => void;
}

export function TeacherIntelligenceModule({
  workspace,
  initialStudentId,
  onMessageParentOrStudent,
  onRecommendResourceForStudent,
}: TeacherIntelligenceModuleProps) {
  const [classFilter, setClassFilter] = useState('all');
  const [supportOnly, setSupportOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    () => initialStudentId || workspace.students[0]?.id || ''
  );

  useEffect(() => {
    if (initialStudentId) {
      setSelectedStudentId(initialStudentId);
    }
  }, [initialStudentId]);

  const supportStudents = useMemo(
    () => workspace.students.filter((s) => s.needsSupport || s.averageScore < 65),
    [workspace.students]
  );

  const filteredStudents = useMemo(() => {
    return workspace.students.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (supportOnly && !(s.needsSupport || s.averageScore < 65)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [workspace.students, classFilter, supportOnly, search]);

  const activeStudent = useMemo(
    () =>
      filteredStudents.find((s) => s.id === selectedStudentId) ||
      workspace.students.find((s) => s.id === selectedStudentId) ||
      filteredStudents[0] ||
      workspace.students[0] ||
      null,
    [filteredStudents, workspace.students, selectedStudentId]
  );

  const trendPolyline = useMemo(() => {
    const pts = activeStudent?.trendHistory || [];
    if (pts.length === 0) return '';
    const w = 320;
    const h = 92;
    const padX = 16;
    const padY = 12;
    return pts
      .map((p, idx) => {
        const x =
          pts.length === 1
            ? w / 2
            : padX + (idx / (pts.length - 1)) * (w - padX * 2);
        const clamped = Math.max(0, Math.min(100, p.score));
        const y = h - padY - (clamped / 100) * (h - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [activeStudent]);

  return (
    <div className="space-y-6">
      {/* Students Requiring Additional Support Alert Band */}
      {supportStudents.length > 0 && (
        <section className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-sm font-display font-semibold">
                Students Requiring Additional Support ({supportStudents.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSupportOnly((v) => !v)}
              className="text-xs font-medium text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
            >
              {supportOnly ? 'Show All Students' : 'Filter Roster to Support List'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {supportStudents.map((stu) => (
              <div
                key={stu.id}
                className="p-3.5 rounded-xl bg-white dark:bg-[#171E24] border border-amber-200/80 dark:border-amber-900/40 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedStudentId(stu.id)}
                    className="text-sm font-semibold text-slate-900 dark:text-white hover:text-brand-600 cursor-pointer truncate"
                  >
                    {stu.name}
                  </button>
                  <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                    {stu.averageScore}% Avg
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {stu.className}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  {stu.supportReason || `Weakest area: ${stu.weaknesses[0] || 'Core concepts'}`}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => onMessageParentOrStudent(stu.id, 'parent')}
                    className="text-brand-700 dark:text-brand-400 hover:underline cursor-pointer"
                  >
                    Message Parent
                  </button>
                  <button
                    type="button"
                    onClick={() => onRecommendResourceForStudent(stu)}
                    className="text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                  >
                    Recommend Book
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Analytics Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Student Directory Selector */}
        <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
          <div className="p-4 border-b border-[#E2DDD3] dark:border-[#26313A] space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search student or admission..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="all">All Assigned Classes</option>
                {workspace.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={supportOnly}
                  onChange={(e) => setSupportOnly(e.target.checked)}
                />
                <span>Support only</span>
              </label>
            </div>
          </div>

          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A] max-h-[540px] overflow-y-auto">
            {filteredStudents.map((stu) => {
              const isSelected = activeStudent?.id === stu.id;
              return (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => setSelectedStudentId(stu.id)}
                  className={`w-full text-left p-4 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#FAF8F4] dark:bg-white/[0.04]'
                      : 'hover:bg-[#FAF8F4]/60 dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {stu.name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {stu.className} · {stu.admissionNo}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <p
                      className={`text-sm font-semibold ${
                        stu.averageScore >= 75
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : stu.averageScore >= 65
                          ? 'text-brand-700 dark:text-brand-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {stu.averageScore}%
                    </p>
                    <p className="text-[11px] text-slate-400">Progress {stu.overallProgress}%</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Individual Student Analytics Detail */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] p-5 sm:p-6 space-y-6">
          {!activeStudent ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Select a student to inspect individual analytics and performance trends.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2DDD3] dark:border-[#26313A]">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                    {activeStudent.className} · {activeStudent.admissionNo}
                    {activeStudent.groupName ? ` · ${activeStudent.groupName}` : ''}
                  </p>
                  <h2 className="text-xl font-display font-semibold text-slate-900 dark:text-white mt-0.5">
                    {activeStudent.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Guardian: {activeStudent.parentName} · {activeStudent.parentEmail || activeStudent.email}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onMessageParentOrStudent(activeStudent.id, 'progress_report')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Compile Progress Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRecommendResourceForStudent(activeStudent)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                    <span>Recommend Resource</span>
                  </button>
                </div>
              </div>

              {/* 4 Individual Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A]">
                  <p className="text-[11px] font-mono uppercase text-slate-500">Avg Score</p>
                  <p className="text-xl font-display font-semibold text-slate-900 dark:text-white tabular-nums mt-1">
                    {activeStudent.averageScore}%
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A]">
                  <p className="text-[11px] font-mono uppercase text-slate-500">Syllabus Progress</p>
                  <p className="text-xl font-display font-semibold text-slate-900 dark:text-white tabular-nums mt-1">
                    {activeStudent.overallProgress}%
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A]">
                  <p className="text-[11px] font-mono uppercase text-slate-500">Attendance</p>
                  <p className="text-xl font-display font-semibold text-slate-900 dark:text-white tabular-nums mt-1">
                    {activeStudent.attendanceRate}%
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A]">
                  <p className="text-[11px] font-mono uppercase text-slate-500">Weekly Reading</p>
                  <p className="text-xl font-display font-semibold text-slate-900 dark:text-white tabular-nums mt-1">
                    {activeStudent.readingHoursWeek}h
                  </p>
                </div>
              </div>

              {/* Performance Trends SVG + Topic Mastery */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                      <span>Performance Trend</span>
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-200 tabular-nums">
                      4-Week Trajectory
                    </span>
                  </div>
                  <svg viewBox="0 0 320 92" className="w-full h-24 overflow-visible">
                    <line x1="16" y1="20" x2="304" y2="20" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
                    <line x1="16" y1="50" x2="304" y2="50" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
                    {trendPolyline && (
                      <polyline
                        fill="none"
                        stroke="#0f5c6e"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={trendPolyline}
                      />
                    )}
                    {activeStudent.trendHistory.map((p, idx) => {
                      const len = activeStudent.trendHistory.length;
                      const x = len === 1 ? 160 : 16 + (idx / (len - 1)) * 288;
                      const y = 80 - (Math.max(0, Math.min(100, p.score)) / 100) * 68;
                      return (
                        <g key={p.label}>
                          <circle cx={x} cy={y} r="3.5" fill="#c27d1a" />
                          <text x={x} y={90} textAnchor="middle" className="fill-slate-400 text-[9px] font-mono">
                            {p.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] space-y-2.5">
                  <p className="text-xs font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                    Topic Mastery Breakdown
                  </p>
                  <div className="space-y-2">
                    {activeStudent.topicMastery.map((tm) => (
                      <div key={tm.topic} className="space-y-1">
                        <div className="flex justify-between text-xs font-mono tabular-nums">
                          <span className="text-slate-700 dark:text-slate-300 truncate">{tm.topic}</span>
                          <span className="font-semibold text-slate-900 dark:text-white">{tm.mastery}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white dark:bg-[#171E24] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              tm.mastery >= 75
                                ? 'bg-emerald-600'
                                : tm.mastery >= 65
                                ? 'bg-brand-600'
                                : 'bg-amber-600'
                            }`}
                            style={{ width: `${tm.mastery}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Strengths and Weaknesses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] space-y-2">
                  <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-emerald-700 dark:text-emerald-400 font-semibold">
                    Observed Strengths
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                    {activeStudent.strengths.map((str) => (
                      <li key={str}>{str}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] space-y-2">
                  <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-amber-700 dark:text-amber-400 font-semibold">
                    Weaknesses &amp; Focus Areas
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                    {activeStudent.weaknesses.map((wk) => (
                      <li key={wk}>{wk}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
