import { Book, Bookmark, Highlight, BookConversionOverview, CanonicalBookChapter } from '../types';
import { ChevronLeft, List, Settings, MessageSquareText, Search, BookmarkPlus, Bookmark as BookmarkIcon, ExternalLink, FileText, ChevronRight, Highlighter, Trash2, X, CheckCircle2, Loader2, Download as DownloadIcon, Sun, Moon, Copy, BookOpen, Share, WifiOff, HardDriveDownload, Headphones, Languages, PanelRightClose, PanelRightOpen } from 'lucide-react';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Document, Page } from 'react-pdf';
import { motion, AnimatePresence } from 'motion/react';
import { supabase, getPersistedDeviceSession } from '../lib/supabase';
import { logReadingProgress } from '../lib/readingGoal';
import { useOffline } from '../lib/useOffline';
import {
  getCachedBookBlobUrl,
  queueOfflineAction,
  saveReadingProgressLocal,
  getReadingProgressLocal,
  saveBookContentLocal,
  saveHighlightLocal,
  getHighlightsLocal,
  deleteHighlightLocal,
  saveBookmarkLocal
} from '../lib/offlineManager';
import { triggerCapsuleFeedback } from '../lib/feedback';
import { QuoteCardModal } from './QuoteCardModal';
import { ReaderStudyPanel, ReaderVisualTheme, StudyInspectorTab, WorkspaceStudyNote } from './ReaderStudyPanel';
import { EpubReader } from './EpubReader';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import '../lib/pdfWorker';

