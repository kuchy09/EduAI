import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Search,
  Share2,
} from 'lucide-react';
import { Book } from '../../types';
import { BookCoverVisual } from '../BookCoverVisual';
import type {
  SharedResourceItem,
  TeacherPortalWorkspace,
} from '../../../shared/teacherPortalTypes';

interface TeacherResourcesModuleProps {
  workspace: TeacherPortalWorkspace;
  books: Book[];
  onOpenBook: (book: Book) => void;
  onShareResource: (input: {
    title: string;
    resourceType: SharedResourceItem['resourceType'];
    bookId?: string;
    subject: string;
    curriculum: 'CBC' | 'KCSE';
    targetClassId: string;
    targetGroupId?: string;
    notes: string;
  }) => Promise<void>;
}

export function TeacherResourcesModule({
  workspace,
  books,
  onOpenBook,
  onShareResource,
}: TeacherResourcesModuleProps) {
  const [search, setSearch] = useState('');
  const [curriculumFilter, setCurriculumFilter] = useState<'All' | 'CBC' | 'KCSE'>('All');
  const [targetClassId, setTargetClassId] = useState<string>(
    () => workspace.classrooms[0]?.id || ''
  );
  const [targetGroupId, setTargetGroupId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState('');
  const [customType, setCustomType] = useState<SharedResourceItem['resourceType']>('exercise');
  const [customNotes, setCustomNotes] = useState('');
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [busyBookId, setBusyBookId] = useState<string | null>(null);

  const selectedClass = workspace.classrooms.find((c) => c.id === targetClassId) || workspace.classrooms[0];

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      const cat = String(b.category || '').toUpperCase();
      const title = String(b.title || '').toUpperCase();
      if (curriculumFilter === 'CBC' && !cat.includes('CBC') && !title.includes('CBC') && !title.includes('GRADE')) {
        return false;
      }
      if (curriculumFilter === 'KCSE' && !cat.includes('KCSE') && !title.includes('KLB') && !title.includes('PHYSICS') && !title.includes('CHEMISTRY')) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          (b.author || '').toLowerCase().includes(q) ||
          (b.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [books, curriculumFilter, search]);

  const handleRecommendBook = async (book: Book) => {
    if (!selectedClass) return;
    setBusyBookId(book.id);
    setShareNotice(null);
    try {
      const inferredCurriculum: 'CBC' | 'KCSE' =
        String(book.title + ' ' + book.category).toUpperCase().includes('CBC') || selectedClass.curriculum === 'CBC'
          ? 'CBC'
          : 'KCSE';
      await onShareResource({
        title: book.title,
        resourceType: 'book',
        bookId: book.id,
        subject: selectedClass.subject,
        curriculum: inferredCurriculum,
        targetClassId: selectedClass.id,
        targetGroupId: targetGroupId || undefined,
        notes: customNotes.trim() || `Recommended curriculum textbook from EduAI Library for ${selectedClass.name}.`,
      });
      setShareNotice(`Recommended "${book.title}" to ${selectedClass.name}.`);
    } finally {
      setBusyBookId(null);
    }
  };

  const handleShareCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !customTitle.trim()) return;
    await onShareResource({
      title: customTitle.trim(),
      resourceType: customType,
      subject: selectedClass.subject,
      curriculum: selectedClass.curriculum,
      targetClassId: selectedClass.id,
      targetGroupId: targetGroupId || undefined,
      notes: customNotes.trim() || 'Shared by teacher.',
    });
    setCustomTitle('');
    setCustomNotes('');
    setShareNotice(`Shared "${customTitle.trim()}" with ${selectedClass.name}.`);
  };

  return (
    <div className="space-y-6">
      {/* Target Recipient Selector & Custom Exercise Share */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 p-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
                Share Curriculum Material or Exercise
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose a target class (and optional learning group) before recommending a book or exercise.
              </p>
            </div>
          </div>

          <form onSubmit={handleShareCustom} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={targetClassId}
                onChange={(e) => {
                  setTargetClassId(e.target.value);
                  setTargetGroupId('');
                }}
                className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              >
                {workspace.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.curriculum})
                  </option>
                ))}
              </select>

              <select
                value={targetGroupId}
                onChange={(e) => setTargetGroupId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              >
                <option value="">Entire Classroom</option>
                {(selectedClass?.groups || []).map((g) => (
                  <option key={g.id} value={g.id}>
                    Group: {g.name}
                  </option>
                ))}
              </select>

              <select
                value={customType}
                onChange={(e) => setCustomType(e.target.value as any)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              >
                <option value="exercise">Practice Exercise</option>
                <option value="revision_pack">Revision Pack</option>
                <option value="lesson_note">Lesson Note</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                placeholder="Exercise or Material Title (e.g. KCSE Paper 2 Titration Drill)"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Exercise</span>
              </button>
            </div>

            <input
              type="text"
              placeholder="Optional teacher recommendation note (applies to custom shares & book recommendations below)..."
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
            />
          </form>

          {shareNotice && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {shareNotice}
            </p>
          )}
        </section>

        {/* Shared Curriculum Resources History */}
        <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2DDD3] dark:border-[#26313A]">
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              Shared &amp; Recommended to Students ({workspace.sharedResources.length})
            </h3>
          </div>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#26313A] max-h-64 overflow-y-auto">
            {workspace.sharedResources.map((res) => (
              <div key={res.id} className="p-4 space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-brand-700 dark:text-brand-400">
                  {res.curriculum} · {res.resourceType.replace('_', ' ')} · {res.targetClassName}
                  {res.targetGroupName ? ` (${res.targetGroupName})` : ''}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                  {res.title}
                </p>
                {res.notes && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{res.notes}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* EduAI Curriculum Library Browser */}
      <section className="rounded-2xl bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] overflow-hidden">
        <div className="p-5 border-b border-[#E2DDD3] dark:border-[#26313A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
                EduAI Library &amp; Curriculum-Aligned Textbooks
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Open textbooks directly in the Reader or recommend them to your assigned classes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search EduAI books..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] text-xs text-slate-900 dark:text-white"
              />
            </div>

            {(['All', 'KCSE', 'CBC'] as const).map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => setCurriculumFilter(curr)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono cursor-pointer border ${
                  curriculumFilter === curr
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-[#FAF8F4] dark:bg-[#11161A] text-slate-700 dark:text-slate-300 border-[#E2DDD3] dark:border-[#26313A]'
                }`}
              >
                {curr}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
          {filteredBooks.slice(0, 12).map((book) => (
            <div
              key={book.id}
              className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#11161A] border border-[#E2DDD3] dark:border-[#26313A] flex gap-3.5"
            >
              <div className="w-16 h-22 shrink-0 rounded-lg overflow-hidden border border-[#E2DDD3] dark:border-[#26313A]">
                <BookCoverVisual book={book} />
              </div>
              <div className="min-w-0 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400 truncate">
                    {book.category || 'Curriculum Text'}
                  </p>
                  <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 mt-0.5">
                    {book.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {book.author || 'EduAI Curriculum Press'}
                  </p>
                </div>

                <div className="pt-2.5 flex items-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book)}
                    className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 hover:text-brand-600 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open Book</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyBookId === book.id || !selectedClass}
                    onClick={() => void handleRecommendBook(book)}
                    className="inline-flex items-center gap-1 text-brand-700 dark:text-brand-400 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Share2 className="w-3 h-3" />
                    <span>{busyBookId === book.id ? 'Sharing...' : 'Recommend'}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
