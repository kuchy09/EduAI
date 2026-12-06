import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Document, Page } from 'react-pdf';
import { FileText } from 'lucide-react';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import '../lib/pdfWorker';

interface PdfCoverProps {
  url: string;
  className?: string;
  alt?: string;
  fallbackImage?: string;
  pageNumber?: number;
  onLoadError?: () => void;
}

const MAX_CACHED_COVERS = 100;
const renderedCoverCache = new Map<string, string>();

function setCachedCover(cacheKey: string, dataUrl: string) {
  if (renderedCoverCache.size >= MAX_CACHED_COVERS) {
    const oldestKey = renderedCoverCache.keys().next().value;
    if (oldestKey) renderedCoverCache.delete(oldestKey);
  }
  renderedCoverCache.set(cacheKey, dataUrl);
}

const MAX_CONCURRENT_PDF_COVERS = 3;
let activeCoverSlots = 0;
const coverWaitQueue: Array<() => void> = [];

function acquireCoverSlot(onGranted: () => void): () => void {
  let granted = false;
  let released = false;

  const tryGrant = () => {
    if (released) return;
    granted = true;
    onGranted();
  };

  if (activeCoverSlots < MAX_CONCURRENT_PDF_COVERS) {
    activeCoverSlots += 1;
    tryGrant();
  } else {
    coverWaitQueue.push(tryGrant);
  }

  return () => {
    if (released) return;
    released = true;
    if (granted) {
      activeCoverSlots = Math.max(0, activeCoverSlots - 1);
      while (activeCoverSlots < MAX_CONCURRENT_PDF_COVERS && coverWaitQueue.length > 0) {
        const next = coverWaitQueue.shift();
        if (next) {
          activeCoverSlots += 1;
          next();
          break;
        }
      }
    } else {
      const idx = coverWaitQueue.indexOf(tryGrant);
      if (idx >= 0) coverWaitQueue.splice(idx, 1);
    }
  };
}

export function PdfCover({ url, className, alt, fallbackImage, pageNumber = 1, onLoadError }: PdfCoverProps) {
  const cacheKey = `${url}::${pageNumber}`;
  const [cachedDataUrl, setCachedDataUrl] = useState<string | null>(() => renderedCoverCache.get(cacheKey) || null);
  const [hasError, setHasError] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [slotReady, setSlotReady] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const releaseSlotRef = useRef<(() => void) | null>(null);
  const onLoadErrorRef = useRef(onLoadError);
  onLoadErrorRef.current = onLoadError;
  const positionClass = /\b(absolute|fixed|sticky)\b/.test(className || '') ? '' : 'relative';

  const coverDocumentOptions = useMemo(
    () => ({
      disableAutoFetch: true,
      disableStream: true,
      rangeChunkSize: 65536,
    }),
    []
  );

  useEffect(() => {
    const existing = renderedCoverCache.get(cacheKey) || null;
    setCachedDataUrl(existing);
    setHasError(false);
    setIsRendered(Boolean(existing));
    setSlotReady(false);
  }, [cacheKey]);

  useEffect(() => {
    if (cachedDataUrl) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [cachedDataUrl]);

  useEffect(() => {
    if (!isVisible || hasError || cachedDataUrl) return;
    let active = true;
    const release = acquireCoverSlot(() => {
      if (active) setSlotReady(true);
    });
    releaseSlotRef.current = release;
    return () => {
      active = false;
      release();
      if (releaseSlotRef.current === release) {
        releaseSlotRef.current = null;
      }
    };
  }, [isVisible, hasError, cachedDataUrl]);

  const releaseCurrentSlot = () => {
    if (releaseSlotRef.current) {
      releaseSlotRef.current();
      releaseSlotRef.current = null;
    }
  };

  const handleError = () => {
    releaseCurrentSlot();
    setHasError(true);
    if (onLoadErrorRef.current) {
      onLoadErrorRef.current();
    }
  };

  const handleRenderSuccess = () => {
    setIsRendered(true);
    releaseCurrentSlot();
    try {
      const canvas = containerRef.current?.querySelector('canvas');
      if (canvas && canvas.width > 0 && canvas.height > 0) {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        if (dataUrl && dataUrl.length > 100) {
          setCachedCover(cacheKey, dataUrl);
        }
      }
    } catch {
      // Ignore tainted canvas errors on cross-origin URLs
    }
  };

  if (cachedDataUrl) {
    return (
      <div ref={containerRef} className={`${positionClass} overflow-hidden bg-[#F7F5F0] dark:bg-[#171E24] flex items-center justify-center ${className || ''}`}>
        <img
          src={cachedDataUrl}
          alt={alt || 'Book Cover'}
          className="object-cover w-full h-full scale-[1.52]"
        />
      </div>
    );
  }

  if (hasError && fallbackImage) {
    return (
      <img
        src={fallbackImage}
        alt={alt || 'Book Cover'}
        className={`object-cover w-full h-full ${className || ''}`}
        referrerPolicy="no-referrer"
        onError={() => {
          onLoadErrorRef.current?.();
        }}
      />
    );
  }

  const loadingPlaceholder = (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F7F5F0] dark:bg-[#171E24] p-4 z-10 overflow-hidden animate-pulse">
      <div className="absolute inset-0 bg-gradient-to-tr from-brand-900/10 via-transparent to-brand-500/10" />
      <div className="w-10 h-10 rounded-xl bg-brand-500/20 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-3 shadow-inner z-10 border border-brand-500/20">
        <FileText className="w-5 h-5 animate-pulse text-brand-600 dark:text-brand-400" />
      </div>
      <div className="w-24 h-2.5 rounded-md bg-brand-500/20 mb-2 z-10" />
      <div className="w-16 h-2 rounded-md bg-slate-300 dark:bg-slate-700 z-10" />
    </div>
  );

  return (
    <div ref={containerRef} className={`${positionClass} overflow-hidden bg-[#F7F5F0] dark:bg-[#171E24] flex items-center justify-center ${className || ''}`}>
      {fallbackImage && hasError && (
        <img
          src={fallbackImage}
          alt=""
          className="absolute inset-0 w-full h-full object-cover filter blur-[2px] opacity-40 z-0"
          referrerPolicy="no-referrer"
        />
      )}
      {!hasError && !isRendered && loadingPlaceholder}
      {!hasError && isVisible && slotReady && (
        <Document
          file={url}
          options={coverDocumentOptions}
          onLoadError={handleError}
          loading={null}
          error={null}
          className="w-full h-full flex items-center justify-center z-10"
        >
          <Page
            pageNumber={pageNumber}
            width={320}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            onRenderSuccess={handleRenderSuccess}
            onRenderError={handleError}
            loading={null}
            className="w-full h-full flex items-center justify-center [&_.react-pdf__Page__canvas]:!w-full [&_.react-pdf__Page__canvas]:!h-full [&_.react-pdf__Page__canvas]:!object-cover [&_.react-pdf__Page__canvas]:scale-[1.52]"
          />
        </Document>
      )}
    </div>
  );
}
