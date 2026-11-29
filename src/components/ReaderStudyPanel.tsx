import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Check,
  Copy,
  FileText,
  Highlighter,
  Languages,
  Lightbulb,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { Book, Highlight } from '../types';
import { DictionaryEntry, lookupWordDefinition } from '../lib/dictionaryData';
import { ReaderAiHoverTutor } from './ReaderAiHoverTutor';
import { triggerCapsuleFeedback } from '../lib/feedback';

export type StudyInspectorTab = 'sage' | 'dictionary' | 'translate' | 'notes';
export type ReaderVisualTheme = 'light' | 'paper' | 'slate' | 'night';

export interface WorkspaceStudyNote {
  id: string;
  bookId: string;
  bookTitle: string;
  pageNumber?: number;
  snippet?: string;
  note: string;
  style?: string;
  createdAt: string;
}

const TARGET_LANGUAGES = [
  { id: 'Swahili', label: 'Swahili (Kiswahili)' },
  { id: 'French', label: 'French (Français)' },
  { id: 'Arabic', label: 'Arabic (العربية)' },
  { id: 'Spanish', label: 'Spanish (Español)' },
  { id: 'German', label: 'German (Deutsch)' },
  { id: 'Chinese', label: 'Chinese (中文)' },
  { id: 'Portuguese', label: 'Portuguese (Português)' },
  { id: 'Somali', label: 'Somali (Af-Soomaali)' },
  { id: 'Luganda', label: 'Luganda' },
  { id: 'Kikuyu', label: 'Kikuyu (Gĩkũyũ)' },
  { id: 'Dholuo', label: 'Dholuo' },
];

interface ReaderStudyPanelProps {
  book: Book;
  pageNumber: number;
  numPages: number | null;
  theme: ReaderVisualTheme;
  activeTab: StudyInspectorTab;
  onTabChange: (tab: StudyInspectorTab) => void;
  user?: any;
  onOpenFullAi: () => void;
  // Sage AI selection handoff
  aiSelectedText: string | null;
  aiAutoSubmitTrigger?: number;
  onClearAiSelectedText: () => void;
  // Dictionary handoff
  dictionaryRequest?: { word: string; contextSentence?: string; token: number } | null;
  // Translation handoff
  translateRequest?: { text: string; token: number } | null;
  // Notes & Highlights
  noteRequest?: { snippet: string; token: number } | null;
  notes: WorkspaceStudyNote[];
  highlights: Highlight[];
  onSaveNote: (noteText: string, snippet?: string) => void;
  onDeleteNote: (noteId: string) => void;
  onDeleteHighlight: (highlightId: string) => void;
  onJumpToPage?: (page: number) => void;
  onNotify?: (msg: string) => void;
  onCloseMobile?: () => void;
  onAskSageAboutTerm?: (prompt: string) => void;
}

