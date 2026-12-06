import React from 'react';
import { Loader2 } from 'lucide-react';

interface BookSkeletonGridProps {
  message?: string;
}

export const BookSkeletonGrid: React.FC<BookSkeletonGridProps> = ({
  message = 'Assembling Scholarly Library & Curriculum Shelves...',
}) => {
  return (
    <div className="w-full space-y-6 py-6 px-2 sm:px-4">
      <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/80 dark:bg-[#161C23]/80 backdrop-blur-md border border-[#E2DDD3] dark:border-[#26313A] shadow-sm">
        <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white font-display">
            {message}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Syncing cloud textbooks, reading progress, and AI study resources...
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col bg-white dark:bg-[#171E24] border border-[#E2DDD3] dark:border-[#26313A] rounded-2xl p-3.5 space-y-3 shadow-sm animate-pulse"
          >
            {/* Cover image placeholder */}
            <div className="w-full aspect-[3/4] rounded-xl bg-slate-200 dark:bg-slate-800/80 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 dark:via-white/5 to-transparent animate-pulse" />
            </div>
            {/* Title & Author */}
            <div className="space-y-2 pt-1">
              <div className="h-4 w-4/5 rounded-md bg-slate-200 dark:bg-slate-800/80" />
              <div className="h-3 w-1/2 rounded-md bg-slate-200 dark:bg-slate-800/80" />
            </div>
            {/* Footer pill */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
              <div className="h-3 w-1/3 rounded-full bg-slate-200 dark:bg-slate-800/80" />
              <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800/80" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
