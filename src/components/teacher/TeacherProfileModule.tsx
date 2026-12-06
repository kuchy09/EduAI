import React, { useState } from 'react';
import {
  Award,
  Building2,
  Check,
  Clock,
  Save,
  Sliders,
} from 'lucide-react';
import type {
  TeacherPortalWorkspace,
  TeacherProfileData,
} from '../../../shared/teacherPortalTypes';

interface TeacherProfileModuleProps {
  workspace: TeacherPortalWorkspace;
  onSaveProfile: (patch: Partial<TeacherProfileData>) => Promise<void>;
}

export function TeacherProfileModule({
  workspace,
  onSaveProfile,
}: TeacherProfileModuleProps) {
  const [form, setForm] = useState<TeacherProfileData>(() => workspace.profile);
  const [subjectsText, setSubjectsText] = useState(() =>
    workspace.profile.assignedSubjects.join(', ')
  );
  const [busy, setBusy] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSavedToast(false);
    try {
      const parsedSubjects = subjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onSaveProfile({
        ...form,
        assignedSubjects: parsedSubjects,
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Left: Professional Credentials & Settings */}
      <form
        onSubmit={handleSubmit}
        className="xl:col-span-7 space-y-5"
      >
        <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2DDD3] dark:border-[#26313A] pb-3">
            <Award className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              Professional Information &amp; Assigned School
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">Full Name</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs sm:text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">Account Email</label>
              <input
                type="email"
                readOnly
                value={form.email}
                className="w-full px-3 py-2 rounded-xl bg-[#EFECE4]/60 dark:bg-[#11161A]/60 border border-[#E2DDD3] dark:border-[#26313A] text-xs font-mono text-slate-600 dark:text-slate-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">Academic Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs sm:text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">TSC / Faculty ID</label>
              <input
                type="text"
                value={form.tscNumber}
                onChange={(e) => setForm({ ...form, tscNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase text-slate-500 flex items-center gap-1">
                <Building2 className="w-3 h-3" />
                <span>Assigned School</span>
              </label>
              <input
                type="text"
                value={form.assignedSchool}
                onChange={(e) => setForm({ ...form, assignedSchool: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs sm:text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs sm:text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">Qualification</label>
              <input
                type="text"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono uppercase text-slate-500 block">Curriculum Focus</label>
              <select
                value={form.curriculumFocus}
                onChange={(e) => setForm({ ...form, curriculumFocus: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              >
                <option value="CBC & KCSE">CBC &amp; KCSE</option>
                <option value="KCSE">KCSE Secondary</option>
                <option value="CBC">CBC Junior &amp; Senior</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase text-slate-500 block">
              Assigned Subjects (comma separated)
            </label>
            <input
              type="text"
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs sm:text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase text-slate-500 block">Teaching Philosophy &amp; Bio</label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white resize-none"
            />
          </div>
        </section>

        {/* Account Settings */}
        <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2DDD3] dark:border-[#26313A] pb-3">
            <Sliders className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              Account &amp; Classroom Automation Settings
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            {[
              {
                key: 'autoGradeObjective' as const,
                label: 'Automatically grade objective assessment items on submission',
              },
              {
                key: 'aiGroundingStrict' as const,
                label: 'Ground AI Teaching Assistant outputs in KICD & EduAI Library curriculum sources',
              },
              {
                key: 'parentDigestWeekly' as const,
                label: 'Prepare weekly parent progress report summaries for students needing support',
              },
              {
                key: 'emailNotifications' as const,
                label: 'Notify on new assignment submissions and parent replies',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] cursor-pointer"
              >
                <span className="text-slate-700 dark:text-slate-200 font-medium">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(form.settings[item.key])}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      settings: { ...form.settings, [item.key]: e.target.checked },
                    })
                  }
                />
              </label>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            {savedToast && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                <span>Saved</span>
              </span>
            )}
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{busy ? 'Saving...' : 'Save Teacher Profile'}</span>
            </button>
          </div>
        </section>
      </form>

      {/* Right: Teaching Activity History */}
      <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2DDD3] dark:border-[#26313A] flex items-center gap-2">
          <Clock className="w-4 h-4 text-ochre-600 dark:text-ochre-400" />
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
            Teaching Activity History
          </h2>
        </div>

        <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A] max-h-[680px] overflow-y-auto">
          {workspace.activityHistory.map((act) => (
            <div key={act.id} className="p-4 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                <span className="uppercase">{act.module}</span>
                <span>{new Date(act.timestamp).toLocaleString()}</span>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                {act.action}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">{act.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
