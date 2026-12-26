import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Highlighter,
  Minus,
  Plus,
  ScrollText,
  X,
} from 'lucide-react';
import type {
  AnnotationTone,
  ChapterItem,
  EbookDocument,
  ReaderSettings,
} from '../types/ebook';
import { highlightQueryInHtml, sanitizeHtml } from '../lib/textUtils';

interface ReaderStageProps {
  book: EbookDocument;
  chapter: ChapterItem;
  chapterIndex: number;
  settings: ReaderSettings;
  onChangeSettings: (patch: Partial<ReaderSettings>) => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  onAddBookmark: () => void;
  onCreateAnnotation: (quote: string, note: string, tone: AnnotationTone) => void;
  searchQuery: string;
}

export const ReaderStage: React.FC<ReaderStageProps> = ({
  book,
  chapter,
  chapterIndex,
  settings,
  onChangeSettings,
  onPrevChapter,
  onNextChapter,
  onAddBookmark,
  onCreateAnnotation,
  searchQuery,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const spreadViewportRef = useRef<HTMLDivElement>(null);
  const spreadContentRef = useRef<HTMLDivElement>(null);

  const [spreadPage, setSpreadPage] = useState(0);
  const [spreadTotalPages, setSpreadTotalPages] = useState(1);

  const [annotating, setAnnotating] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteTone, setNoteTone] = useState<AnnotationTone>('ink');

  // Reset scroll & spread page when switching chapter or layout
  useEffect(() => {
    setSpreadPage(0);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [chapter.id, settings.layoutMode]);

  // Recalculate double-column pages
  useEffect(() => {
    if (settings.layoutMode !== 'double' || book.isComic) return;
    const viewport = spreadViewportRef.current;
    const content = spreadContentRef.current;
    if (!viewport || !content) return;

    const recalc = () => {
      const vw = viewport.clientWidth || 1;
      const total = Math.max(1, Math.ceil(content.scrollWidth / vw));
      setSpreadTotalPages(total);
      setSpreadPage((prev) => Math.min(prev, total - 1));
    };

    const raf = requestAnimationFrame(recalc);
    window.addEventListener('resize', recalc);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', recalc);
    };
  }, [
    chapter.id,
    chapter.html,
    settings.layoutMode,
    settings.fontSize,
    settings.lineHeight,
    settings.paragraphSpacing,
    settings.fontFamily,
    book.isComic,
  ]);

  const renderedHtml = useMemo(() => {
    const safe = sanitizeHtml(chapter.html);
    if (!searchQuery.trim()) return safe;
    return sanitizeHtml(highlightQueryInHtml(safe, searchQuery));
  }, [chapter.html, searchQuery]);

  const isWarm = settings.paperTheme === 'warm';
  const paperBgClass = isWarm ? 'bg-[#FBF7EC]' : 'bg-white';
  const paperCardClass = isWarm
    ? 'bg-[#FBF7EC] border-[#E8DFC8]'
    : 'bg-white border-[#E5E7EB]';
  const fontClass = settings.fontFamily === 'serif' ? 'font-serif' : 'font-sans';

  const progressPct = Math.round(((chapterIndex + 1) / Math.max(1, book.chapters.length)) * 100);

  const openAnnotationComposer = () => {
    const selected = window.getSelection?.()?.toString().trim() || '';
    const fallbackExcerpt = chapter.plainText.slice(0, 60).trim();
    setQuoteText(selected || fallbackExcerpt);
    setNoteText('');
    setNoteTone('ink');
    setAnnotating(true);
  };

  const handleSaveAnnotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim()) return;
    onCreateAnnotation(quoteText.trim(), noteText.trim(), noteTone);
    setAnnotating(false);
    setQuoteText('');
    setNoteText('');
  };

  const nextComicChapter = book.chapters[chapterIndex + 1];

  return (
    <section className={`flex-1 flex flex-col min-w-0 h-full ${paperBgClass} transition-colors`}>
      {/* Typography & Reading Toolbar */}
      <div className="shrink-0 bg-white border-b border-[#E5E7EB] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs select-none">
        <div className="flex flex-wrap items-center gap-2">
          {/* Paper theme */}
          <div className="flex items-center bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => onChangeSettings({ paperTheme: 'white' })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                settings.paperTheme === 'white'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              纸白
            </button>
            <button
              type="button"
              onClick={() => onChangeSettings({ paperTheme: 'warm' })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                settings.paperTheme === 'warm'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              护眼米黄
            </button>
          </div>

          {/* Layout mode */}
          <div className="flex items-center bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => onChangeSettings({ layoutMode: 'single' })}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                settings.layoutMode === 'single'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <ScrollText className="w-3 h-3" />
              <span>单栏</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeSettings({ layoutMode: 'double' })}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                settings.layoutMode === 'double'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Columns2 className="w-3 h-3" />
              <span>双栏</span>
            </button>
          </div>

          {!book.isComic && (
            <>
              {/* Font family */}
              <div className="flex items-center bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeSettings({ fontFamily: 'serif' })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                    settings.fontFamily === 'serif'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  宋体
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSettings({ fontFamily: 'sans' })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                    settings.fontFamily === 'sans'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  黑体
                </button>
              </div>

              {/* Font size */}
              <div className="flex items-center border border-[#E5E7EB] rounded-lg bg-white overflow-hidden">
                <button
                  type="button"
                  aria-label="减小字号"
                  onClick={() =>
                    onChangeSettings({ fontSize: Math.max(14, settings.fontSize - 1) })
                  }
                  className="px-2 py-1 text-[#475569] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="px-2 text-[11px] tabular-nums text-[#0F172A] font-medium">
                  {settings.fontSize}px
                </span>
                <button
                  type="button"
                  aria-label="增大字号"
                  onClick={() =>
                    onChangeSettings({ fontSize: Math.min(26, settings.fontSize + 1) })
                  }
                  className="px-2 py-1 text-[#475569] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {/* Line height */}
              <label className="flex items-center gap-1 text-[11px] text-[#475569]">
                <span>行距</span>
                <select
                  aria-label="行距"
                  value={settings.lineHeight}
                  onChange={(e) => onChangeSettings({ lineHeight: Number(e.target.value) })}
                  className="bg-white border border-[#E5E7EB] rounded-md px-1.5 py-1 text-[11px] text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                >
                  <option value={1.5}>1.5</option>
                  <option value={1.65}>1.65</option>
                  <option value={1.8}>1.8</option>
                  <option value={2.0}>2.0</option>
                  <option value={2.2}>2.2</option>
                </select>
              </label>

              {/* Paragraph gap */}
              <label className="flex items-center gap-1 text-[11px] text-[#475569]">
                <span>段距</span>
                <select
                  aria-label="段距"
                  value={settings.paragraphSpacing}
                  onChange={(e) =>
                    onChangeSettings({ paragraphSpacing: Number(e.target.value) })
                  }
                  className="bg-white border border-[#E5E7EB] rounded-md px-1.5 py-1 text-[11px] text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                >
                  <option value={10}>紧凑</option>
                  <option value={14}>适中</option>
                  <option value={20}>舒展</option>
                  <option value={26}>宽敞</option>
                </select>
              </label>

              {/* Content width */}
              <label className="hidden xl:flex items-center gap-1 text-[11px] text-[#475569]">
                <span>版心</span>
                <select
                  aria-label="版心宽度"
                  value={settings.contentWidth}
                  onChange={(e) => onChangeSettings({ contentWidth: Number(e.target.value) })}
                  className="bg-white border border-[#E5E7EB] rounded-md px-1.5 py-1 text-[11px] text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                >
                  <option value={600}>窄版</option>
                  <option value={720}>标准</option>
                  <option value={860}>宽版</option>
                </select>
              </label>

              {/* Indent */}
              <button
                type="button"
                onClick={() =>
                  onChangeSettings({ cjkIndentEm: settings.cjkIndentEm === 2 ? 0 : 2 })
                }
                className={`px-2 py-1 rounded-md border text-[11px] transition-colors ${
                  settings.cjkIndentEm === 2
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-[#E5E7EB] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                首行缩进
              </button>
            </>
          )}
        </div>

        {/* Right quick reader actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAddBookmark}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#E5E7EB] text-[11px] text-[#0F172A] hover:bg-[#F9FAFB]"
          >
            <Bookmark className="w-3 h-3 text-[#475569]" />
            <span>加书签</span>
          </button>

          {!book.isComic && (
            <button
              type="button"
              onClick={openAnnotationComposer}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#E5E7EB] text-[11px] text-[#0F172A] hover:bg-[#F9FAFB]"
            >
              <Highlighter className="w-3 h-3 text-[#475569]" />
              <span>划线批注</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Annotation Composer */}
      {annotating && (
        <div className="shrink-0 bg-[#F9FAFB] border-b border-[#E5E7EB] px-6 py-3">
          <form onSubmit={handleSaveAnnotation} className="max-w-3xl mx-auto space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F172A]">
                新建划线批注 · {chapter.title}
              </span>
              <button
                type="button"
                onClick={() => setAnnotating(false)}
                className="text-[#94A3B8] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <textarea
                rows={2}
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                placeholder="摘录原文片段（在正文中划选文字会自动填入）"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
              />
              <textarea
                rows={2}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="写下你的批注与思考（选填）"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-[#475569]">标记分类：</span>
                {(
                  [
                    { id: 'ink', label: '墨黑论点', dot: 'bg-[#0F172A]' },
                    { id: 'amber', label: '琥珀思考', dot: 'bg-amber-500' },
                    { id: 'emerald', label: '翡翠金句', dot: 'bg-[#16A34A]' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNoteTone(item.id)}
                    className={`flex items-center gap-1 px-2 py-1 rounded-md border ${
                      noteTone === item.id
                        ? 'border-[#0F172A] bg-white text-[#0F172A] font-medium'
                        : 'border-[#E5E7EB] text-[#475569]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#0F172A] text-white hover:bg-[#1E293B]"
              >
                保存批注
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Reading Viewport */}
      {book.isComic ? (
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-8">
          <div
            className={`mx-auto ${
              settings.layoutMode === 'double' && nextComicChapter
                ? 'max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-4'
                : 'max-w-3xl'
            }`}
          >
            {chapter.imageDataUrl && (
              <figure className={`rounded-xl border p-2 ${paperCardClass}`}>
                <img
                  src={chapter.imageDataUrl}
                  alt={chapter.title}
                  className="w-full h-auto rounded-lg object-contain mx-auto"
                />
                <figcaption className="text-center text-xs text-[#475569] mt-2">
                  {chapter.title}
                </figcaption>
              </figure>
            )}
            {settings.layoutMode === 'double' && nextComicChapter?.imageDataUrl && (
              <figure className={`rounded-xl border p-2 ${paperCardClass}`}>
                <img
                  src={nextComicChapter.imageDataUrl}
                  alt={nextComicChapter.title}
                  className="w-full h-auto rounded-lg object-contain mx-auto"
                />
                <figcaption className="text-center text-xs text-[#475569] mt-2">
                  {nextComicChapter.title}
                </figcaption>
              </figure>
            )}
          </div>
        </div>
      ) : settings.layoutMode === 'double' ? (
        /* Double-Column Paginated Spread */
        <div className="flex-1 overflow-hidden flex flex-col items-center justify-center p-6">
          <div
            className={`w-full max-w-5xl h-full max-h-[760px] rounded-2xl border shadow-sm flex flex-col overflow-hidden ${paperCardClass}`}
          >
            <div className="px-8 pt-5 pb-3 border-b border-[#E5E7EB]/70 flex items-center justify-between text-xs text-[#94A3B8]">
              <span className="truncate">{book.metadata.title}</span>
              <span className="truncate font-medium text-[#475569]">{chapter.title}</span>
            </div>

            <div ref={spreadViewportRef} className="flex-1 overflow-hidden px-10 py-7 relative">
              <div
                ref={spreadContentRef}
                className={`ebook-prose h-full ${fontClass} transition-transform duration-300`}
                style={
                  {
                    fontSize: `${settings.fontSize}px`,
                    lineHeight: settings.lineHeight,
                    columnCount: 2,
                    columnGap: '48px',
                    columnFill: 'auto',
                    height: '100%',
                    transform: `translateX(-${spreadPage * 100}%)`,
                    '--reader-para-gap': `${settings.paragraphSpacing}px`,
                    '--reader-indent': `${settings.cjkIndentEm}em`,
                  } as React.CSSProperties
                }
              >
                <h1 className="!mt-0 !mb-5 text-xl font-semibold text-[#0F172A]">
                  {chapter.title}
                </h1>
                <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />
              </div>
            </div>

            <div className="px-8 py-3 border-t border-[#E5E7EB]/70 flex items-center justify-between text-xs text-[#475569]">
              <button
                type="button"
                disabled={spreadPage === 0 && chapterIndex === 0}
                onClick={() => {
                  if (spreadPage > 0) setSpreadPage((p) => p - 1);
                  else onPrevChapter();
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{spreadPage > 0 ? '上一页' : '上一章'}</span>
              </button>

              <span className="tabular-nums text-[11px] text-[#94A3B8]">
                本章第 {spreadPage + 1} / {spreadTotalPages} 页 · 全书进度 {progressPct}%
              </span>

              <button
                type="button"
                disabled={
                  spreadPage >= spreadTotalPages - 1 &&
                  chapterIndex >= book.chapters.length - 1
                }
                onClick={() => {
                  if (spreadPage < spreadTotalPages - 1) setSpreadPage((p) => p + 1);
                  else onNextChapter();
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] disabled:opacity-40"
              >
                <span>{spreadPage < spreadTotalPages - 1 ? '下一页' : '下一章'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Single-Column Immersive Scroll Reader */
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 sm:px-10 py-10">
          <article
            className={`mx-auto ${fontClass}`}
            style={{ maxWidth: `${settings.contentWidth}px` }}
          >
            <header className="mb-8 pb-5 border-b border-[#E5E7EB]/80">
              <div className="text-[11px] text-[#94A3B8] mb-2 flex items-center justify-between">
                <span>
                  第 {chapterIndex + 1} / {book.chapters.length} 章
                </span>
                <span>约 {chapter.wordCount} 字</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] leading-snug">
                {chapter.title}
              </h1>
            </header>

            <div
              className="ebook-prose text-[#0F172A]"
              style={
                {
                  fontSize: `${settings.fontSize}px`,
                  lineHeight: settings.lineHeight,
                  '--reader-para-gap': `${settings.paragraphSpacing}px`,
                  '--reader-indent': `${settings.cjkIndentEm}em`,
                } as React.CSSProperties
              }
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />

            {/* Bottom chapter navigation */}
            <footer className="mt-14 pt-6 border-t border-[#E5E7EB] flex items-center justify-between">
              <button
                type="button"
                disabled={chapterIndex === 0}
                onClick={onPrevChapter}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F9FAFB] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>上一章</span>
              </button>

              <span className="text-xs text-[#94A3B8] tabular-nums">
                阅读进度 {progressPct}%
              </span>

              <button
                type="button"
                disabled={chapterIndex >= book.chapters.length - 1}
                onClick={onNextChapter}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-40"
              >
                <span>下一章</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </footer>
          </article>
        </div>
      )}
    </section>
  );
};