function DownloadFallback({ book }: { book: Book }) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadComplete, setDownloadComplete] = useState(false);

  const handleDownload = async () => {
    setIsDownloading(true);
    setDownloadComplete(false);
    try {
      const fileKey = book.fileUrl || book.id;
      const url = `/api/download?key=${encodeURIComponent(fileKey)}`;
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Download failed');
      
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      const extension = (book.fileUrl || 'pdf').split('.').pop()?.substring(0, 4) || 'pdf';
      const cleanExtension = extension.includes('?') ? extension.split('?')[0] : extension;
      a.download = `${book.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.${cleanExtension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      
      setDownloadComplete(true);
      setTimeout(() => setDownloadComplete(false), 3000);
    } catch (err) {
      console.warn('Failed to download blob directly, opening in new tab:', err);
      const fileKey = book.fileUrl || book.id;
      const fallbackUrl = `/api/download?key=${encodeURIComponent(fileKey)}`;
      window.open(fallbackUrl, '_blank');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <button onClick={handleDownload} disabled={isDownloading || downloadComplete} className="mt-4 px-4 py-2 bg-stone-200 text-stone-800 rounded-lg hover:bg-stone-300 transition-colors inline-block text-sm flex items-center justify-center gap-2">
      {isDownloading ? (
        <><Loader2 className="w-4 h-4 animate-spin" /> downloading...</>
      ) : downloadComplete ? (
        <><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Downloaded</>
      ) : (
        <><DownloadIcon className="w-4 h-4" /> Download File</>
      )}
    </button>
  );
}

interface LazyPdfPageProps {
  pageNumber: number;
  width: number;
  scale: number;
  aspectRatio: number;
  renderTextLayer: boolean;
  renderAnnotationLayer: boolean;
  isDarkTheme: boolean;
  isPriority: boolean;
  scrollRootRef: React.RefObject<HTMLDivElement | null>;
  onMeasuredAspectRatio?: (ratio: number) => void;
}

const LazyPdfPage = React.memo(function LazyPdfPage({
  pageNumber,
  width,
  scale,
  aspectRatio,
  renderTextLayer,
  renderAnnotationLayer,
  isDarkTheme,
  isPriority,
  scrollRootRef,
  onMeasuredAspectRatio,
}: LazyPdfPageProps) {
  const holderRef = useRef<HTMLDivElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(isPriority);

  useEffect(() => {
    const el = holderRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsNearViewport(entry.isIntersecting);
        }
      },
      {
        root: scrollRootRef.current,
        rootMargin: '1100px 0px',
      }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRootRef]);

  const shouldRender = isNearViewport || isPriority;
  const renderedWidth = Math.round(width * scale);
  const estimatedHeight = Math.round(renderedWidth * aspectRatio);

  return (
    <div
      ref={holderRef}
      data-page-number={pageNumber}
      style={{
        width: `${renderedWidth}px`,
        minHeight: `${estimatedHeight}px`,
      }}
      className={`relative shadow-md rounded-sm overflow-hidden bg-white transition-colors duration-300 ${
        isDarkTheme ? 'invert-[0.92] hue-rotate-180 brightness-95' : ''
      }`}
    >
      {shouldRender ? (
        <Page
          pageNumber={pageNumber}
          width={width}
          scale={scale}
          renderTextLayer={renderTextLayer}
          renderAnnotationLayer={renderAnnotationLayer}
          onLoadSuccess={(page) => {
            if (onMeasuredAspectRatio && page?.originalWidth > 0 && page?.originalHeight > 0) {
              onMeasuredAspectRatio(page.originalHeight / page.originalWidth);
            }
          }}
          loading={
            <div
              style={{ width: `${renderedWidth}px`, height: `${estimatedHeight}px` }}
              className="flex flex-col items-center justify-center bg-[#FAF8F4] text-stone-400 animate-pulse p-8"
            >
              <div className="w-3/4 h-4 bg-stone-200/80 rounded mb-4" />
              <div className="w-5/6 h-3 bg-stone-200/60 rounded mb-2.5" />
              <div className="w-2/3 h-3 bg-stone-200/60 rounded mb-2.5" />
              <div className="w-4/5 h-3 bg-stone-200/60 rounded mb-6" />
              <span className="text-[11px] font-sans font-medium tracking-wide uppercase opacity-70">
                Rendering page {pageNumber}
              </span>
            </div>
          }
        />
      ) : (
        <div
          style={{ width: `${renderedWidth}px`, height: `${estimatedHeight}px` }}
          className="flex items-center justify-center bg-[#FAF8F4] text-stone-400"
        >
          <span className="text-[11px] font-sans font-medium opacity-60">Page {pageNumber}</span>
        </div>
      )}
    </div>
  );
});

interface ReaderProps {
  book: Book;
  onClose: () => void;
  onOpenAi: () => void;
  onOpenStudyStudio?: () => void;
  onAddBookmark: (bookmark: Bookmark) => void;
  bookmarks: Bookmark[];
  user?: any;
  onUpdateProgress?: (bookId: string, progress: number) => void;
}

export function Reader({ book, onClose, onOpenAi, onOpenStudyStudio, onAddBookmark, bookmarks, user, onUpdateProgress }: ReaderProps) {
  const onUpdateProgressRef = useRef(onUpdateProgress);
  onUpdateProgressRef.current = onUpdateProgress;
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('Bookmark saved');
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pdfLoadError, setPdfLoadError] = useState<string | null>(null);
  const [allowSummaryFallback, setAllowSummaryFallback] = useState(false);
  const [offlineCheckReady, setOfflineCheckReady] = useState(false);
  const [pdfPageAspectRatio, setPdfPageAspectRatio] = useState<number>(1.414);
  const isNativeEpub =
    book.format === 'epub' ||
    String(book.fileUrl || '').toLowerCase().split('?')[0].endsWith('.epub');
  const [activeFormat, setActiveFormat] = useState<'epub' | 'pdf'>(
    isNativeEpub ? 'epub' : 'pdf'
  );

  const pdfDocumentOptions = useMemo(
    () => ({
      rangeChunkSize: 65536,
      disableAutoFetch: true,
      disableStream: false,
    }),
    []
  );

  useEffect(() => {
    setPdfLoadError(null);
    setAllowSummaryFallback(false);
    setNumPages(null);
    setPdfPageAspectRatio(1.414);
  }, [book.id, book.fileUrl]);

  useEffect(() => {
    setActiveFormat(
      book.format === 'epub' ||
        String(book.fileUrl || '').toLowerCase().split('?')[0].endsWith('.epub')
        ? 'epub'
        : 'pdf'
    );
  }, [book.id, book.format, book.fileUrl]);

  // Offline Engine & Cached Blob State
  const { isOnline, isBookCached, downloadBook, isDownloading, downloadProgress } = useOffline();
  const [cachedBlobUrl, setCachedBlobUrl] = useState<string | null>(null);
  const [isCachedLocally, setIsCachedLocally] = useState<boolean>(false);

  // Responsive Study Inspector Panel State (Docked on lg+, Sheet on <lg)
  const [activeStudyTab, setActiveStudyTab] = useState<StudyInspectorTab>('sage');
  const [isDesktopPanelOpen, setIsDesktopPanelOpen] = useState<boolean>(true);
  const [isMobilePanelOpen, setIsMobilePanelOpen] = useState<boolean>(false);
  const [aiHoverSelectedText, setAiHoverSelectedText] = useState<string | null>(null);
  const [aiAutoSubmitTrigger, setAiAutoSubmitTrigger] = useState<number>(0);
  const [dictionaryRequest, setDictionaryRequest] = useState<{ word: string; contextSentence?: string; token: number } | null>(null);
  const [translateRequest, setTranslateRequest] = useState<{ text: string; token: number } | null>(null);
  const [noteRequest, setNoteRequest] = useState<{ snippet: string; token: number } | null>(null);
  const [showSelectionSwatches, setShowSelectionSwatches] = useState(false);

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [bookNotes, setBookNotes] = useState<WorkspaceStudyNote[]>(() => {
    try {
      const all = JSON.parse(localStorage.getItem('workspace_notes') || '[]');
      return Array.isArray(all) ? all.filter((n: any) => n?.bookId === book.id) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const all = JSON.parse(localStorage.getItem('workspace_notes') || '[]');
      setBookNotes(Array.isArray(all) ? all.filter((n: any) => n?.bookId === book.id) : []);
    } catch {
      setBookNotes([]);
    }
  }, [book.id]);

  const openStudyInspectorTab = (tab: StudyInspectorTab) => {
    setActiveStudyTab(tab);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsDesktopPanelOpen(true);
    } else {
      setIsMobilePanelOpen(true);
    }
  };

  useEffect(() => {
    let isMounted = true;
    let createdUrl: string | null = null;
    setOfflineCheckReady(false);

    async function loadOfflineDocument() {
      try {
        const cachedUrl = await getCachedBookBlobUrl(book.id);
        if (cachedUrl && isMounted) {
          createdUrl = cachedUrl;
          setCachedBlobUrl(cachedUrl);
          setIsCachedLocally(true);
        } else if (isMounted) {
          setCachedBlobUrl(null);
          setIsCachedLocally(false);
        }
      } catch (err) {
        console.warn('[Reader] Failed to check offline document blob:', err);
      } finally {
        if (isMounted) setOfflineCheckReady(true);
      }
    }

    loadOfflineDocument();

    return () => {
      isMounted = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [book.id]);

  // Highlighting and Sidebar states
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [selectionRange, setSelectionRange] = useState<{ x: number; y: number; text: string } | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'chapters' | 'search' | 'bookmarks' | 'highlights'>('chapters');

  // Hybrid PDF <-> EPUB, Canonical TOC, Search & Server Progress/Bookmarks State
  const [conversionOverview, setConversionOverview] = useState<BookConversionOverview | null>(null);
  const [canonicalChapters, setCanonicalChapters] = useState<CanonicalBookChapter[]>([]);
  const [activeEpubHref, setActiveEpubHref] = useState<string | undefined>(undefined);
  const [activeEpubTitle, setActiveEpubTitle] = useState<string | undefined>(undefined);
  const [epubNavigation, setEpubNavigation] = useState<{ href?: string; anchor?: string; token: number } | null>(null);
  const [serverBookmarks, setServerBookmarks] = useState<Bookmark[]>([]);
  const [bookSearchQuery, setBookSearchQuery] = useState('');
  const [bookSearchHits, setBookSearchHits] = useState<
    Array<{
      blockId: string;
      chapterId: string;
      chapterTitle: string;
      sectionId?: string;
      sectionTitle?: string;
      snippet: string;
      pdfPageNumber: number;
      epubHref: string;
      epubAnchor: string;
    }>
  >([]);
  const [isSearchingBook, setIsSearchingBook] = useState(false);
  const pendingPdfScrollPageRef = useRef<number | null>(null);

  const getReaderAuthHeaders = async (): Promise<Record<string, string>> => {
    try {
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data?.session?.access_token) {
          return { Authorization: `Bearer ${data.session.access_token}` };
        }
      }
    } catch {}
    const persisted = getPersistedDeviceSession();
    if (persisted?.access_token && persisted.access_token !== 'demo_token' && persisted.access_token !== 'local_token') {
      return { Authorization: `Bearer ${persisted.access_token}` };
    }
    return {};
  };

  useEffect(() => {
    let cancelled = false;
    async function loadHybridMetadata() {
      try {
        const headers = await getReaderAuthHeaders();
        const [convRes, tocRes, progRes, bmRes] = await Promise.all([
          fetch(`/api/books/${encodeURIComponent(book.id)}/conversion`).catch(() => null),
          fetch(`/api/books/${encodeURIComponent(book.id)}/toc`).catch(() => null),
          fetch(`/api/books/${encodeURIComponent(book.id)}/progress`, { headers }).catch(() => null),
          fetch(`/api/books/${encodeURIComponent(book.id)}/bookmarks`, { headers }).catch(() => null),
        ]);

        let convData: BookConversionOverview | null = null;
        if (convRes?.ok) {
          convData = await convRes.json().catch(() => null);
          if (!cancelled && convData) setConversionOverview(convData);
        }
        if (tocRes?.ok) {
          const tocData = await tocRes.json().catch(() => null);
          if (!cancelled && Array.isArray(tocData?.chapters)) {
            setCanonicalChapters(tocData.chapters);
          }
        }
        if (bmRes?.ok) {
          const bmData = await bmRes.json().catch(() => null);
          if (!cancelled && Array.isArray(bmData?.bookmarks)) {
            setServerBookmarks(bmData.bookmarks);
          }
        }
        if (progRes?.ok) {
          const progData = await progRes.json().catch(() => null);
          const rec = progData?.progress;
          if (!cancelled && rec) {
            if (typeof rec.currentPage === 'number' && rec.currentPage > 0) {
              setPageNumber(rec.currentPage);
              pendingPdfScrollPageRef.current = rec.currentPage;
            }
            const epubReady = Boolean(convData?.epubPublished || book.epubPublished || isNativeEpub);
            if (rec.activeFormat === 'epub' && epubReady) {
              setActiveFormat('epub');
              if (rec.epubChapterHref) {
                setEpubNavigation({ href: rec.epubChapterHref, token: Date.now() });
              }
            }
          }
        }
      } catch (err) {
        console.warn('[Reader] Hybrid metadata load notice:', err);
      }
    }
    loadHybridMetadata();
    return () => {
      cancelled = true;
    };
  }, [book.id, book.epubPublished, isNativeEpub]);

  const epubAvailable = Boolean(isNativeEpub || conversionOverview?.epubPublished || book.epubPublished);

  const activeCanonicalPosition = useMemo(() => {
    if (canonicalChapters.length === 0) return null;
    if (activeFormat === 'epub' && activeEpubHref) {
      const cleanHref = activeEpubHref.replace(/^OEBPS\//i, '').toLowerCase();
      const ch = canonicalChapters.find((c) => c.epubHref.toLowerCase() === cleanHref);
      if (ch) return { chapter: ch, section: ch.sections?.[0] || null };
    }
    const byPage =
      canonicalChapters.find((c) => pageNumber >= c.pdfPageStart && pageNumber <= c.pdfPageEnd) ||
      canonicalChapters[0];
    if (!byPage) return null;
    const sec =
      byPage.sections?.find((s) => pageNumber >= s.pdfPageStart && pageNumber <= s.pdfPageEnd) ||
      null;
    return { chapter: byPage, section: sec };
  }, [canonicalChapters, activeFormat, activeEpubHref, pageNumber]);

  const jumpToPdfPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(numPages || 9999, targetPage));
    setPageNumber(clamped);
    pendingPdfScrollPageRef.current = clamped;
    setTimeout(() => {
      const el = pdfContainerRef.current?.querySelector(`[data-page-number="${clamped}"]`) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
  };

  const handleSwitchFormat = (target: 'pdf' | 'epub') => {
    if (target === activeFormat) return;
    if (target === 'epub') {
      if (!epubAvailable) {
        const statusLabel = conversionOverview?.processingStatus;
        setToastMessage(
          statusLabel === 'queued' || statusLabel === 'processing'
            ? 'EPUB 3 conversion is still running. Original PDF remains open.'
            : statusLabel === 'needs_review'
            ? 'EPUB 3 edition is awaiting Admin review. Original PDF remains open.'
            : 'EPUB 3 edition not published yet. Original PDF remains available.'
        );
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3500);
        return;
      }
      if (canonicalChapters.length > 0) {
        const matchingCh =
          canonicalChapters.find((c) => pageNumber >= c.pdfPageStart && pageNumber <= c.pdfPageEnd) ||
          canonicalChapters[0];
        const matchingSec = matchingCh?.sections?.find(
          (s) => pageNumber >= s.pdfPageStart && pageNumber <= s.pdfPageEnd
        );
        if (matchingCh) {
          setEpubNavigation({
            href: matchingSec?.epubHref || matchingCh.epubHref,
            anchor: matchingSec?.epubAnchor || matchingCh.epubAnchor,
            token: Date.now(),
          });
        }
      }
      setActiveFormat('epub');
    } else {
      if (canonicalChapters.length > 0 && activeEpubHref) {
        const cleanHref = activeEpubHref.replace(/^OEBPS\//i, '').toLowerCase();
        const matchingCh = canonicalChapters.find((c) => c.epubHref.toLowerCase() === cleanHref);
        if (matchingCh?.pdfPageStart) {
          jumpToPdfPage(matchingCh.pdfPageStart);
        }
      }
      setActiveFormat('pdf');
    }
  };

  const handleNavigateTocTarget = (item: {
    pdfPageStart: number;
    epubHref: string;
    epubAnchor?: string;
  }) => {
    if (activeFormat === 'epub') {
      setEpubNavigation({ href: item.epubHref, anchor: item.epubAnchor, token: Date.now() });
    } else {
      jumpToPdfPage(item.pdfPageStart || 1);
    }
    if (window.innerWidth < 1024) {
      setShowSidebar(false);
    }
  };

  useEffect(() => {
    const q = bookSearchQuery.trim();
    if (q.length < 2) {
      setBookSearchHits([]);
      setIsSearchingBook(false);
      return;
    }
    let cancelled = false;
    setIsSearchingBook(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/books/${encodeURIComponent(book.id)}/search?q=${encodeURIComponent(q)}`
        );
        const data = res.ok ? await res.json().catch(() => ({})) : { hits: [] };
        if (!cancelled) {
          setBookSearchHits(Array.isArray(data?.hits) ? data.hits : []);
        }
      } catch {
        if (!cancelled) setBookSearchHits([]);
      } finally {
        if (!cancelled) setIsSearchingBook(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [book.id, bookSearchQuery]);

  // Shareable Quote Card Overlay State
  const [quoteCardModalOpen, setQuoteCardModalOpen] = useState(false);
  const [activeQuoteForCard, setActiveQuoteForCard] = useState<{ text: string; pageNumber?: number }>({ text: '' });

  const handleOpenDictionary = (wordToDefine: string, _x: number, _y: number, contextSentence?: string) => {
    const cleaned = wordToDefine.trim();
    if (!cleaned) return;
    triggerCapsuleFeedback({ pitch: 620, volume: 0.16, hapticDuration: 12 });
    setSelectionRange(null);
    setDictionaryRequest({
      word: cleaned,
      contextSentence,
      token: Date.now(),
    });
    openStudyInspectorTab('dictionary');
  };

  const handleOpenQuoteCard = (text: string, pageNum?: number) => {
    triggerCapsuleFeedback({ pitch: 580, volume: 0.18, hapticDuration: 14 });
    setActiveQuoteForCard({
      text: text.trim(),
      pageNumber: pageNum || (book.fileUrl ? pageNumber : undefined)
    });
    setSelectionRange(null);
    setQuoteCardModalOpen(true);
  };

  // Reader styling states
  const getInitialFontSize = () => {
    const globalFontSize = localStorage.getItem('fontSize');
    if (globalFontSize === 'Small') return 'sm';
    if (globalFontSize === 'Large') return 'xl';
    return 'lg';
  };
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg' | 'xl'>(getInitialFontSize());

  useEffect(() => {
    if (fontSize === 'sm') localStorage.setItem('fontSize', 'Small');
    else if (fontSize === 'xl') localStorage.setItem('fontSize', 'Large');
    else localStorage.setItem('fontSize', 'Medium');
  }, [fontSize]);

  const getInitialTheme = (): ReaderVisualTheme => {
    try {
      const saved = localStorage.getItem('edu_reader_theme');
      if (saved === 'light' || saved === 'paper' || saved === 'slate' || saved === 'night') return saved;
      if (saved === 'sepia') return 'paper';
      if (saved === 'dark') return 'slate';
      if (saved === 'amoled') return 'night';
      const appTheme = localStorage.getItem('theme');
      if (appTheme === 'dark' || document.documentElement.classList.contains('dark')) return 'slate';
    } catch {}
    return 'paper';
  };
  const [theme, setTheme] = useState<ReaderVisualTheme>(getInitialTheme);

  useEffect(() => {
    try {
      localStorage.setItem('edu_reader_theme', theme);
    } catch {}
  }, [theme]);

  const getInitialViewMode = (): 'slide' | 'scroll' => {
    try {
      const saved = localStorage.getItem('edu_reader_view_mode');
      if (saved === 'slide' || saved === 'scroll') return saved;
      return 'scroll';
    } catch {
      return 'scroll';
    }
  };
  const [viewMode, setViewMode] = useState<'slide' | 'scroll'>(getInitialViewMode());

  useEffect(() => {
    try {
      localStorage.setItem('edu_reader_view_mode', viewMode);
    } catch {
      // Ignore storage errors in sandboxed iframes
    }
  }, [viewMode]);
  const [showSettingsDropdown, setShowSettingsDropdown] = useState(false);
  const [fontFamily, setFontFamily] = useState<'serif' | 'sans'>('serif');
  const [showHighlights, setShowHighlights] = useState(true);
  const [readerMode, setReaderMode] = useState<'read' | 'listen'>('read');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const handleToggleListen = () => {
    if (readerMode === 'read') {
      setReaderMode('listen');
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const textToRead = `${book.title}. Chapter 1: The Foundations. ${book.description || 'Welcome to your reading session.'}`;
        const utterance = new SpeechSynthesisUtterance(textToRead);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
      }
    } else {
      setReaderMode('read');
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
    }
  };

  const handleSaveBookNote = (noteBody: string, snippet?: string) => {
    const noteText = noteBody.trim() || snippet?.trim() || '';
    if (!noteText) return;
    const storedNotes = (() => {
      try {
        return JSON.parse(localStorage.getItem('workspace_notes') || '[]');
      } catch {
        return [];
      }
    })();
    const newNote: WorkspaceStudyNote = {
      id: crypto.randomUUID(),
      bookId: book.id,
      bookTitle: book.title,
      pageNumber,
      snippet: snippet?.trim() || undefined,
      note: noteBody.trim(),
      createdAt: new Date().toISOString(),
    };
    const nextAll = [newNote, ...(Array.isArray(storedNotes) ? storedNotes : [])];
    try {
      localStorage.setItem('workspace_notes', JSON.stringify(nextAll));
    } catch {}
    setBookNotes(nextAll.filter((n: any) => n?.bookId === book.id));
    triggerCapsuleFeedback({ pitch: 720, volume: 0.18, hapticDuration: 14 });
    setToastMessage('Note saved to Study Workspace!');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleDeleteBookNote = (noteId: string) => {
    try {
      const all = JSON.parse(localStorage.getItem('workspace_notes') || '[]');
      const nextAll = Array.isArray(all) ? all.filter((n: any) => n?.id !== noteId) : [];
      localStorage.setItem('workspace_notes', JSON.stringify(nextAll));
      setBookNotes(nextAll.filter((n: any) => n?.bookId === book.id));
    } catch {}
  };

  const stepFontSize = (direction: -1 | 1) => {
    const order: Array<'sm' | 'base' | 'lg' | 'xl'> = ['sm', 'base', 'lg', 'xl'];
    const idx = order.indexOf(fontSize);
    const nextIdx = Math.max(0, Math.min(order.length - 1, idx + direction));
    setFontSize(order[nextIdx]);
    triggerCapsuleFeedback({ pitch: direction > 0 ? 660 : 540, volume: 0.14, hapticDuration: 10 });
  };

  const settingsDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest?.('[data-settings-toggle="true"]')) return;
      if (settingsDropdownRef.current && !settingsDropdownRef.current.contains(target as Node)) {
        setShowSettingsDropdown(false);
      }
    };
    if (showSettingsDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSettingsDropdown]);
  
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pdfContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = pdfContainerRef.current;
    if (!container || viewMode !== 'scroll' || !numPages) return;

    let timeoutId: any;
    const handlePdfScroll = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (!container) return;
        const pageElements = container.querySelectorAll<HTMLElement>('[data-page-number]');
        const containerTop = container.getBoundingClientRect().top;
        let activePage = 1;
        let minDistance = Infinity;

        pageElements.forEach((el) => {
          const rect = el.getBoundingClientRect();
          const distance = Math.abs(rect.top - containerTop - 60);
          if (distance < minDistance) {
            minDistance = distance;
            const pNum = parseInt(el.getAttribute('data-page-number') || '1', 10);
            if (!isNaN(pNum)) activePage = pNum;
          }
        });

        setPageNumber(prev => (prev !== activePage ? activePage : prev));
      }, 60);
    };

    container.addEventListener('scroll', handlePdfScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', handlePdfScroll);
      clearTimeout(timeoutId);
    };
  }, [viewMode, numPages]);

  const [readingProgress, setReadingProgress] = useState<number>(() => {
    const saved = localStorage.getItem(`book_progress_${book.id}`);
    return saved ? parseInt(saved, 10) : 0;
  });

  // Auto-cache book metadata & content in IndexedDB
  useEffect(() => {
    saveBookContentLocal(book.id, {
      title: book.title,
      author: book.author,
      category: book.category,
      keyConcepts: book.aiInsights,
      summary: book.description,
      chapters: [
        {
          chapterNumber: 1,
          title: 'Chapter 1: The Foundations',
          content: `The principles of ${book.category} explored in ${book.title} represent a cornerstone of modern educational frameworks.`
        }
      ]
    });
  }, [book]);

  // Load progress and last read page from IndexedDB
  useEffect(() => {
    let isMounted = true;
    async function loadSavedProgress() {
      try {
        const record = await getReadingProgressLocal(book.id);
        if (record && isMounted) {
          if (typeof record.progress === 'number' && record.progress > 0) {
            setReadingProgress(record.progress);
          }
          if (typeof record.currentPage === 'number' && record.currentPage > 1) {
            setPageNumber(record.currentPage);
          }
        }
      } catch (e) {
        console.warn('[Reader] Failed to load progress from IndexedDB:', e);
      }
    }
    loadSavedProgress();
    return () => {
      isMounted = false;
    };
  }, [book.id]);

  useEffect(() => {
    if (book.fileUrl && numPages) {
      const currentProgress = Math.min(100, Math.round((pageNumber / numPages) * 100));
      setReadingProgress(prev => {
        if (prev === currentProgress) return prev;
        saveReadingProgressLocal(book.id, currentProgress, pageNumber, numPages);
        setTimeout(() => {
          onUpdateProgressRef.current?.(book.id, currentProgress);
        }, 0);
        return currentProgress;
      });
    }
  }, [pageNumber, numPages, book.id, book.fileUrl]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || book.fileUrl) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      if (scrollHeight === clientHeight) return;
      const pct = Math.min(100, Math.round((scrollTop / (scrollHeight - clientHeight)) * 100));
      setReadingProgress(prev => {
        if (pct !== prev) {
          setTimeout(() => {
            saveReadingProgressLocal(book.id, pct, undefined, undefined, pct);
            onUpdateProgressRef.current?.(book.id, pct);
          }, 0);
          return pct;
        }
        return prev;
      });
    };

    container.addEventListener('scroll', handleScroll);
    return () => {
      container.removeEventListener('scroll', handleScroll);
    };
  }, [book.id, book.fileUrl]);

  // Track Daily Reading Goal time and pages
  const prevPageRef = useRef<number>(pageNumber);
  useEffect(() => {
    if (pageNumber !== prevPageRef.current) {
      const pageDelta = Math.abs(pageNumber - prevPageRef.current);
      prevPageRef.current = pageNumber;
      if (pageDelta > 0 && pageDelta <= 5) {
        logReadingProgress({ pages: pageDelta });
      }
    }
  }, [pageNumber]);

  useEffect(() => {
    // Record 1 minute every 60 seconds while reader is open and active
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        logReadingProgress({ minutes: 1 });
      }
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  // Load highlights from IndexedDB and cloud database
  useEffect(() => {
    let active = true;
    
    // Always try to load from IndexedDB and localStorage first for instant offline reading
    async function loadOfflineHighlights() {
      try {
        const idbHighlights = await getHighlightsLocal(book.id);
        if (idbHighlights && idbHighlights.length > 0 && active) {
          setHighlights(idbHighlights);
          return;
        }
      } catch {
        // Fallback below
      }

      const localHighlightsKey = `highlights_${book.id}_${user?.id || 'guest'}`;
      const localHighlights = localStorage.getItem(localHighlightsKey);
      if (localHighlights && active) {
        try {
          setHighlights(JSON.parse(localHighlights));
        } catch (e) {
          console.error('Failed to parse local highlights', e);
        }
      }
    }
    loadOfflineHighlights();

    async function fetchHighlights() {
      if (!supabase || !user) return;
      try {
        const { data, error } = await supabase
          .from('highlights')
          .select('*')
          .eq('book_id', book.id)
          .eq('user_id', user.id);
          
        if (error) {
          return;
        }
        
        if (data && active && data.length > 0) {
          const loadedHighlights: Highlight[] = data.map((item: any) => ({
            id: item.id,
            bookId: item.book_id,
            userId: item.user_id,
            text: item.text,
            pageNumber: item.page_number || undefined,
            color: item.color,
            createdAt: item.created_at
          }));
          setHighlights(loadedHighlights);
          const localHighlightsKey = `highlights_${book.id}_${user?.id || 'guest'}`;
          localStorage.setItem(localHighlightsKey, JSON.stringify(loadedHighlights));
          // Save to IndexedDB
          loadedHighlights.forEach(hl => saveHighlightLocal(hl));
        }
      } catch (err) {
        // Suppress network errors
      }
    }
    fetchHighlights();
    return () => {
      active = false;
    };
  }, [book.id, user]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const headers = {
          ...(await getReaderAuthHeaders()),
          'Content-Type': 'application/json',
        };
        await fetch(`/api/books/${encodeURIComponent(book.id)}/progress`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            progress: readingProgress,
            currentPage: pageNumber,
            totalPages: numPages || conversionOverview?.pageCount || undefined,
            activeFormat,
            epubChapterHref: activeEpubHref,
            canonicalSectionId: activeCanonicalPosition?.section?.id || activeCanonicalPosition?.chapter?.id,
          }),
        });
      } catch {}
    }, 750);
    return () => clearTimeout(timer);
  }, [
    book.id,
    readingProgress,
    pageNumber,
    numPages,
    activeFormat,
    activeEpubHref,
    activeCanonicalPosition?.section?.id,
    activeCanonicalPosition?.chapter?.id,
    conversionOverview?.pageCount,
  ]);

  function onDocumentLoadSuccess({ numPages: loadedTotal }: { numPages: number }) {
    setNumPages(loadedTotal);
    setPageNumber((prev) => {
      const target = pendingPdfScrollPageRef.current || prev;
      if (target >= 1 && target <= loadedTotal) {
        if (pendingPdfScrollPageRef.current) {
          const scrollToPage = pendingPdfScrollPageRef.current;
          pendingPdfScrollPageRef.current = null;
          setTimeout(() => {
            const el = pdfContainerRef.current?.querySelector(`[data-page-number="${scrollToPage}"]`) as HTMLElement | null;
            el?.scrollIntoView({ behavior: 'auto', block: 'start' });
          }, 120);
        }
        return target;
      }
      return 1;
    });
  }

  const goToPrevPage = () => {
    setPageNumber((prev) => Math.max(prev - 1, 1));
  };

  const goToNextPage = () => {
    setPageNumber((prev) => Math.min(prev + 1, numPages || 1));
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === 'ArrowLeft') {
        setPageNumber((prev) => Math.max(prev - 1, 1));
      } else if (e.key === 'ArrowRight') {
        setPageNumber((prev) => Math.min(prev + 1, numPages || 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [numPages]);

  const combinedBookmarks = useMemo(() => {
    const merged = [...serverBookmarks, ...bookmarks.filter((b) => b.bookId === book.id)];
    const seen = new Set<string>();
    return merged.filter((bm) => {
      const k = bm.id || `${bm.chapter}-${bm.pageNumber || ''}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [serverBookmarks, bookmarks, book.id]);

  const handleBookmark = async () => {
    const activeChapterLabel =
      activeCanonicalPosition?.section?.title ||
      activeCanonicalPosition?.chapter?.title ||
      activeEpubTitle ||
      `Page ${pageNumber}`;
    const newBookmark: Bookmark = {
      id: `bm-${Date.now()}`,
      bookId: book.id,
      bookTitle: book.title,
      title: activeChapterLabel,
      chapter: activeChapterLabel,
      textSnippet: `${book.title} · ${activeChapterLabel} (${activeFormat.toUpperCase()} p.${pageNumber})`,
      canonicalSectionId: activeCanonicalPosition?.section?.id || activeCanonicalPosition?.chapter?.id,
      epubHref: activeEpubHref || activeCanonicalPosition?.section?.epubHref || activeCanonicalPosition?.chapter?.epubHref,
      epubAnchor: activeCanonicalPosition?.section?.epubAnchor || activeCanonicalPosition?.chapter?.epubAnchor,
      format: activeFormat,
      pageNumber,
      timestamp: Date.now(),
    };
    onAddBookmark(newBookmark);
    saveBookmarkLocal(newBookmark);

    if (navigator.onLine) {
      try {
        const headers = {
          ...(await getReaderAuthHeaders()),
          'Content-Type': 'application/json',
        };
        const res = await fetch(`/api/books/${encodeURIComponent(book.id)}/bookmarks`, {
          method: 'POST',
          headers,
          body: JSON.stringify(newBookmark),
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (Array.isArray(data?.bookmarks)) {
            setServerBookmarks(data.bookmarks);
          }
        }
      } catch {}
    } else {
      queueOfflineAction('bookmark', {
        id: newBookmark.id,
        book_id: book.id,
        user_id: user?.id || 'guest',
        chapter: newBookmark.chapter,
        text_snippet: newBookmark.textSnippet,
        created_at: new Date().toISOString()
      });
    }

    setToastMessage(!navigator.onLine ? 'Bookmark saved locally (IndexedDB Offline)' : `Bookmarked: ${activeChapterLabel}`);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleDeleteServerBookmark = async (bookmarkId: string) => {
    setServerBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
    try {
      const headers = await getReaderAuthHeaders();
      await fetch(`/api/books/${encodeURIComponent(book.id)}/bookmarks/${encodeURIComponent(bookmarkId)}`, {
        method: 'DELETE',
        headers,
      });
    } catch {}
  };

  const isBookmarked = combinedBookmarks.some(
    (b) =>
      b.pageNumber === pageNumber ||
      (activeCanonicalPosition?.chapter?.title && b.chapter === activeCanonicalPosition.chapter.title)
  );

  // Save new highlight to IndexedDB, DB & Local State
  const addHighlight = async (selectedText: string, color: string) => {
    const tempId = crypto.randomUUID();
    const newHighlightObj: Highlight = {
      id: tempId,
      bookId: book.id,
      userId: user?.id || 'guest',
      text: selectedText,
      pageNumber: book.fileUrl ? pageNumber : undefined,
      color: color,
      createdAt: new Date().toISOString()
    };

    // Optimistically add to local state
    const updatedHighlights = [...highlights, newHighlightObj];
    setHighlights(updatedHighlights);
    
    // Save to IndexedDB and localStorage
    saveHighlightLocal(newHighlightObj);
    const localHighlightsKey = `highlights_${book.id}_${user?.id || 'guest'}`;
    localStorage.setItem(localHighlightsKey, JSON.stringify(updatedHighlights));

    if (!navigator.onLine) {
      queueOfflineAction('highlight', {
        id: tempId,
        book_id: book.id,
        user_id: user?.id || 'guest',
        text: selectedText,
        page_number: book.fileUrl ? pageNumber : null,
        color: color,
        created_at: newHighlightObj.createdAt
      });
    }

    setToastMessage(!navigator.onLine ? 'Highlighted & saved to local cache' : 'Passage highlighted!');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3500);

    // Save to database
    if (supabase && user && navigator.onLine) {
      try {
        const { error } = await supabase.from('highlights').insert([{
          id: tempId,
          book_id: book.id,
          user_id: user.id,
          text: selectedText,
          page_number: book.fileUrl ? pageNumber : null,
          color: color,
          created_at: newHighlightObj.createdAt
        }]);
        if (error) {
          console.error('Database highlight save error:', error.message);
        }
      } catch (err) {
        console.error('Supabase exception while saving highlight:', err);
      }
    }
  };

  // Delete highlight from DB & Local State
  const deleteHighlight = async (id: string) => {
    const updatedHighlights = highlights.filter(h => h.id !== id);
    setHighlights(updatedHighlights);
    
    deleteHighlightLocal(id, book.id);
    const localHighlightsKey = `highlights_${book.id}_${user?.id || 'guest'}`;
    localStorage.setItem(localHighlightsKey, JSON.stringify(updatedHighlights));
    
    if (supabase && user) {
      try {
        const { error } = await supabase
          .from('highlights')
          .delete()
          .eq('id', id);
        if (error) {
          console.error('Database highlight delete error:', error.message);
        }
      } catch (err) {
        console.error('Supabase exception while deleting highlight:', err);
      }
    }
  };

  // Long-press and word selection detection
  const touchStartPosRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);

  const getWordAtPoint = (x: number, y: number): string | null => {
    try {
      let range: Range | null = null;
      if (document.caretRangeFromPoint) {
        range = document.caretRangeFromPoint(x, y);
      } else if ((document as any).caretPositionFromPoint) {
        const pos = (document as any).caretPositionFromPoint(x, y);
        if (pos && pos.offsetNode) {
          range = document.createRange();
          range.setStart(pos.offsetNode, pos.offset);
          range.setEnd(pos.offsetNode, pos.offset);
        }
      }

      if (range && range.startContainer && range.startContainer.nodeType === Node.TEXT_NODE) {
        const text = range.startContainer.textContent || '';
        const offset = range.startOffset;
        let start = offset;
        while (start > 0 && /[\w\-]/.test(text.charAt(start - 1))) {
          start--;
        }
        let end = offset;
        while (end < text.length && /[\w\-]/.test(text.charAt(end))) {
          end++;
        }
        const word = text.slice(start, end).trim();
        if (word.length >= 2) {
          return word;
        }
      }
    } catch (e) {
      // Ignored
    }
    return null;
  };

  // Handle selection capture
  const handleMouseUp = (e: React.MouseEvent | React.TouchEvent) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    const selection = window.getSelection();
    if (!selection) return;

    const text = selection.toString().trim();
    if (text.length > 0) {
      try {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        
        setSelectionRange({
          x: rect.left + rect.width / 2,
          y: rect.top - 54, // Position above selection
          text: text
        });
      } catch (err) {
        const clientX = 'clientX' in e ? e.clientX : (e.changedTouches?.[0]?.clientX || window.innerWidth / 2);
        const clientY = 'clientY' in e ? e.clientY : (e.changedTouches?.[0]?.clientY || 100);
        setSelectionRange({
          x: clientX,
          y: clientY - 54,
          text: text
        });
      }
    } else {
      setSelectionRange(null);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };

    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      const sel = window.getSelection();
      const selText = sel ? sel.toString().trim() : '';
      const word = selText || getWordAtPoint(touch.clientX, touch.clientY);
      if (word && word.length >= 2 && !word.includes('\n')) {
        handleOpenDictionary(word, touch.clientX, touch.clientY);
      }
    }, 450);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current) return;
    const touch = e.touches[0];
    const dist = Math.hypot(touch.clientX - touchStartPosRef.current.x, touch.clientY - touchStartPosRef.current.y);
    if (dist > 12) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    handleMouseUp(e);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    touchStartPosRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };

    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      const sel = window.getSelection();
      const selText = sel ? sel.toString().trim() : '';
      const word = selText || getWordAtPoint(e.clientX, e.clientY);
      if (word && word.length >= 2 && !word.includes('\n')) {
        handleOpenDictionary(word, e.clientX, e.clientY);
      }
    }, 500);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!touchStartPosRef.current) return;
    const dist = Math.hypot(e.clientX - touchStartPosRef.current.x, e.clientY - touchStartPosRef.current.y);
    if (dist > 12) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    const sel = window.getSelection();
    const selText = sel ? sel.toString().trim() : '';
    const word = selText || getWordAtPoint(e.clientX, e.clientY);
    if (word && word.length >= 2 && !word.includes('\n')) {
      handleOpenDictionary(word, e.clientX, e.clientY);
    }
  };

  // Custom text renderer to inject inline highlights (case-insensitive highlight matching)
  const renderTextWithHighlights = (rawText: string) => {
    if (!highlights || highlights.length === 0) return <>{rawText}</>;

    // Filter highlights occurring in this specific string block
    const matches = highlights.filter(h => rawText.toLowerCase().includes(h.text.toLowerCase()));
    if (matches.length === 0) return <>{rawText}</>;

    // Sort descending by text length
    const sortedMatches = [...matches].sort((a, b) => b.text.length - a.text.length);

    interface Token {
      text: string;
      highlight?: Highlight;
    }

    let tokens: Token[] = [{ text: rawText }];

    for (const h of sortedMatches) {
      const nextTokens: Token[] = [];
      for (const token of tokens) {
        if (token.highlight) {
          nextTokens.push(token);
          continue;
        }

        const escaped = h.text.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        const regex = new RegExp(`(${escaped})`, 'gi');
        const splits = token.text.split(regex);

        if (splits.length > 1) {
          for (const part of splits) {
            if (part === '') continue;
            if (part.toLowerCase() === h.text.toLowerCase()) {
              nextTokens.push({ text: part, highlight: h });
            } else {
              nextTokens.push({ text: part });
            }
          }
        } else {
          nextTokens.push(token);
        }
      }
      tokens = nextTokens;
    }

    return (
      <>
        {tokens.map((token, idx) => {
          if (token.highlight) {
            const colors: Record<string, string> = {
              yellow: 'bg-yellow-200/95 text-stone-900 border-b-2 border-yellow-300',
              green: 'bg-emerald-100 text-stone-900 border-b-2 border-emerald-300',
              blue: 'bg-sky-100 text-stone-900 border-b-2 border-sky-300',
              pink: 'bg-pink-100 text-stone-900 border-b-2 border-pink-300'
            };
            const colClass = colors[token.highlight.color] || 'bg-yellow-200/95';
            return (
              <span
                key={idx}
                title="Highlighted text. Click to delete."
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm('Do you want to delete this highlight?')) {
                    deleteHighlight(token.highlight!.id);
                  }
                }}
                className={`px-0.5 rounded-sm cursor-pointer transition-all duration-200 hover:brightness-95 ${colClass}`}
              >
                {token.text}
              </span>
            );
          }
          return <span key={idx}>{token.text}</span>;
        })}
      </>
    );
  };

  const fontSizeClasses = {
    sm: 'text-sm leading-relaxed',
    base: 'text-base leading-relaxed',
    lg: 'text-lg md:text-xl leading-relaxed',
    xl: 'text-xl md:text-2xl leading-relaxed font-medium font-serif'
  };

  const isDarkTheme = theme === 'slate' || theme === 'night';

  const themeClasses: Record<ReaderVisualTheme, string> = {
    light: 'bg-[#FCFBF8] text-[#182026]',
    paper: 'bg-[#FAF6EC] text-[#1B1A17]',
    slate: 'bg-[#1B2229] text-[#E6ECF1]',
    night: 'bg-[#0B0E11] text-[#EDF2F4]',
  };

  const topBarBgClass =
    theme === 'night'
      ? 'bg-[#080A0D] border-[#1E262F] text-[#EDF2F4]'
      : theme === 'slate'
      ? 'bg-[#161C22] border-[#2A3540] text-[#E6ECF1]'
      : theme === 'light'
      ? 'bg-[#F5F3EE] border-[#E5E0D5] text-[#182026]'
      : 'bg-[#F3EFE4] border-[#E3DCCD] text-[#1B1A17]';

  const segmentedShellClass =
    isDarkTheme
      ? 'bg-white/[0.06] border-white/10'
      : 'bg-black/[0.04] border-black/10';

  const segmentedActiveClass =
    isDarkTheme
      ? 'bg-[#26313A] text-[#EDF2F4] shadow-xs border border-white/10'
      : 'bg-white text-[#182026] shadow-xs border border-black/10';

  const mutedInkClass = isDarkTheme ? 'text-[#8D9AA6]' : 'text-[#6E685C]';
  const hairlineClass = isDarkTheme ? 'border-white/10' : 'border-black/10';

  const pdfPageRenderWidth = useMemo(() => {
    const reservedRight = viewportWidth >= 1024 && isDesktopPanelOpen ? 420 : 0;
    const reservedLeft = viewportWidth >= 1024 && showSidebar ? 320 : 0;
    const avail = Math.max(280, viewportWidth - reservedRight - reservedLeft - 48);
    return Math.min(avail, 760);
  }, [viewportWidth, isDesktopPanelOpen, showSidebar]);

  const totalBookNotesCount = bookNotes.length + highlights.length;
  const activeChapterOrUnit =
    activeCanonicalPosition?.chapter?.title || activeEpubTitle || book.curriculum?.join(' · ') || 'Core Textbook';

  return (
    <div className={`fixed inset-0 z-50 flex flex-col ${fontFamily === 'serif' ? 'font-serif' : 'font-sans'} ${themeClasses[theme]} transition-colors duration-250`}>
      {/* Responsive Reader Header */}
      <header className={`relative border-b shrink-0 font-sans z-30 transition-colors duration-250 ${topBarBgClass}`}>
        <div className="px-3 sm:px-5 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          {/* Row 1 / Left Zone: Back + Book Context + Format & TOC */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                title="Back to Library"
                aria-label="Back to Library"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className={`flex items-center gap-1 p-1 rounded-xl border min-w-0 ${segmentedShellClass}`}>
                <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold truncate max-w-[180px] sm:max-w-[260px] ${segmentedActiveClass}`}>
                  {book.title}
                </span>
                {book.fileUrl && (
                  <div className="hidden sm:flex items-center gap-0.5 pl-0.5">
                    <button
                      type="button"
                      onClick={() => handleSwitchFormat('pdf')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        activeFormat === 'pdf' ? segmentedActiveClass : `${mutedInkClass} hover:opacity-100`
                      }`}
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchFormat('epub')}
                      title={epubAvailable ? 'Switch to reflowable EPUB 3 edition' : 'EPUB 3 conversion not yet published'}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        activeFormat === 'epub'
                          ? segmentedActiveClass
                          : epubAvailable
                          ? `${mutedInkClass} hover:opacity-100`
                          : 'opacity-40'
                      }`}
                    >
                      EPUB 3
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Compact Right Icons on Small Screens (Contents, Offline, Bookmark, Settings) */}
            <div className="flex lg:hidden items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSidebarTab((prev) => (showSidebar ? prev : 'chapters'));
                  setShowSidebar((prev) => !prev);
                }}
                className={`p-2 rounded-lg text-xs font-medium cursor-pointer ${
                  showSidebar ? 'bg-brand-600 text-white' : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
                title="Contents & Search"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleBookmark}
                className={`p-2 rounded-lg cursor-pointer ${isBookmarked ? 'text-brand-600 dark:text-brand-400' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}
                title="Bookmark Current Location"
              >
                {isBookmarked ? <BookmarkIcon className="w-4 h-4 fill-current" /> : <BookmarkPlus className="w-4 h-4" />}
              </button>
              <button
                type="button"
                data-settings-toggle="true"
                onClick={() => setShowSettingsDropdown((prev) => !prev)}
                className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                title="Reader Options"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Row 2 (Tablet Study Tools) / Right Zone (Desktop Utility Controls) */}
          <div className="hidden sm:flex items-center justify-between lg:justify-end gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">

            {/* Tablet Study Tools Bar (sm to <lg): Sage AI | Dictionary | Translate | Notes */}
            <div className={`hidden sm:flex lg:hidden items-center gap-0.5 p-1 rounded-xl border shrink-0 ${segmentedShellClass}`}>
              {(
                [
                  { id: 'sage', label: 'Sage AI', icon: MessageSquareText },
                  { id: 'dictionary', label: 'Dictionary', icon: BookOpen },
                  { id: 'translate', label: 'Translate', icon: Languages },
                  { id: 'notes', label: `Notes (${totalBookNotesCount})`, icon: BookmarkIcon },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const isActive = isMobilePanelOpen && activeStudyTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      triggerCapsuleFeedback({ pitch: 620, volume: 0.14, hapticDuration: 10 });
                      openStudyInspectorTab(item.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      isActive ? segmentedActiveClass : `${mutedInkClass} hover:opacity-100`
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Utility Controls (Contents, Offline, Bookmark, View Options, Panel Toggle) */}
            <div className="hidden lg:flex items-center gap-1 shrink-0 pl-1 border-l border-current/10">
              <button
                type="button"
                onClick={() => {
                  setSidebarTab((prev) => (showSidebar ? prev : 'chapters'));
                  setShowSidebar((prev) => !prev);
                }}
                className={`px-2 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  showSidebar ? 'bg-brand-600 text-white' : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
                title="Table of Contents & Search"
              >
                <List className="w-4 h-4" />
                <span>Contents</span>
              </button>

              {!isOnline ? (
                <div className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-amber-600 dark:text-amber-400">
                  <WifiOff className="w-3.5 h-3.5" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    if (isCachedLocally) {
                      setToastMessage('This book is already saved for offline reading.');
                      setShowToast(true);
                      setTimeout(() => setShowToast(false), 3000);
                      return;
                    }
                    try {
                      setToastMessage('Saving book for offline reading...');
                      setShowToast(true);
                      await downloadBook(book);
                      const cachedUrl = await getCachedBookBlobUrl(book.id);
                      if (cachedUrl) {
                        setCachedBlobUrl(cachedUrl);
                        setIsCachedLocally(true);
                      }
                      setToastMessage('Book successfully cached for offline reading!');
                      setTimeout(() => setShowToast(false), 3500);
                    } catch (e: any) {
                      setToastMessage('Failed to cache book: ' + (e.message || 'Error'));
                      setTimeout(() => setShowToast(false), 3500);
                    }
                  }}
                  disabled={isDownloading(book.id)}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isCachedLocally ? 'text-emerald-600 dark:text-emerald-400' : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                  title={isCachedLocally ? 'Downloaded for offline reading' : 'Save for offline reading'}
                >
                  {isDownloading(book.id) ? (
                    <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                  ) : isCachedLocally ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <HardDriveDownload className="w-4 h-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleBookmark}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isBookmarked ? 'text-brand-600 dark:text-brand-400' : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
                title="Bookmark Current Location"
              >
                {isBookmarked ? <BookmarkIcon className="w-4 h-4 fill-current" /> : <BookmarkPlus className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setIsDesktopPanelOpen((prev) => !prev)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title={isDesktopPanelOpen ? 'Hide Study Inspector' : 'Show Study Inspector'}
              >
                {isDesktopPanelOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
              </button>

              <button
                type="button"
                data-settings-toggle="true"
                onClick={() => setShowSettingsDropdown((prev) => !prev)}
                className="p-1.5 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                title="Reader Typography & View Mode"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Shared Reading Options Dropdown (next to Bookmark across Mobile, Tablet, and Desktop) */}
        {showSettingsDropdown && (
          <div
            ref={settingsDropdownRef}
            className={`absolute right-3 sm:right-5 top-full mt-2 w-72 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl shadow-2xl border p-4 flex flex-col gap-4 z-50 ${
              theme === 'night'
                ? 'bg-[#0F1318] border-[#1E262F] text-[#EDF2F4]'
                : theme === 'slate'
                ? 'bg-[#181F26] border-[#2A3540] text-[#E6ECF1]'
                : 'bg-white border-[#E5E0D5] text-[#182026]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider opacity-60">Reading Options</span>
              <button type="button" onClick={() => setShowSettingsDropdown(false)} className="p-1 opacity-60 hover:opacity-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-xs font-medium opacity-60 mb-1.5">Theme</div>
              <div className={`grid grid-cols-4 gap-1 p-1 rounded-xl border ${segmentedShellClass}`}>
                {(
                  [
                    { id: 'light', label: 'Light', icon: 'sun' },
                    { id: 'paper', label: 'Paper', icon: 'paper-dot' },
                    { id: 'slate', label: 'Slate', icon: 'moon' },
                    { id: 'night', label: 'Night', icon: 'night-dot' },
                  ] as const
                ).map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTheme(t.id);
                        triggerCapsuleFeedback({ pitch: 600, volume: 0.14, hapticDuration: 10 });
                      }}
                      className={`py-1.5 px-1 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 whitespace-nowrap transition-all cursor-pointer ${
                        active ? segmentedActiveClass : `${mutedInkClass} hover:opacity-100`
                      }`}
                    >
                      {t.icon === 'sun' && <Sun className="w-3 h-3 shrink-0" />}
                      {t.icon === 'paper-dot' && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[#D7CEBC] border border-black/15 inline-block shrink-0" />
                      )}
                      {t.icon === 'moon' && <Moon className="w-3 h-3 shrink-0" />}
                      {t.icon === 'night-dot' && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[#090C10] border border-white/25 inline-block shrink-0" />
                      )}
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {book.fileUrl && (
              <div>
                <div className="text-xs font-medium opacity-60 mb-1.5">Document Format</div>
                <div className={`flex items-center p-1 rounded-xl border ${segmentedShellClass}`}>
                  <button
                    type="button"
                    onClick={() => handleSwitchFormat('epub')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${activeFormat === 'epub' ? segmentedActiveClass : 'opacity-70'}`}
                  >
                    EPUB 3
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchFormat('pdf')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${activeFormat === 'pdf' ? segmentedActiveClass : 'opacity-70'}`}
                  >
                    PDF
                  </button>
                </div>
              </div>
            )}

            <div>
              <div className="text-xs font-medium opacity-60 mb-1.5">Page Layout</div>
              <div className={`flex items-center p-1 rounded-xl border ${segmentedShellClass}`}>
                <button
                  type="button"
                  onClick={() => setViewMode('slide')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${viewMode === 'slide' ? segmentedActiveClass : 'opacity-70'}`}
                >
                  Slide
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('scroll')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${viewMode === 'scroll' ? segmentedActiveClass : 'opacity-70'}`}
                >
                  Scroll
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium opacity-60 mb-1.5">Text Size</div>
              <div className={`flex items-center gap-1 p-1 rounded-xl border ${segmentedShellClass}`}>
                <button
                  type="button"
                  onClick={() => stepFontSize(-1)}
                  disabled={fontSize === 'sm'}
                  className="flex-1 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-40"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize('base')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${fontSize === 'base' ? segmentedActiveClass : 'opacity-70'}`}
                >
                  A
                </button>
                <button
                  type="button"
                  onClick={() => stepFontSize(1)}
                  disabled={fontSize === 'xl'}
                  className="flex-1 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-40"
                >
                  A+
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium opacity-60 mb-1.5">Font Style</div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setFontFamily('serif')} className={`flex-1 py-1.5 text-xs font-serif rounded-lg border cursor-pointer ${fontFamily === 'serif' ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400 font-semibold' : hairlineClass}`}>Serif</button>
                <button type="button" onClick={() => setFontFamily('sans')} className={`flex-1 py-1.5 text-xs font-sans rounded-lg border cursor-pointer ${fontFamily === 'sans' ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400 font-semibold' : hairlineClass}`}>Sans-Serif</button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHighlights(!showHighlights)}
              className="flex items-center justify-between w-full py-1 cursor-pointer"
            >
              <span className="text-xs font-medium">Show Highlights</span>
              <div className={`w-9 h-5 rounded-full transition-colors flex items-center px-0.5 ${showHighlights ? 'bg-brand-500' : 'bg-stone-300 dark:bg-stone-700'}`}>
                <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${showHighlights ? 'translate-x-4' : 'translate-x-0'}`} />
              </div>
            </button>

            <button
              type="button"
              onClick={handleToggleListen}
              className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${hairlineClass} hover:bg-black/5 dark:hover:bg-white/10`}
            >
              <Headphones className="w-3.5 h-3.5" />
              {readerMode === 'listen' && isSpeaking ? 'Stop Read Aloud' : 'Read Aloud (Audio)'}
            </button>

            {onOpenStudyStudio && (
              <button
                type="button"
                onClick={() => {
                  setShowSettingsDropdown(false);
                  onOpenStudyStudio();
                }}
                className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-brand-600 dark:text-brand-400 hover:bg-brand-500/10 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Open Study Studio</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </header>

      {/* Main Split Workspace: Left TOC Drawer + Center Reading Canvas + Right Study Inspector (lg+) */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Left-Hand Unified Canonical TOC, Search & Bookmarks Drawer */}
        {showSidebar && (
          <aside
            className={`fixed lg:static left-0 top-14 lg:top-0 bottom-0 w-72 sm:w-80 max-w-[88vw] z-40 border-r flex flex-col font-sans shadow-xl lg:shadow-none shrink-0 ${
              theme === 'night'
                ? 'bg-[#0F1318] border-[#1E262F] text-[#EDF2F4]'
                : theme === 'slate'
                ? 'bg-[#181F26] border-[#2A3540] text-[#E6ECF1]'
                : theme === 'light'
                ? 'bg-[#F5F3EE] border-[#E5E0D5] text-[#182026]'
                : 'bg-[#F3EFE4] border-[#E3DCCD] text-[#1B1A17]'
            }`}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-current/10">
              <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-0.5 rounded-lg flex-1 mr-2">
                {(
                  [
                    { id: 'chapters', label: 'Contents' },
                    { id: 'search', label: 'Search' },
                    { id: 'bookmarks', label: 'Saved' },
                    { id: 'highlights', label: 'Notes' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSidebarTab(tab.id)}
                    className={`flex-1 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      sidebarTab === tab.id
                        ? 'bg-white dark:bg-stone-800 text-brand-600 dark:text-brand-300 shadow-xs'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowSidebar(false)}
                className="p-1.5 rounded-lg opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Close Contents Drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-20 space-y-3">
              {sidebarTab === 'chapters' && (
                canonicalChapters.length === 0 ? (
                  <div className="text-xs opacity-70 py-8 text-center space-y-2">
                    <BookOpen className="w-7 h-7 mx-auto opacity-50" />
                    <p>No structured Table of Contents generated for this book yet.</p>
                    <p className="text-[11px] opacity-75">
                      Status: {conversionOverview?.processingStatus || 'pending'}. Original PDF remains readable.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {canonicalChapters.map((ch) => {
                      const isActiveCh = activeCanonicalPosition?.chapter?.id === ch.id;
                      return (
                        <div key={ch.id} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => handleNavigateTocTarget(ch)}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                              isActiveCh
                                ? 'bg-brand-600 text-white font-semibold'
                                : 'hover:bg-black/5 dark:hover:bg-white/5 font-semibold'
                            }`}
                          >
                            <span className="leading-snug">{ch.title}</span>
                            <span className="text-[10px] font-mono tabular-nums opacity-75 shrink-0 mt-0.5">
                              p.{ch.pdfPageStart}
                            </span>
                          </button>
                          {ch.sections && ch.sections.length > 0 && (
                            <div className="pl-3 space-y-0.5 border-l border-current/10 ml-3">
                              {ch.sections.map((sec) => {
                                const isActiveSec = activeCanonicalPosition?.section?.id === sec.id;
                                return (
                                  <button
                                    key={sec.id}
                                    type="button"
                                    onClick={() => handleNavigateTocTarget(sec)}
                                    style={{ paddingLeft: `${sec.hierarchyLevel >= 3 ? 1 : 0.5}rem` }}
                                    className={`w-full text-left pr-2 py-1.5 rounded-lg text-[11px] transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                                      isActiveSec
                                        ? 'bg-brand-500/20 text-brand-700 dark:text-brand-300 font-semibold'
                                        : 'opacity-80 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                                    }`}
                                  >
                                    <span className="leading-snug">{sec.title}</span>
                                    <span className="text-[10px] font-mono tabular-nums opacity-65 shrink-0">
                                      {sec.pdfPageStart}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {sidebarTab === 'search' && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                    <input
                      type="text"
                      value={bookSearchQuery}
                      onChange={(e) => setBookSearchQuery(e.target.value)}
                      placeholder="Search chapters, formulas, definitions..."
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-black/5 dark:bg-white/10 border border-current/15 outline-none focus:border-brand-500"
                    />
                  </div>
                  {isSearchingBook ? (
                    <div className="flex items-center justify-center py-8 gap-2 text-xs opacity-70">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Searching textbook...
                    </div>
                  ) : bookSearchQuery.trim().length < 2 ? (
                    <p className="text-xs opacity-65 text-center py-6">
                      Type at least 2 characters to search across chapters and sections.
                    </p>
                  ) : bookSearchHits.length === 0 ? (
                    <p className="text-xs opacity-65 text-center py-6">
                      No matching passages found in canonical structure.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {bookSearchHits.map((hit) => (
                        <button
                          key={hit.blockId}
                          type="button"
                          onClick={() =>
                            handleNavigateTocTarget({
                              pdfPageStart: hit.pdfPageNumber,
                              epubHref: hit.epubHref,
                              epubAnchor: hit.epubAnchor,
                            })
                          }
                          className="w-full text-left p-2.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-brand-500/10 border border-current/10 transition-colors space-y-1 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold opacity-75">
                            <span className="truncate">{hit.sectionTitle || hit.chapterTitle}</span>
                            <span className="font-mono tabular-nums shrink-0">p.{hit.pdfPageNumber}</span>
                          </div>
                          <p className="text-xs leading-relaxed line-clamp-3">{hit.snippet}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {sidebarTab === 'bookmarks' && (
                combinedBookmarks.length === 0 ? (
                  <p className="text-xs opacity-65 text-center py-8">
                    No bookmarks yet. Tap the bookmark icon in the header to save your place.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {combinedBookmarks.map((bm) => (
                      <div
                        key={bm.id}
                        className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-current/10 flex items-start justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (bm.epubHref && activeFormat === 'epub') {
                              setEpubNavigation({ href: bm.epubHref, anchor: bm.epubAnchor, token: Date.now() });
                            } else if (bm.pageNumber) {
                              if (activeFormat === 'epub' && bm.epubHref) {
                                setEpubNavigation({ href: bm.epubHref, anchor: bm.epubAnchor, token: Date.now() });
                              } else {
                                setActiveFormat('pdf');
                                jumpToPdfPage(bm.pageNumber);
                              }
                            }
                          }}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="text-xs font-semibold truncate">{bm.title || bm.chapter}</div>
                          <div className="text-[10px] opacity-65 mt-0.5 font-mono">
                            {(bm.format || 'pdf').toUpperCase()} {bm.pageNumber ? `· p.${bm.pageNumber}` : ''}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteServerBookmark(bm.id)}
                          className="p-1 opacity-60 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                          title="Remove bookmark"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )
              )}

              {sidebarTab === 'highlights' && (
                highlights.length === 0 ? (
                  <p className="text-xs opacity-65 text-center py-8">
                    Select any text passage while reading to highlight or create study notes.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {highlights.map((hl) => (
                      <div
                        key={hl.id}
                        className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-current/10 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[10px] opacity-65">
                          <span>{hl.pageNumber ? `Page ${hl.pageNumber}` : 'Highlight'}</span>
                          <button
                            type="button"
                            onClick={() => deleteHighlight(hl.id)}
                            className="hover:text-rose-500 cursor-pointer"
                            title="Delete highlight"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <p className="text-xs leading-relaxed">"{hl.text}"</p>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          </aside>
        )}

        {/* Center Reading Canvas */}
        <main
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onDoubleClick={handleDoubleClick}
          className={`flex-1 min-w-0 flex flex-col overflow-hidden relative transition-colors duration-250 ${themeClasses[theme]}`}
        >
          {book && activeFormat === 'epub' ? (
            <EpubReader
              book={book}
              sourceUrl={
                (isNativeEpub && cachedBlobUrl) ||
                (book.fileUrl && book.fileUrl.startsWith('http') && isNativeEpub
                  ? book.fileUrl
                  : `/api/books/${encodeURIComponent(book.id)}/epub`)
              }
              theme={theme}
              fontSize={fontSize}
              fontFamily={fontFamily}
              isCachedLocally={isCachedLocally}
              renderTextWithHighlights={renderTextWithHighlights}
              canonicalChapters={canonicalChapters}
              externalChapterHref={epubNavigation?.href}
              externalAnchor={epubNavigation?.anchor}
              navigationToken={epubNavigation?.token}
              onFallbackToPdf={() => setActiveFormat('pdf')}
              onChapterProgress={(idx, total, chapterTitle, chapterHref) => {
                setActiveEpubHref(chapterHref);
                setActiveEpubTitle(chapterTitle);
                setNumPages(total);
                const matchingChapter = canonicalChapters.find(
                  (c) => c.epubHref.toLowerCase() === chapterHref.replace(/^OEBPS\//i, '').toLowerCase()
                );
                if (matchingChapter?.pdfPageStart) {
                  setPageNumber(matchingChapter.pdfPageStart);
                } else {
                  setPageNumber(idx + 1);
                }
                if (total > 0) {
                  const pct = Math.min(100, Math.round(((idx + 1) / total) * 100));
                  setReadingProgress(pct);
                  onUpdateProgressRef.current?.(book.id, pct);
                }
              }}
            />
          ) : book ? (
            <div
              ref={pdfContainerRef}
              className="flex-1 h-full overflow-y-auto flex justify-center pb-20 lg:pb-12 pt-4 px-3 sm:px-6 transition-colors duration-250"
            >
              {!offlineCheckReady ? (
                <div className="flex flex-col items-center justify-center w-full max-w-[680px] py-6">
                  <div className="w-full aspect-[1/1.414] rounded-xl bg-white/80 dark:bg-[#171E24] border border-black/5 dark:border-white/10 shadow-md p-8 sm:p-12 flex flex-col justify-between animate-pulse">
                    <div className="space-y-4">
                      <div className="w-1/3 h-3 rounded bg-brand-500/20" />
                      <div className="w-3/4 h-7 rounded bg-stone-200 dark:bg-slate-700" />
                      <div className="w-full h-3.5 rounded bg-stone-200/80 dark:bg-slate-800 mt-6" />
                      <div className="w-11/12 h-3.5 rounded bg-stone-200/80 dark:bg-slate-800" />
                      <div className="w-4/5 h-3.5 rounded bg-stone-200/80 dark:bg-slate-800" />
                    </div>
                    <div className={`flex items-center gap-2.5 text-xs font-sans ${mutedInkClass}`}>
                      <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                      Opening textbook...
                    </div>
                  </div>
                </div>
              ) : (
              <Document
                file={
                  cachedBlobUrl ||
                  ((book.fileUrl && book.fileUrl.startsWith('http'))
                    ? book.fileUrl
                    : `/api/download?key=${encodeURIComponent(book.fileUrl || book.id)}${allowSummaryFallback ? '&fallback=summary' : ''}`)
                }
                options={pdfDocumentOptions}
                onLoadSuccess={(doc) => {
                  setPdfLoadError(null);
                  onDocumentLoadSuccess(doc);
                }}
                onItemClick={({ pageNumber }) => setPageNumber(pageNumber)}
                onLoadError={(error) => {
                  console.warn('Document load error caught gracefully:', error.message);
                  setPdfLoadError(error.message || 'Missing or unreadable PDF');
                }}
                loading={
                  <div className="flex flex-col items-center justify-center w-full max-w-[680px] py-6">
                    <div className="w-full aspect-[1/1.414] rounded-xl bg-white/90 dark:bg-[#171E24] border border-black/5 dark:border-white/10 shadow-md p-8 sm:p-12 flex flex-col justify-between animate-pulse">
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-xs font-sans font-semibold text-brand-600 dark:text-brand-400">
                          <FileText className="w-4 h-4" />
                          <span className="truncate">{book.title}</span>
                        </div>
                        <div className="w-3/4 h-7 rounded bg-stone-200 dark:bg-slate-700" />
                        <div className="w-full h-3.5 rounded bg-stone-200/80 dark:bg-slate-800 mt-6" />
                        <div className="w-11/12 h-3.5 rounded bg-stone-200/80 dark:bg-slate-800" />
                        <div className="w-4/5 h-3.5 rounded bg-stone-200/80 dark:bg-slate-800" />
                        <div className="w-full h-3.5 rounded bg-stone-200/80 dark:bg-slate-800" />
                        <div className="w-2/3 h-3.5 rounded bg-stone-200/80 dark:bg-slate-800" />
                      </div>
                      <div className={`flex items-center gap-2.5 text-xs font-sans ${mutedInkClass}`}>
                        <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                        {cachedBlobUrl ? 'Loading cached offline textbook...' : 'Streaming first pages...'}
                      </div>
                    </div>
                  </div>
                }
                error={
                  <div className="flex flex-col items-center justify-center p-8 sm:p-16 max-w-md text-center font-sans">
                    <FileText className="w-12 h-12 mb-4 text-amber-500 opacity-80" />
                    <p className="font-semibold text-base mb-1.5">
                      Source textbook file not found in cloud storage
                    </p>
                    <p className={`text-xs leading-relaxed ${mutedInkClass}`}>
                      The catalog entry for &ldquo;{book.title}&rdquo; exists ({book.fileUrl || book.id}), but its PDF binary was never stored in Backblaze B2 (Edu-AI-Cloud) or Supabase Storage. Re-attach the PDF in the Admin Dashboard to restore the full book.
                    </p>
                    {pdfLoadError && (
                      <p className="mt-2 font-mono text-[10px] opacity-60 break-all">{pdfLoadError}</p>
                    )}
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      {!allowSummaryFallback && (
                        <button
                          type="button"
                          onClick={() => {
                            setPdfLoadError(null);
                            setAllowSummaryFallback(true);
                          }}
                          className="px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Open Quick Syllabus Summary
                        </button>
                      )}
                      <DownloadFallback book={book} />
                    </div>
                  </div>
                }
              >
                {viewMode === 'scroll' ? (
                  <div className="flex flex-col items-center gap-6 py-4">
                    {Array.from(new Array(numPages || 0), (_el, index) => {
                      const pNum = index + 1;
                      const currentScale = fontSize === 'sm' ? 0.9 : fontSize === 'base' ? 1.0 : fontSize === 'lg' ? 1.08 : 1.18;
                      return (
                        <LazyPdfPage
                          key={`page_${pNum}`}
                          pageNumber={pNum}
                          width={pdfPageRenderWidth}
                          scale={currentScale}
                          aspectRatio={pdfPageAspectRatio}
                          renderTextLayer={true}
                          renderAnnotationLayer={showHighlights}
                          isDarkTheme={isDarkTheme}
                          isPriority={Math.abs(pNum - pageNumber) <= 2}
                          scrollRootRef={pdfContainerRef}
                          onMeasuredAspectRatio={
                            pNum === 1
                              ? (ratio) => {
                                  if (ratio > 0.5 && ratio < 2.5 && Math.abs(ratio - pdfPageAspectRatio) > 0.03) {
                                    setPdfPageAspectRatio(ratio);
                                  }
                                }
                              : undefined
                          }
                        />
                      );
                    })}
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={pageNumber}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      transition={{ duration: 0.18 }}
                      className="relative group inline-block my-4"
                    >
                      <div className={`shadow-md rounded-sm overflow-hidden bg-white transition-all duration-300 ${
                        isDarkTheme ? 'invert-[0.92] hue-rotate-180 brightness-95' : ''
                      }`}>
                        <Page
                          pageNumber={pageNumber}
                          width={pdfPageRenderWidth}
                          scale={fontSize === 'sm' ? 0.9 : fontSize === 'base' ? 1.0 : fontSize === 'lg' ? 1.08 : 1.18}
                          renderTextLayer={true}
                          renderAnnotationLayer={showHighlights}
                        />
                      </div>

                      {pageNumber > 1 && (
                        <button
                          type="button"
                          onClick={goToPrevPage}
                          className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 bg-white/90 hover:bg-white dark:bg-slate-800/90 dark:hover:bg-slate-700 rounded-full shadow-lg z-20 transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-5 h-5 text-stone-700 dark:text-stone-300" />
                        </button>
                      )}
                      {pageNumber < (numPages || 1) && (
                        <button
                          type="button"
                          onClick={goToNextPage}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-white/90 hover:bg-white dark:bg-slate-800/90 dark:hover:bg-slate-700 rounded-full shadow-lg z-20 transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                          aria-label="Next page"
                        >
                          <ChevronRight className="w-5 h-5 text-stone-700 dark:text-stone-300" />
                        </button>
                      )}
                    </motion.div>
                  </AnimatePresence>
                )}
              </Document>
              )}
            </div>
          ) : (
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-5 py-8 sm:px-10 sm:py-10 pb-24 transition-colors duration-250">
              <div className="max-w-2xl mx-auto space-y-6">
                <h2 className="text-xl sm:text-2xl font-display font-bold tracking-tight">
                  {activeChapterOrUnit}
                </h2>
                <div className={`space-y-5 ${fontSizeClasses[fontSize]}`}>
                  <p>
                    {renderTextWithHighlights(
                      book.description ||
                        `This study guide introduces the core concepts, formulas, and curriculum objectives for ${book.title}.`
                    )}
                  </p>
                  <div
                    className={`p-5 rounded-xl leading-relaxed ${
                      isDarkTheme
                        ? 'bg-[#212A33] text-[#E6ECF1] border border-[#2E3A46]'
                        : theme === 'light'
                        ? 'bg-[#FEF7E5] text-[#182026] border border-[#F2E2B8]'
                        : 'bg-[#F8E8C1] text-[#1B1A17] border border-[#EAD5A3]'
                    }`}
                  >
                    {renderTextWithHighlights(
                      book.aiInsights?.[0] ||
                        `Select any sentence in this book to ask Sage AI Tutor, look up technical definitions in Dictionary, translate into Swahili or another study language, or save a Study Note.`
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Compact Mobile Bottom Study Bar (< sm; on sm..lg these live at the top) */}
          <div
            className={`sm:hidden border-t px-3 py-2 flex items-center justify-between gap-2 shrink-0 font-sans z-30 ${topBarBgClass}`}
          >
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'sage', label: 'Sage AI', icon: MessageSquareText },
                  { id: 'dictionary', label: 'Dictionary', icon: BookOpen },
                  { id: 'translate', label: 'Translate', icon: Languages },
                  { id: 'notes', label: `Notes (${totalBookNotesCount})`, icon: BookmarkIcon },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const isActive = isMobilePanelOpen && activeStudyTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openStudyInspectorTab(item.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-brand-600 text-white'
                        : 'hover:bg-black/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            {numPages && (
              <span className={`text-[11px] font-mono tabular-nums shrink-0 ${mutedInkClass}`}>
                {pageNumber}/{numPages}
              </span>
            )}
          </div>
        </main>

        {/* Desktop Right-Hand Docked Study Inspector (lg+, Screenshot 1 Exact Locality) */}
        {isDesktopPanelOpen && (
          <div className="hidden lg:flex lg:w-[370px] xl:w-[410px] shrink-0 border-l border-current/10 min-h-0">
            <ReaderStudyPanel
              book={book}
              pageNumber={pageNumber}
              numPages={numPages}
              theme={theme}
              activeTab={activeStudyTab}
              onTabChange={setActiveStudyTab}
              user={user}
              onOpenFullAi={onOpenAi}
              aiSelectedText={aiHoverSelectedText}
              aiAutoSubmitTrigger={aiAutoSubmitTrigger}
              onClearAiSelectedText={() => setAiHoverSelectedText(null)}
              dictionaryRequest={dictionaryRequest}
              translateRequest={translateRequest}
              noteRequest={noteRequest}
              notes={bookNotes}
              highlights={highlights}
              onSaveNote={handleSaveBookNote}
              onDeleteNote={handleDeleteBookNote}
              onDeleteHighlight={deleteHighlight}
              onJumpToPage={jumpToPdfPage}
              onAskSageAboutTerm={(prompt) => {
                setAiHoverSelectedText(prompt);
                setAiAutoSubmitTrigger(Date.now());
              }}
              onNotify={(msg) => {
                setToastMessage(msg);
                setShowToast(true);
                setTimeout(() => setShowToast(false), 2600);
              }}
            />
          </div>
        )}
      </div>

      {/* Mobile & Tablet Slide-Up Study Inspector Sheet (< lg) */}
      <AnimatePresence>
        {isMobilePanelOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-xs">
            <div className="flex-1" onClick={() => setIsMobilePanelOpen(false)} />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="h-[78dvh] w-full rounded-t-2xl overflow-hidden shadow-2xl border-t border-current/15 flex flex-col"
            >
              <ReaderStudyPanel
                book={book}
                pageNumber={pageNumber}
                numPages={numPages}
                theme={theme}
                activeTab={activeStudyTab}
                onTabChange={setActiveStudyTab}
                user={user}
                onOpenFullAi={onOpenAi}
                aiSelectedText={aiHoverSelectedText}
                aiAutoSubmitTrigger={aiAutoSubmitTrigger}
                onClearAiSelectedText={() => setAiHoverSelectedText(null)}
                dictionaryRequest={dictionaryRequest}
                translateRequest={translateRequest}
                noteRequest={noteRequest}
                notes={bookNotes}
                highlights={highlights}
                onSaveNote={handleSaveBookNote}
                onDeleteNote={handleDeleteBookNote}
                onDeleteHighlight={deleteHighlight}
                onJumpToPage={(p) => {
                  jumpToPdfPage(p);
                  setIsMobilePanelOpen(false);
                }}
                onAskSageAboutTerm={(prompt) => {
                  setAiHoverSelectedText(prompt);
                  setAiAutoSubmitTrigger(Date.now());
                }}
                onNotify={(msg) => {
                  setToastMessage(msg);
                  setShowToast(true);
                  setTimeout(() => setShowToast(false), 2600);
                }}
                onCloseMobile={() => setIsMobilePanelOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Dark Obsidian Floating Text-Selection Dock (Matches Screenshots 1 & 2) */}
      {selectionRange && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            left: `${Math.max(12, Math.min(viewportWidth - 360, selectionRange.x - 175))}px`,
            top: `${Math.max(64, selectionRange.y)}px`,
          }}
          className="fixed z-50 bg-[#15181C] text-[#F1F4F8] rounded-xl shadow-[0_14px_34px_rgba(0,0,0,0.34)] border border-white/10 px-1.5 py-1.5 flex items-center gap-1 font-sans max-w-[94vw] overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            onClick={() => {
              const snippet = selectionRange.text;
              setAiHoverSelectedText(snippet);
              setAiAutoSubmitTrigger(Date.now());
              openStudyInspectorTab('sage');
              setSelectionRange(null);
              setShowSelectionSwatches(false);
              triggerCapsuleFeedback({ pitch: 660, volume: 0.14, hapticDuration: 12 });
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#E2E8F0] hover:bg-white/10 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquareText className="w-3.5 h-3.5 opacity-80" />
            <span>Sage AI</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleOpenDictionary(selectionRange.text, selectionRange.x, selectionRange.y);
              setShowSelectionSwatches(false);
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#E2E8F0] hover:bg-white/10 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 opacity-80" />
            <span>Dictionary</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const textToTranslate = selectionRange.text;
              setTranslateRequest({ text: textToTranslate, token: Date.now() });
              openStudyInspectorTab('translate');
              setSelectionRange(null);
              setShowSelectionSwatches(false);
              triggerCapsuleFeedback({ pitch: 640, volume: 0.14, hapticDuration: 12 });
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeStudyTab === 'translate'
                ? 'bg-[#0E7490] text-white shadow-xs'
                : 'bg-[#0E7490]/90 hover:bg-[#0E7490] text-white'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>Translate</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNoteRequest({ snippet: selectionRange.text, token: Date.now() });
              openStudyInspectorTab('notes');
              setSelectionRange(null);
              setShowSelectionSwatches(false);
              triggerCapsuleFeedback({ pitch: 600, volume: 0.14, hapticDuration: 12 });
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#E2E8F0] hover:bg-white/10 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookmarkIcon className="w-3.5 h-3.5 opacity-80" />
            <span>Save Note</span>
          </button>

          <div className="w-px h-4 bg-white/15 mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() => setShowSelectionSwatches((prev) => !prev)}
            className="p-1.5 rounded-lg text-[#CBD5E1] hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
            title="Highlight passage"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>

          {showSelectionSwatches && (
            <div className="flex items-center gap-1 px-1 shrink-0">
              {(['yellow', 'green', 'blue', 'pink'] as const).map((color) => (
                <button
                  key={color}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    addHighlight(selectionRange.text, color);
                    setSelectionRange(null);
                    setShowSelectionSwatches(false);
                    window.getSelection()?.removeAllRanges();
                  }}
                  title={`Highlight ${color}`}
                  className={`w-4 h-4 rounded-full border border-white/40 cursor-pointer hover:scale-110 transition-transform ${
                    color === 'yellow'
                      ? 'bg-amber-300'
                      : color === 'green'
                      ? 'bg-emerald-400'
                      : color === 'blue'
                      ? 'bg-sky-400'
                      : 'bg-pink-400'
                  }`}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(selectionRange.text);
              setToastMessage('Copied excerpt to clipboard');
              setShowToast(true);
              setSelectionRange(null);
              setShowSelectionSwatches(false);
              setTimeout(() => setShowToast(false), 2000);
            }}
            className="p-1.5 rounded-lg text-[#CBD5E1] hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
            title="Copy text"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              handleOpenQuoteCard(selectionRange.text);
              setShowSelectionSwatches(false);
            }}
            className="p-1.5 rounded-lg text-[#CBD5E1] hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
            title="Create quote card"
          >
            <Share className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}

      {/* Toast Notification Alert */}
      {showToast && (
        <div className="fixed bottom-16 lg:bottom-6 left-1/2 -translate-x-1/2 bg-[#15181C] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-2xl tracking-wide flex items-center gap-2 font-sans z-50 border border-white/15">
          <Highlighter className="w-4 h-4 text-brand-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Shareable Quote Card Generator Modal Overlay */}
      <QuoteCardModal
        isOpen={quoteCardModalOpen}
        onClose={() => setQuoteCardModalOpen(false)}
        quote={activeQuoteForCard.text}
        bookTitle={book.title}
        bookAuthor={book.author || ''}
        category={book.category}
        pageNumber={activeQuoteForCard.pageNumber}
      />
    </div>
  );
}
