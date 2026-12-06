import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Mail,
  Megaphone,
  Send,
  Users,
} from 'lucide-react';
import type {
  CommunicationMessage,
  TeacherPortalWorkspace,
} from '../../../shared/teacherPortalTypes';

interface TeacherCommunicationModuleProps {
  workspace: TeacherPortalWorkspace;
  initialStudentId?: string;
  initialChannel?: CommunicationMessage['channel'];
  onSendCommunication: (input: {
    channel: CommunicationMessage['channel'];
    classId?: string;
    studentId?: string;
    recipientName?: string;
    recipientEmail?: string;
    title: string;
    body: string;
  }) => Promise<void>;
}

const CHANNELS: Array<{
  id: CommunicationMessage['channel'];
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'announcement', label: 'Class Announcements', icon: Megaphone },
  { id: 'student', label: 'Student Messages', icon: Users },
  { id: 'parent', label: 'Parent Communication', icon: Mail },
  { id: 'progress_report', label: 'Academic Progress Reports', icon: FileText },
];

export function TeacherCommunicationModule({
  workspace,
  initialStudentId,
  initialChannel,
  onSendCommunication,
}: TeacherCommunicationModuleProps) {
  const [channel, setChannel] = useState<CommunicationMessage['channel']>(
    initialChannel || 'announcement'
  );
  const [classId, setClassId] = useState<string>(
    () => workspace.classrooms[0]?.id || ''
  );
  const [studentId, setStudentId] = useState<string>(
    () => initialStudentId || workspace.students[0]?.id || ''
  );
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialChannel) setChannel(initialChannel);
    if (initialStudentId) setStudentId(initialStudentId);
  }, [initialChannel, initialStudentId]);

  const selectedStudent = useMemo(
    () => workspace.students.find((s) => s.id === studentId) || workspace.students[0],
    [workspace.students, studentId]
  );

  // Auto-populate structured Academic Progress Report draft when switching to progress_report
  const handleCompileProgressDraft = () => {
    if (!selectedStudent) return;
    setTitle(`Academic Progress Report · ${selectedStudent.name} (${selectedStudent.className})`);
    setBody(
      `Dear ${selectedStudent.parentName},\n\n` +
        `Here is ${selectedStudent.name}'s current academic progress summary in ${selectedStudent.className}:\n` +
        `- Overall Assessment Average: ${selectedStudent.averageScore}%\n` +
        `- Syllabus Reading & Module Progress: ${selectedStudent.overallProgress}%\n` +
        `- Class Attendance: ${selectedStudent.attendanceRate}%\n` +
        `- Key Strengths: ${selectedStudent.strengths.join(', ')}\n` +
        `- Priority Focus Areas: ${selectedStudent.weaknesses.join(', ')}\n\n` +
        `Recommended Action: Continue daily guided practice via EduAI Library and attend upcoming revision check-ins.\n\n` +
        `Warm regards,\n${workspace.profile.fullName}\n${workspace.profile.assignedSchool}`
    );
  };

  useEffect(() => {
    if (channel === 'progress_report' && selectedStudent && !title) {
      handleCompileProgressDraft();
    }
  }, [channel, selectedStudent?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    setSentNotice(null);
    try {
      await onSendCommunication({
        channel,
        classId: channel === 'announcement' ? classId : selectedStudent?.classId,
        studentId: channel === 'announcement' ? undefined : selectedStudent?.id,
        title: title.trim(),
        body: body.trim(),
      });
      setSentNotice(`Dispatched to ${channel === 'announcement' ? 'class cohort' : selectedStudent?.name || 'recipient'}.`);
      setTitle('');
      setBody('');
    } finally {
      setBusy(false);
    }
  };

  const visibleMessages = useMemo(
    () => workspace.communications.filter((m) => m.channel === channel),
    [workspace.communications, channel]
  );

  return (
    <div className="space-y-6">
      {/* Channel Tabs */}
      <div className="flex flex-wrap gap-2">
        {CHANNELS.map((ch) => {
          const Icon = ch.icon;
          const active = channel === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setChannel(ch.id);
                setSentNotice(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-brand-600 text-white border-brand-600 dark:bg-brand-500'
                  : 'bg-white dark:bg-[#171E24] text-slate-700 dark:text-slate-200 border-[#E2DDD3] dark:border-[#26313A] hover:border-brand-500/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{ch.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              {CHANNELS.find((c) => c.id === channel)?.label}
            </h2>
            {channel === 'progress_report' && (
              <button
                type="button"
                onClick={handleCompileProgressDraft}
                className="text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline cursor-pointer"
              >
                Auto-Fill Metrics
              </button>
            )}
          </div>

          {channel === 'announcement' ? (
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">
                Target Classroom
              </label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              >
                {workspace.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">
                {channel === 'student' ? 'Select Student' : 'Select Student & Guardian'}
              </label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              >
                {workspace.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {channel === 'student'
                      ? `${s.name} (${s.className})`
                      : `${s.parentName} — Parent of ${s.name}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase text-slate-500 block">
              Subject / Title
            </label>
            <input
              type="text"
              required
              placeholder="Enter subject line..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase text-slate-500 block">
              Message Content
            </label>
            <textarea
              rows={channel === 'progress_report' ? 8 : 5}
              required
              placeholder="Write your announcement, student coaching note, or parent update..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white leading-relaxed resize-y"
            />
          </div>

          {sentNotice && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {sentNotice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {busy
                ? 'Sending...'
                : channel === 'progress_report'
                ? 'Publish & Dispatch Progress Report'
                : 'Send Message'}
            </span>
          </button>
        </form>

        {/* Sent Log */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2DDD3] dark:border-[#26313A] flex items-center justify-between">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              Sent History · {CHANNELS.find((c) => c.id === channel)?.label}
            </h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {visibleMessages.length} item{visibleMessages.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A]">
            {visibleMessages.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No {CHANNELS.find((c) => c.id === channel)?.label.toLowerCase()} dispatched yet.
              </div>
            ) : (
              visibleMessages.map((msg) => (
                <article key={msg.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      To: {msg.recipientName}
                      {msg.recipientEmail ? ` · ${msg.recipientEmail}` : ''}
                    </span>
                    <span>{new Date(msg.sentAt).toLocaleString()}</span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {msg.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {msg.body}
                  </p>
                  {msg.reportMetrics && (
                    <div className="pt-2 text-[11px] font-mono text-brand-700 dark:text-brand-400 tabular-nums">
                      Verified Snapshot · Avg {msg.reportMetrics.averageScore}% · Progress {msg.reportMetrics.progress}% · Attendance {msg.reportMetrics.attendanceRate}%
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
