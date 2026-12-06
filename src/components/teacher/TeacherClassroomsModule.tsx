import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Layers,
  Plus,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  DirectoryStudentCandidate,
  LearningGroup,
  TeacherPortalWorkspace,
} from '../../../shared/teacherPortalTypes';

interface TeacherClassroomsModuleProps {
  workspace: TeacherPortalWorkspace;
  directoryStudents: DirectoryStudentCandidate[];
  onCreateClassroom: (input: {
    name: string;
    subject: string;
    gradeOrForm: string;
    curriculum: 'CBC' | 'KCSE';
    schedule: string;
    room: string;
  }) => Promise<void>;
  onScheduleLesson: (
    classId: string,
    input: { topic: string; scheduledFor: string; room?: string; durationMinutes?: number }
  ) => Promise<void>;
  onCreateGroup: (
    classId: string,
    input: { name: string; focus: LearningGroup['focus']; description: string; studentIds?: string[] }
  ) => Promise<void>;
  onEnrollStudent: (
    classId: string,
    input: {
      id?: string;
      name: string;
      email?: string;
      admissionNo?: string;
      groupId?: string;
      parentName?: string;
      parentEmail?: string;
      parentPhone?: string;
    }
  ) => Promise<void>;
  onAssignStudentGroup: (studentId: string, groupId: string | null) => Promise<void>;
  onInspectStudent: (studentId: string) => void;
}