export function ReaderStudyPanel({
  book,
  pageNumber,
  numPages,
  theme,
  activeTab,
  onTabChange,
  user,
  onOpenFullAi,
  aiSelectedText,
  aiAutoSubmitTrigger,
  onClearAiSelectedText,
  dictionaryRequest,
  translateRequest,
  noteRequest,
  notes,
  highlights,
  onSaveNote,
  onDeleteNote,
  onDeleteHighlight,
  onJumpToPage,
  onNotify,
  onCloseMobile,
  onAskSageAboutTerm,
}: ReaderStudyPanelProps) {
  const isDark = theme === 'slate' || theme === 'night';

  const panelSurface =
    theme === 'night'
      ? 'bg-[#0F1318] text-[#EDF2F4] border-[#1E262F]'
      : theme === 'slate'
      ? 'bg-[#181F26] text-[#E6ECF1] border-[#2A3540]'
      : theme === 'light'
      ? 'bg-[#F9F8F4] text-[#182026] border-[#E5E0D5]'
      : 'bg-[#FAF6EC] text-[#1B1A17] border-[#E3DCCD]';

  const cardSurface =
    theme === 'night'
      ? 'bg-[#151B22] border-[#232B34]'
      : theme === 'slate'
      ? 'bg-[#212A33] border-[#2E3A46]'
      : theme === 'light'
      ? 'bg-[#FFFFFF] border-[#E5E0D5]'
      : 'bg-[#FFFFFF]/80 border-[#E3DCCD]';

  const inputSurface =
    theme === 'night'
      ? 'bg-[#13181E] border-[#232B34] text-[#EDF2F4]'
      : theme === 'slate'
      ? 'bg-[#1D252E] border-[#2E3A46] text-[#E6ECF1]'
      : theme === 'light'
      ? 'bg-white border-[#D9D3C7] text-[#182026]'
      : 'bg-white border-[#DCD4C3] text-[#1B1A17]';

  const mutedText = isDark ? 'text-[#8D9AA6]' : 'text-[#6E685C]';
  const borderColor = isDark ? 'border-white/10' : 'border-black/10';

  // ---------------- Dictionary State ----------------
  const [dictQuery, setDictQuery] = useState('');
  const [dictWord, setDictWord] = useState<string>('');
  const [dictContext, setDictContext] = useState<string | undefined>(undefined);
  const [dictEntry, setDictEntry] = useState<DictionaryEntry | null>(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [dictSaved, setDictSaved] = useState(false);
  const [dictCopied, setDictCopied] = useState(false);

  useEffect(() => {
    if (!dictionaryRequest?.word) return;
    const cleaned = dictionaryRequest.word.trim();
    if (!cleaned) return;
    setDictWord(cleaned);
    setDictQuery(cleaned);
    setDictContext(dictionaryRequest.contextSentence);
  }, [dictionaryRequest]);

  useEffect(() => {
    if (!dictWord) return;
    let active = true;
    setDictLoading(true);
    lookupWordDefinition(dictWord)
      .then((entry) => {
        if (!active) return;
        setDictEntry(entry);
        setDictLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setDictEntry({
          word: dictWord,
          partOfSpeech: 'term',
          definition: `No standalone entry found for "${dictWord}". Ask Sage AI Tutor for textbook-grounded explanation.`,
        });
        setDictLoading(false);
      });

    try {
      const savedList = JSON.parse(localStorage.getItem('edu_vocabulary_list') || '[]');
      setDictSaved(
        savedList.some((item: any) => String(item.word || '').toLowerCase() === dictWord.toLowerCase())
      );
    } catch {
      setDictSaved(false);
    }

    return () => {
      active = false;
    };
  }, [dictWord]);

  const handleToggleSaveVocab = () => {
    if (!dictEntry) return;
    try {
      const savedList = JSON.parse(localStorage.getItem('edu_vocabulary_list') || '[]');
      const cleanW = dictEntry.word.toLowerCase().trim();
      const exists = savedList.some((item: any) => String(item.word || '').toLowerCase() === cleanW);
      const next = exists
        ? savedList.filter((item: any) => String(item.word || '').toLowerCase() !== cleanW)
        : [
            {
              id: Date.now().toString(),
              word: dictEntry.word,
              phonetic: dictEntry.phonetic,
              partOfSpeech: dictEntry.partOfSpeech,
              definition: dictEntry.definition,
              example: dictEntry.example,
              category: dictEntry.category || 'Academic',
              bookTitle: book.title,
              savedAt: new Date().toISOString(),
            },
            ...savedList,
          ];
      localStorage.setItem('edu_vocabulary_list', JSON.stringify(next));
      setDictSaved(!exists);
      onNotify?.(exists ? `Removed "${dictEntry.word}" from flashcards` : `"${dictEntry.word}" saved to Vocabulary`);
    } catch {}
  };

  const handlePronounce = (text: string) => {
    if (!('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  };

  // ---------------- Translate State ----------------
  const [targetLanguage, setTargetLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem('edu_reader_translate_lang') || 'Swahili';
    } catch {
      return 'Swahili';
    }
  });
  const [sourceExcerpt, setSourceExcerpt] = useState<string>(
    book.description || `Studying ${book.title} (Page ${pageNumber}). Select any passage in the book to translate.`
  );
  const [translatedText, setTranslatedText] = useState<string>('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [translateCopied, setTranslateCopied] = useState(false);
  const translateAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('edu_reader_translate_lang', targetLanguage);
    } catch {}
  }, [targetLanguage]);

  const runTranslation = async (textToTranslate: string, lang: string) => {
    const clean = textToTranslate.trim();
    if (!clean) return;
    if (translateAbortRef.current) translateAbortRef.current.abort();
    const controller = new AbortController();
    translateAbortRef.current = controller;

    setIsTranslating(true);
    setTranslateError(null);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: `Translate the following academic textbook excerpt from "${book.title}" into ${lang}. Preserve scientific, mathematical, and technical terminology accurately (keeping universally recognized symbols or terms in parentheses where helpful). Return ONLY the translated text concisely without preamble.\n\nExcerpt:\n"${clean}"`,
          provider: 'qwen3',
          speedMode: 'fast',
          stream: false,
          bookContext: {
            bookId: book.id,
            title: book.title,
            author: book.author,
            curriculum: book.curriculum,
            subjects: book.subjects,
            page: pageNumber,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Translation failed (HTTP ${res.status})`);
      }
      const reply = String(data.reply || '').trim();
      setTranslatedText(reply || 'No translation returned.');
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setTranslateError(err?.message || 'Unable to reach translation service.');
    } finally {
      setIsTranslating(false);
    }
  };

  useEffect(() => {
    if (!translateRequest?.text) return;
    const clean = translateRequest.text.trim();
    if (!clean) return;
    setSourceExcerpt(clean);
    void runTranslation(clean, targetLanguage);
  }, [translateRequest]);

  // ---------------- Notes State ----------------
  const [noteSnippet, setNoteSnippet] = useState('');
  const [noteText, setNoteText] = useState('');
  const [showNoteComposer, setShowNoteComposer] = useState(false);

  useEffect(() => {
    if (!noteRequest) return;
    setNoteSnippet(noteRequest.snippet || '');
    setNoteText('');
    setShowNoteComposer(true);
  }, [noteRequest]);

  const totalNotesCount = notes.length + highlights.length;

  return (
    <aside className={`flex flex-col h-full min-h-0 ${panelSurface} font-sans`}>
      {/* Top Tab Strip (Exact Screenshot Locality: Sage AI Tutor | Dictionary | Translate | Notes (N)) */}
      <div className={`px-4 pt-3 border-b ${borderColor} flex items-center justify-between gap-2 shrink-0`}>
        <nav
          aria-label="Reader study tools"
          className="flex items-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'sage', label: 'Sage AI Tutor' },
              { id: 'dictionary', label: 'Dictionary' },
              { id: 'translate', label: 'Translate' },
              { id: 'notes', label: `Notes (${totalNotesCount})` },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  triggerCapsuleFeedback({ pitch: 600, volume: 0.12, hapticDuration: 8 });
                  onTabChange(tab.id);
                }}
                className={`pb-2.5 text-[13px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? isDark
                      ? 'border-brand-400 text-[#EDF2F4] font-semibold'
                      : 'border-[#1B1A17] text-[#1B1A17] font-semibold'
                    : `border-transparent ${mutedText} hover:opacity-90 font-medium`
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close study panel"
            className="p-1.5 mb-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Tab Content Viewport */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* 1. SAGE AI TUTOR TAB */}
        {activeTab === 'sage' && (
          <ReaderAiHoverTutor
            embedded
            book={book}
            pageNumber={pageNumber}
            numPages={numPages}
            theme={theme}
            isOpen={true}
            onToggleOpen={() => {}}
            selectedText={aiSelectedText}
            autoSubmitTrigger={aiAutoSubmitTrigger}
            onClearSelectedText={onClearAiSelectedText}
            onOpenFullAi={onOpenFullAi}
            user={user}
          />
        )}

        {/* 2. DICTIONARY TAB */}
        {activeTab === 'dictionary' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (dictQuery.trim()) {
                  setDictWord(dictQuery.trim());
                  setDictContext(undefined);
                }
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
                <input
                  type="text"
                  value={dictQuery}
                  onChange={(e) => setDictQuery(e.target.value)}
                  placeholder="Look up any scientific or study term..."
                  className={`w-full pl-8 pr-3 py-2 rounded-lg border text-xs outline-none focus:ring-2 focus:ring-brand-500/30 ${inputSurface}`}
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Define
              </button>
            </form>

            {dictLoading ? (
              <div className={`py-12 flex flex-col items-center justify-center gap-2 text-xs ${mutedText}`}>
                <Loader2 className="w-5 h-5 animate-spin text-brand-500" />
                <span>Looking up academic definition...</span>
              </div>
            ) : dictEntry ? (
              <div className="space-y-4">
                <div className={`pb-3 border-b ${borderColor} flex items-start justify-between gap-3`}>
                  <div>
                    <h3 className="text-lg font-display font-bold capitalize tracking-tight">
                      {dictEntry.word}
                    </h3>
                    <div className={`flex flex-wrap items-center gap-1.5 mt-1 text-xs ${mutedText}`}>
                      {dictEntry.phonetic && (
                        <span className="font-mono">{dictEntry.phonetic}</span>
                      )}
                      {dictEntry.phonetic && dictEntry.partOfSpeech && <span aria-hidden="true">·</span>}
                      {dictEntry.partOfSpeech && (
                        <span className="italic">{dictEntry.partOfSpeech}</span>
                      )}
                      {dictEntry.category && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{dictEntry.category}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePronounce(dictEntry.word)}
                      className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      title="Listen to pronunciation"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleSaveVocab}
                      className={`p-2 rounded-lg cursor-pointer ${
                        dictSaved
                          ? 'text-amber-600 dark:text-amber-400 bg-amber-500/15'
                          : 'hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                      title={dictSaved ? 'Saved to Vocabulary' : 'Save to Vocabulary'}
                    >
                      <Bookmark className={`w-4 h-4 ${dictSaved ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[13.5px] leading-relaxed">{dictEntry.definition}</p>
                  {dictEntry.secondaryDefinition && (
                    <p className={`text-xs leading-relaxed ${mutedText}`}>
                      {dictEntry.secondaryDefinition}
                    </p>
                  )}
                </div>

                {dictContext && (
                  <div className={`p-3 rounded-xl border text-xs ${cardSurface}`}>
                    <div className={`text-[11px] font-semibold mb-1 ${mutedText}`}>In this passage</div>
                    <p className="italic leading-relaxed">"{dictContext}"</p>
                  </div>
                )}

                {dictEntry.example && (
                  <div className={`p-3 rounded-xl border text-xs ${cardSurface}`}>
                    <div className={`flex items-center gap-1.5 text-[11px] font-semibold mb-1 ${mutedText}`}>
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                      <span>Example in context</span>
                    </div>
                    <p className="italic leading-relaxed">"{dictEntry.example}"</p>
                  </div>
                )}

                {dictEntry.synonyms && dictEntry.synonyms.length > 0 && (
                  <div className="space-y-1.5">
                    <div className={`text-[11px] font-semibold ${mutedText}`}>Related terms</div>
                    <div className="flex flex-wrap gap-1.5">
                      {dictEntry.synonyms.map((syn) => (
                        <button
                          key={syn}
                          type="button"
                          onClick={() => {
                            setDictQuery(syn);
                            setDictWord(syn);
                          }}
                          className={`px-2.5 py-1 rounded-lg border text-xs hover:border-brand-500 transition-colors cursor-pointer ${cardSurface}`}
                        >
                          {syn}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className={`pt-3 border-t ${borderColor} flex items-center justify-between gap-2`}>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${dictEntry.word}: ${dictEntry.definition}`);
                      setDictCopied(true);
                      setTimeout(() => setDictCopied(false), 1800);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${mutedText}`}
                  >
                    {dictCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {dictCopied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const prompt = `Explain "${dictEntry.word}" in the context of ${book.title} (page ${pageNumber}).`;
                      onAskSageAboutTerm?.(prompt);
                      onTabChange('sage');
                      onNotify?.(`Asking Sage AI about "${dictEntry.word}"`);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Ask Sage AI
                  </button>
                </div>
              </div>
            ) : (
              <div className={`py-10 text-center space-y-2 ${mutedText}`}>
                <BookOpen className="w-7 h-7 mx-auto opacity-45" />
                <p className="text-xs leading-relaxed max-w-[240px] mx-auto">
                  Double-click any word in the textbook, select a term, or search above to view its definition and pronunciation.
                </p>
              </div>
            )}
          </div>
        )}

        {/* 3. TRANSLATE TAB (Exact Screenshot 1 Design) */}
        {activeTab === 'translate' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Target language row */}
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="reader-translate-lang" className={`text-xs font-medium ${mutedText} shrink-0`}>
                Target language
              </label>
              <select
                id="reader-translate-lang"
                value={targetLanguage}
                onChange={(e) => {
                  const nextLang = e.target.value;
                  setTargetLanguage(nextLang);
                  if (sourceExcerpt.trim()) {
                    void runTranslation(sourceExcerpt, nextLang);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium outline-none cursor-pointer max-w-[200px] ${inputSurface}`}
              >
                {TARGET_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div className={`border-t ${borderColor} pt-3 space-y-2`}>
              <div className={`text-[11px] font-medium ${mutedText}`}>
                Academic translation ({targetLanguage})
              </div>

              {isTranslating ? (
                <div className={`py-6 flex items-center gap-2 text-xs ${mutedText}`}>
                  <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                  <span>Translating textbook passage into {targetLanguage}...</span>
                </div>
              ) : translateError ? (
                <div className={`p-3 rounded-xl border text-xs space-y-2 ${cardSurface}`}>
                  <p className="text-rose-600 dark:text-rose-400">{translateError}</p>
                  <button
                    type="button"
                    onClick={() => void runTranslation(sourceExcerpt, targetLanguage)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry translation
                  </button>
                </div>
              ) : translatedText ? (
                <div className="space-y-3">
                  <p className="font-serif text-[14.5px] leading-[1.7] whitespace-pre-wrap">
                    {translatedText}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(translatedText);
                        setTranslateCopied(true);
                        setTimeout(() => setTranslateCopied(false), 1800);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${cardSurface}`}
                    >
                      {translateCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      {translateCopied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePronounce(translatedText)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${cardSurface}`}
                    >
                      <Volume2 className="w-3 h-3" />
                      Listen
                    </button>
                  </div>
                </div>
              ) : (
                <p className={`text-xs leading-relaxed ${mutedText}`}>
                  Select any sentence or paragraph in the textbook and tap <strong>Translate</strong>, or enter an excerpt below to generate an accurate academic translation.
                </p>
              )}
            </div>

            {/* Source passage box */}
            <div className={`border-t ${borderColor} pt-3 space-y-2`}>
              <div className="flex items-center justify-between">
                <label htmlFor="reader-translate-source" className={`text-[11px] font-medium ${mutedText}`}>
                  Source excerpt
                </label>
                <button
                  type="button"
                  disabled={!sourceExcerpt.trim() || isTranslating}
                  onClick={() => void runTranslation(sourceExcerpt, targetLanguage)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-45 text-white text-[11px] font-semibold cursor-pointer"
                >
                  <Languages className="w-3 h-3" />
                  Translate
                </button>
              </div>
              <textarea
                id="reader-translate-source"
                rows={4}
                value={sourceExcerpt}
                onChange={(e) => setSourceExcerpt(e.target.value)}
                placeholder="Paste or select a passage from the textbook..."
                className={`w-full p-2.5 rounded-xl border text-xs leading-relaxed resize-none outline-none focus:ring-2 focus:ring-brand-500/30 ${inputSurface}`}
              />
            </div>
          </div>
        )}

        {/* 4. NOTES TAB */}
        {activeTab === 'notes' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${mutedText}`}>
                Study notes &amp; highlights ({totalNotesCount})
              </span>
              <button
                type="button"
                onClick={() => {
                  setNoteSnippet('');
                  setShowNoteComposer((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Note
              </button>
            </div>

            {showNoteComposer && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const body = noteText.trim() || noteSnippet.trim();
                  if (!body) return;
                  onSaveNote(noteText.trim(), noteSnippet.trim() || undefined);
                  setNoteText('');
                  setNoteSnippet('');
                  setShowNoteComposer(false);
                }}
                className={`p-3 rounded-xl border space-y-2.5 ${cardSurface}`}
              >
                {noteSnippet && (
                  <div className={`p-2 rounded-lg text-[11px] italic border ${borderColor} ${mutedText}`}>
                    "{noteSnippet.slice(0, 180)}{noteSnippet.length > 180 ? '...' : ''}"
                  </div>
                )}
                <textarea
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Write your takeaway, formula reminder, or exam cue..."
                  className={`w-full p-2.5 rounded-lg border text-xs leading-relaxed resize-none outline-none focus:ring-2 focus:ring-brand-500/30 ${inputSurface}`}
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNoteComposer(false)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer ${mutedText}`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!noteText.trim() && !noteSnippet.trim()}
                    className="px-3 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Note
                  </button>
                </div>
              </form>
            )}

            {notes.length === 0 && highlights.length === 0 ? (
              <div className={`py-10 text-center space-y-2 ${mutedText}`}>
                <FileText className="w-7 h-7 mx-auto opacity-45" />
                <p className="text-xs leading-relaxed max-w-[240px] mx-auto">
                  Select any passage in the textbook and choose <strong>Save Note</strong> to capture study notes linked to this page.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {notes.map((n) => (
                  <div key={n.id} className={`p-3 rounded-xl border space-y-2 ${cardSurface}`}>
                    <div className={`flex items-center justify-between gap-2 text-[11px] ${mutedText}`}>
                      <button
                        type="button"
                        onClick={() => n.pageNumber && onJumpToPage?.(n.pageNumber)}
                        className="font-mono tabular-nums hover:underline cursor-pointer"
                      >
                        {n.pageNumber ? `p. ${n.pageNumber}` : 'Study Note'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="p-1 rounded hover:text-rose-500 cursor-pointer"
                        title="Delete note"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {n.snippet && (
                      <p className={`text-[11px] italic leading-relaxed border-b pb-2 ${borderColor} ${mutedText}`}>
                        "{n.snippet}"
                      </p>
                    )}
                    {n.note && <p className="text-xs leading-relaxed whitespace-pre-wrap">{n.note}</p>}
                  </div>
                ))}

                {highlights.map((hl) => (
                  <div key={hl.id} className={`p-3 rounded-xl border space-y-1.5 ${cardSurface}`}>
                    <div className={`flex items-center justify-between gap-2 text-[11px] ${mutedText}`}>
                      <span className="inline-flex items-center gap-1.5">
                        <Highlighter className="w-3 h-3 text-amber-600" />
                        <span className="font-mono tabular-nums">
                          {hl.pageNumber ? `p. ${hl.pageNumber}` : 'Highlight'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteHighlight(hl.id)}
                        className="p-1 rounded hover:text-rose-500 cursor-pointer"
                        title="Delete highlight"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs italic leading-relaxed">"{hl.text}"</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