export function TeacherClassroomsModule({
  workspace,
  directoryStudents,
  onCreateClassroom,
  onScheduleLesson,
  onCreateGroup,
  onEnrollStudent,
  onAssignStudentGroup,
  onInspectStudent,
}: TeacherClassroomsModuleProps) {
  const [selectedClassId, setSelectedClassId] = useState<string>(
    () => workspace.classrooms[0]?.id || ''
  );
  const [studentQuery, setStudentQuery] = useState('');
  const [activeGroupFilter, setActiveGroupFilter] = useState<string>('all');

  const [showNewClassForm, setShowNewClassForm] = useState(false);
  const [showNewGroupForm, setShowNewGroupForm] = useState(false);
  const [showEnrollForm, setShowEnrollForm] = useState(false);
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [busy, setBusy] = useState(false);

  // Forms
  const [className, setClassName] = useState('');
  const [classSubject, setClassSubject] = useState('Physics');
  const [classGrade, setClassGrade] = useState('Form 3');
  const [classCurriculum, setClassCurriculum] = useState<'CBC' | 'KCSE'>('KCSE');
  const [classSchedule, setClassSchedule] = useState('Mon · Wed · 09:00');
  const [classRoom, setClassRoom] = useState('Science Block 2');

  const [groupName, setGroupName] = useState('');
  const [groupFocus, setGroupFocus] = useState<LearningGroup['focus']>('Core');
  const [groupDesc, setGroupDesc] = useState('');

  const [stuName, setStuName] = useState('');
  const [stuEmail, setStuEmail] = useState('');
  const [stuAdmNo, setStuAdmNo] = useState('');
  const [stuParentName, setStuParentName] = useState('');
  const [stuParentEmail, setStuParentEmail] = useState('');
  const [stuGroupId, setStuGroupId] = useState('');

  const [lessonTopic, setLessonTopic] = useState('');
  const [lessonWhen, setLessonWhen] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(10, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  });

  const activeClass = useMemo(
    () =>
      workspace.classrooms.find((c) => c.id === selectedClassId) ||
      workspace.classrooms[0] ||
      null,
    [workspace.classrooms, selectedClassId]
  );

  const classStudents = useMemo(() => {
    if (!activeClass) return [];
    return workspace.students.filter((s) => {
      if (s.classId !== activeClass.id) return false;
      if (activeGroupFilter !== 'all') {
        if (activeGroupFilter === 'unassigned') return !s.groupId;
        if (s.groupId !== activeGroupFilter) return false;
      }
      if (studentQuery.trim()) {
        const q = studentQuery.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeClass, workspace.students, activeGroupFilter, studentQuery]);

  const handleCreateClassroomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !classSubject.trim()) return;
    setBusy(true);
    try {
      await onCreateClassroom({
        name: className.trim(),
        subject: classSubject.trim(),
        gradeOrForm: classGrade.trim(),
        curriculum: classCurriculum,
        schedule: classSchedule.trim(),
        room: classRoom.trim(),
      });
      setClassName('');
      setShowNewClassForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !groupName.trim()) return;
    setBusy(true);
    try {
      await onCreateGroup(activeClass.id, {
        name: groupName.trim(),
        focus: groupFocus,
        description: groupDesc.trim(),
      });
      setGroupName('');
      setGroupDesc('');
      setShowNewGroupForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !stuName.trim()) return;
    setBusy(true);
    try {
      await onEnrollStudent(activeClass.id, {
        name: stuName.trim(),
        email: stuEmail.trim() || undefined,
        admissionNo: stuAdmNo.trim() || undefined,
        groupId: stuGroupId || undefined,
        parentName: stuParentName.trim() || undefined,
        parentEmail: stuParentEmail.trim() || undefined,
      });
      setStuName('');
      setStuEmail('');
      setStuAdmNo('');
      setStuParentName('');
      setStuParentEmail('');
      setShowEnrollForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleEnrollDirectoryStudent = async (cand: DirectoryStudentCandidate) => {
    if (!activeClass) return;
    setBusy(true);
    try {
      await onEnrollStudent(activeClass.id, {
        id: cand.id,
        name: cand.name,
        email: cand.email,
      });
      setShowEnrollForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleScheduleLessonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !lessonTopic.trim()) return;
    setBusy(true);
    try {
      await onScheduleLesson(activeClass.id, {
        topic: lessonTopic.trim(),
        scheduledFor: new Date(lessonWhen).toISOString(),
        room: activeClass.room,
        durationMinutes: 60,
      });
      setLessonTopic('');
      setShowLessonForm(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Classroom Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {workspace.classrooms.map((cls) => {
            const isActive = activeClass?.id === cls.id;
            const count = workspace.students.filter((s) => s.classId === cls.id).length;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => {
                  setSelectedClassId(cls.id);
                  setActiveGroupFilter('all');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-brand-600 text-white border-brand-600 dark:bg-brand-500 dark:border-brand-500'
                    : 'bg-white dark:bg-[#171E24] text-slate-700 dark:text-slate-200 border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500/60'
                }`}
              >
                <span>{cls.name}</span>
                <span className="ml-2 font-mono opacity-80 tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowNewClassForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-brand-600 dark:text-brand-400" />
          <span>New Classroom</span>
        </button>
      </div>

      {/* Create Classroom Inline Panel */}
      {showNewClassForm && (
        <form
          onSubmit={handleCreateClassroomSubmit}
          className="p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              Add Assigned Classroom
            </h3>
            <button
              type="button"
              onClick={() => setShowNewClassForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Class Name (e.g. Form 2 West · Physics)"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              required
              placeholder="Subject"
              value={classSubject}
              onChange={(e) => setClassSubject(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              placeholder="Form / Grade (e.g. Grade 8 or Form 2)"
              value={classGrade}
              onChange={(e) => setClassGrade(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            />
            <select
              value={classCurriculum}
              onChange={(e) => setClassCurriculum(e.target.value as 'CBC' | 'KCSE')}
              className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            >
              <option value="KCSE">KCSE Curriculum</option>
              <option value="CBC">CBC Curriculum</option>
            </select>
            <input
              type="text"
              placeholder="Schedule (e.g. Tue · Thu · 11:00)"
              value={classSchedule}
              onChange={(e) => setClassSchedule(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              placeholder="Room / Laboratory"
              value={classRoom}
              onChange={(e) => setClassRoom(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Creating...' : 'Create Classroom'}
            </button>
          </div>
        </form>
      )}

      {activeClass && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Student List & Progress Table */}
          <section className="xl:col-span-8 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
            <div className="p-5 border-b border-[#E2DDD3] dark:border-[#26313A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                  {activeClass.curriculum} · {activeClass.gradeOrForm} · {activeClass.room} · {activeClass.schedule}
                </p>
                <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-white mt-0.5">
                  {activeClass.name}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLessonForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-ochre-600 dark:text-ochre-400" />
                  <span>Schedule Lesson</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEnrollForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Enroll Student</span>
                </button>
              </div>
            </div>

            {showLessonForm && (
              <form
                onSubmit={handleScheduleLessonSubmit}
                className="p-4 bg-[#FAF8F4] dark:bg-[#11161A] border-b border-[#E2DDD3] dark:border-[#26313A] flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
              >
                <input
                  type="text"
                  required
                  placeholder="Lesson Topic (e.g. Electromagnetic Induction)"
                  value={lessonTopic}
                  onChange={(e) => setLessonTopic(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="datetime-local"
                  value={lessonWhen}
                  onChange={(e) => setLessonWhen(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Add Lesson
                </button>
              </form>
            )}

            {showEnrollForm && (
              <div className="p-5 bg-[#FAF8F4] dark:bg-[#11161A] border-b border-[#E2DDD3] dark:border-[#26313A] space-y-4">
                {directoryStudents.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                      Registered EduAI Students Ready to Enroll
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {directoryStudents
                        .filter(
                          (cand) =>
                            !workspace.students.some(
                              (s) =>
                                s.classId === activeClass.id &&
                                (s.id === cand.id ||
                                  (cand.email && s.email.toLowerCase() === cand.email.toLowerCase()))
                            )
                        )
                        .slice(0, 6)
                        .map((cand) => (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => void handleEnrollDirectoryStudent(cand)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-brand-600" />
                            <span>{cand.name}</span>
                            <span className="text-slate-400 font-mono">{cand.email}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                <form onSubmit={handleEnrollSubmit} className="space-y-3">
                  <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                    Add Student Manually
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={stuName}
                      onChange={(e) => setStuName(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="email"
                      placeholder="Student Email"
                      value={stuEmail}
                      onChange={(e) => setStuEmail(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Admission No. (e.g. BS-3109)"
                      value={stuAdmNo}
                      onChange={(e) => setStuAdmNo(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white font-mono"
                    />
                    <input
                      type="text"
                      placeholder="Parent / Guardian Name"
                      value={stuParentName}
                      onChange={(e) => setStuParentName(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="email"
                      placeholder="Parent Email"
                      value={stuParentEmail}
                      onChange={(e) => setStuParentEmail(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                    />
                    <select
                      value={stuGroupId}
                      onChange={(e) => setStuGroupId(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                    >
                      <option value="">Learning Group (Optional)</option>
                      {activeClass.groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.focus})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEnrollForm(false)}
                      className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Add to Roster
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Search & Group Filter Toolbar */}
            <div className="px-5 py-3 border-b border-[#E2DDD3] dark:border-[#26313A] flex flex-col sm:flex-row gap-3 sm:items-center justify-between bg-[#FAF8F4]/60 dark:bg-[#151B20]">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter roster by name or admission..."
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-mono">Group:</span>
                <select
                  value={activeGroupFilter}
                  onChange={(e) => setActiveGroupFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="all">All Students</option>
                  {activeClass.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                  <option value="unassigned">Unassigned</option>
                </select>
              </div>
            </div>

            {/* Student Roster Rows */}
            <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
              {classStudents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No students match the current filter in this classroom.
                </div>
              ) : (
                classStudents.map((stu) => (
                  <div
                    key={stu.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF8F4]/70 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectStudent(stu.id)}
                          className="text-sm font-semibold text-slate-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400 cursor-pointer truncate"
                        >
                          {stu.name}
                        </button>
                        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                          {stu.admissionNo}
                        </span>
                        {stu.needsSupport && (
                          <span className="text-[11px] font-mono text-amber-700 dark:text-amber-400 font-semibold">
                            · Support Recommended
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {stu.email} · Guardian: {stu.parentName}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      {/* Progress bar + score */}
                      <div className="w-32 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">Progress {stu.overallProgress}%</span>
                          <span className="font-semibold text-slate-900 dark:text-white">{stu.averageScore}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#EFECE4] dark:bg-[#11161A] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              stu.averageScore >= 75
                                ? 'bg-emerald-600'
                                : stu.averageScore >= 65
                                ? 'bg-brand-600'
                                : 'bg-amber-600'
                            }`}
                            style={{ width: `${stu.overallProgress}%` }}
                          />
                        </div>
                      </div>

                      {/* Learning Group Reassignment */}
                      <select
                        value={stu.groupId || ''}
                        aria-label={`Assign learning group for ${stu.name}`}
                        onChange={(e) =>
                          void onAssignStudentGroup(stu.id, e.target.value ? e.target.value : null)
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-800 dark:text-slate-200 max-w-[175px]"
                      >
                        <option value="">No Learning Group</option>
                        {activeClass.groups.map((grp) => (
                          <option key={grp.id} value={grp.id}>
                            {grp.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Learning Groups Panel */}
          <section className="xl:col-span-4 space-y-4">
            <div className="rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2DDD3] dark:border-[#26313A] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                  <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                    Learning Groups
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewGroupForm((v) => !v)}
                  className="text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Group</span>
                </button>
              </div>

              {showNewGroupForm && (
                <form
                  onSubmit={handleCreateGroupSubmit}
                  className="p-4 bg-[#FAF8F4] dark:bg-[#11161A] border-b border-[#E2DDD3] dark:border-[#26313A] space-y-2.5"
                >
                  <input
                    type="text"
                    required
                    placeholder="Group Name (e.g. Exam Essay Clinic)"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                  />
                  <select
                    value={groupFocus}
                    onChange={(e) => setGroupFocus(e.target.value as LearningGroup['focus'])}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Foundation">Foundation Track</option>
                    <option value="Core">Core Track</option>
                    <option value="Accelerated">Accelerated Track</option>
                    <option value="Lab">Practical Lab Team</option>
                  </select>
                  <textarea
                    rows={2}
                    placeholder="Learning objective or differentiation focus..."
                    value={groupDesc}
                    onChange={(e) => setGroupDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewGroupForm(false)}
                      className="px-2.5 py-1 text-xs text-slate-500 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3.5 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Create Group
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
                {activeClass.groups.length === 0 ? (
                  <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                    Organize learners into Foundation, Core, Accelerated, or Lab groups to differentiate pacing.
                  </div>
                ) : (
                  activeClass.groups.map((grp) => {
                    const members = workspace.students.filter(
                      (s) => s.classId === activeClass.id && s.groupId === grp.id
                    );
                    return (
                      <div key={grp.id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-brand-700 dark:text-brand-400 font-semibold">
                            {grp.focus}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums inline-flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {members.length} members
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {grp.name}
                        </h4>
                        {grp.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {grp.description}
                          </p>
                        )}
                        {members.length > 0 && (
                          <p className="text-xs text-slate-700 dark:text-slate-300 pt-1">
                            {members.map((m) => m.name).join(' · ')}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
