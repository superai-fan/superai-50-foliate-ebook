import { useMemo, useState } from 'react';
import {
  BUILTIN_PRESETS,
  DEFAULT_APP_SETTINGS,
  DEFAULT_READER_SETTINGS,
  type AnnotationItem,
  type AnnotationTone,
  type AppSettings,
  type BookmarkItem,
  type BookMetadata,
  type EbookDocument,
  type ReaderSettings,
  type SidebarTab,
  type TypographyPreset,
  type WorkspaceView,
} from './types/ebook';
import { createSampleEbook } from './data/sampleBook';
import { parseEbookFile } from './lib/ebookParser';
import {
  buildAnnotationsExport,
  buildEpubBlob,
  buildMarkdownExport,
  buildPlainTextExport,
  buildStandaloneHtml,
  sanitizeFileName,
  triggerFileDownload,
} from './lib/ebookExporter';
import {
  countWords,
  generateId,
  plainTextToHtml,
  sanitizeHtml,
  searchBook,
  splitPlainTextIntoChapters,
} from './lib/textUtils';
import { TopBar } from './components/TopBar';
import { EmptyState } from './components/EmptyState';
import { LeftSidebar } from './components/LeftSidebar';
import { ReaderStage } from './components/ReaderStage';
import { ChapterEditor } from './components/ChapterEditor';
import { MetadataEditor } from './components/MetadataEditor';
import { RightPanel } from './components/RightPanel';
import { SettingsModal } from './components/SettingsModal';

export default function App() {
  const [book, setBook] = useState<EbookDocument | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>('');
  const [activeView, setActiveView] = useState<WorkspaceView>('reader');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('toc');

  const [readerSettings, setReaderSettings] = useState<ReaderSettings>(DEFAULT_READER_SETTINGS);
  const [presets, setPresets] = useState<TypographyPreset[]>(BUILTIN_PRESETS);
  const [activePresetId, setActivePresetId] = useState<string | null>(BUILTIN_PRESETS[0].id);

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const activeChapterIndex = useMemo(() => {
    if (!book || book.chapters.length === 0) return 0;
    const idx = book.chapters.findIndex((c) => c.id === activeChapterId);
    return idx >= 0 ? idx : 0;
  }, [book, activeChapterId]);

  const activeChapter = book?.chapters[activeChapterIndex] ?? null;

  const searchHits = useMemo(() => {
    if (!book || !searchQuery.trim()) return [];
    return searchBook(book.chapters, searchQuery);
  }, [book, searchQuery]);

  const totalWords = useMemo(() => {
    if (!book) return 0;
    return book.chapters.reduce((sum, ch) => sum + ch.wordCount, 0);
  }, [book]);

  const openBookDocument = (doc: EbookDocument) => {
    setBook(doc);
    setActiveChapterId(doc.chapters[0]?.id ?? '');
    setActiveView('reader');
    setSidebarTab('toc');
    setBookmarks([]);
    setAnnotations([]);
    setSearchQuery('');
    setErrorMessage(null);
    setExportMessage(null);
  };

  const handleImportFile = async (file: File) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const doc = await parseEbookFile(file);
      openBookDocument(doc);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '解析文件失败，请确认文件完整无损';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = () => {
    const sample = createSampleEbook();
    openBookDocument(sample);
  };

  const handleCloseBook = () => {
    setBook(null);
    setActiveChapterId('');
    setBookmarks([]);
    setAnnotations([]);
    setSearchQuery('');
    setExportMessage(null);
  };

  const handleChangeReaderSettings = (patch: Partial<ReaderSettings>) => {
    setReaderSettings((prev) => ({ ...prev, ...patch }));
    setActivePresetId(null);
  };

  const handleApplyPreset = (preset: TypographyPreset) => {
    setReaderSettings({ ...preset.settings });
    setActivePresetId(preset.id);
  };

  const handleSavePreset = (name: string) => {
    const newPreset: TypographyPreset = {
      id: generateId('preset'),
      name,
      description: `${readerSettings.fontSize}px ${
        readerSettings.fontFamily === 'serif' ? '宋体' : '黑体'
      } · 行距 ${readerSettings.lineHeight} · ${
        readerSettings.paperTheme === 'warm' ? '护眼米黄' : '纸白'
      }`,
      settings: { ...readerSettings },
      builtIn: false,
    };
    setPresets((prev) => [...prev, newPreset]);
    setActivePresetId(newPreset.id);
  };

  const handleDeletePreset = (id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
    if (activePresetId === id) setActivePresetId(null);
  };

  // Chapter operations
  const handleAddChapter = () => {
    if (!book) return;
    const nextIdx = book.chapters.length + 1;
    const newChapter = {
      id: generateId('ch'),
      title: `第 ${nextIdx} 章 新建章节`,
      html: '<p>在此编写新章节正文内容。</p>',
      plainText: '在此编写新章节正文内容。',
      wordCount: 11,
      order: book.chapters.length,
    };
    setBook({
      ...book,
      chapters: [...book.chapters, newChapter],
    });
    setActiveChapterId(newChapter.id);
    setActiveView('editor');
  };

  const handleDeleteChapter = (chapterId: string) => {
    if (!book || book.chapters.length <= 1) return;
    const filtered = book.chapters
      .filter((c) => c.id !== chapterId)
      .map((c, idx) => ({ ...c, order: idx }));
    setBook({ ...book, chapters: filtered });
    if (activeChapterId === chapterId) {
      setActiveChapterId(filtered[0]?.id ?? '');
    }
  };

  const handleMoveChapter = (chapterId: string, direction: 'up' | 'down') => {
    if (!book) return;
    const idx = book.chapters.findIndex((c) => c.id === chapterId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= book.chapters.length) return;
    const copy = [...book.chapters];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    setBook({
      ...book,
      chapters: copy.map((c, i) => ({ ...c, order: i })),
    });
  };

  const handleMergeChapterWithNext = (chapterId: string) => {
    if (!book) return;
    const idx = book.chapters.findIndex((c) => c.id === chapterId);
    if (idx === -1 || idx >= book.chapters.length - 1) return;
    const current = book.chapters[idx];
    const next = book.chapters[idx + 1];
    const mergedPlain = `${current.plainText.trim()}\n\n${next.plainText.trim()}`.trim();
    const mergedHtml = sanitizeHtml(plainTextToHtml(mergedPlain));
    const updated = {
      ...current,
      plainText: mergedPlain,
      html: mergedHtml,
      wordCount: countWords(mergedPlain),
    };
    const nextChapters = [...book.chapters];
    nextChapters.splice(idx, 2, updated);
    setBook({
      ...book,
      chapters: nextChapters.map((c, i) => ({ ...c, order: i })),
    });
    setActiveChapterId(updated.id);
  };

  const handleUpdateChapter = (chapterId: string, title: string, plainText: string) => {
    if (!book) return;
    const html = sanitizeHtml(plainTextToHtml(plainText));
    const wordCount = countWords(plainText);
    setBook({
      ...book,
      chapters: book.chapters.map((ch) =>
        ch.id === chapterId ? { ...ch, title, plainText, html, wordCount } : ch
      ),
    });
  };

  const handleSplitChapterAtMarker = (chapterId: string, splitIndex: number) => {
    if (!book) return;
    const idx = book.chapters.findIndex((c) => c.id === chapterId);
    if (idx === -1) return;
    const ch = book.chapters[idx];
    const firstPart = ch.plainText.slice(0, splitIndex).replace(/\n---\s*$/, '').trim();
    const secondPart = ch.plainText.slice(splitIndex).replace(/^\s*---\s*/, '').trim();
    if (!firstPart || !secondPart) return;

    const firstCh = {
      ...ch,
      plainText: firstPart,
      html: sanitizeHtml(plainTextToHtml(firstPart)),
      wordCount: countWords(firstPart),
    };
    const secondCh = {
      id: generateId('ch'),
      title: `${ch.title}（续）`,
      plainText: secondPart,
      html: sanitizeHtml(plainTextToHtml(secondPart)),
      wordCount: countWords(secondPart),
      order: idx + 1,
    };

    const nextChapters = [...book.chapters];
    nextChapters.splice(idx, 1, firstCh, secondCh);
    setBook({
      ...book,
      chapters: nextChapters.map((c, i) => ({ ...c, order: i })),
    });
  };

  const handleAutoResplitChapter = (chapterId: string, customRule?: string) => {
    if (!book) return;
    const idx = book.chapters.findIndex((c) => c.id === chapterId);
    if (idx === -1) return;
    const ch = book.chapters[idx];
    const pieces = splitPlainTextIntoChapters(ch.plainText, ch.title, customRule);
    if (pieces.length <= 1) return;
    const nextChapters = [...book.chapters];
    nextChapters.splice(idx, 1, ...pieces);
    setBook({
      ...book,
      chapters: nextChapters.map((c, i) => ({ ...c, order: i })),
    });
    setActiveChapterId(pieces[0].id);
  };

  const handleUpdateMetadata = (patch: Partial<BookMetadata>) => {
    if (!book) return;
    setBook({
      ...book,
      metadata: { ...book.metadata, ...patch },
    });
  };

  // Bookmarks & Annotations
  const handleAddBookmark = () => {
    if (!activeChapter) return;
    const exists = bookmarks.some((b) => b.chapterId === activeChapter.id);
    if (exists) {
      setSidebarTab('bookmarks');
      return;
    }
    const item: BookmarkItem = {
      id: generateId('bm'),
      chapterId: activeChapter.id,
      chapterTitle: activeChapter.title,
      excerpt: activeChapter.plainText.slice(0, 72).trim() || activeChapter.title,
      createdAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    };
    setBookmarks((prev) => [item, ...prev]);
    setSidebarTab('bookmarks');
  };

  const handleCreateAnnotation = (quote: string, note: string, tone: AnnotationTone) => {
    if (!activeChapter) return;
    const item: AnnotationItem = {
      id: generateId('ann'),
      chapterId: activeChapter.id,
      chapterTitle: activeChapter.title,
      quote,
      note,
      tone,
      createdAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    };
    setAnnotations((prev) => [item, ...prev]);
    setSidebarTab('annotations');
  };

  // Exporters
  const showExportSuccess = (msg: string) => {
    setExportMessage(msg);
    setTimeout(() => setExportMessage(null), 4500);
  };

  const handleExportEpub = async () => {
    if (!book) return;
    setIsExporting(true);
    try {
      const blob = await buildEpubBlob(book, readerSettings);
      const fileName = `${sanitizeFileName(book.metadata.title)}.epub`;
      triggerFileDownload(blob, fileName, 'application/epub+zip');
      showExportSuccess(`已成功导出标准电子书 ${fileName}（${book.chapters.length} 章）`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportHtml = () => {
    if (!book) return;
    const html = buildStandaloneHtml(book, readerSettings);
    const fileName = `${sanitizeFileName(book.metadata.title)}.html`;
    triggerFileDownload(html, fileName, 'text/html;charset=utf-8');
    showExportSuccess(`已导出单文件排版网页 ${fileName}`);
  };

  const handleExportMarkdown = () => {
    if (!book) return;
    const md = buildMarkdownExport(book);
    const fileName = `${sanitizeFileName(book.metadata.title)}.md`;
    triggerFileDownload(md, fileName, 'text/markdown;charset=utf-8');
    showExportSuccess(`已导出文稿 ${fileName}`);
  };

  const handleExportTxt = () => {
    if (!book) return;
    const txt = buildPlainTextExport(book);
    const fileName = `${sanitizeFileName(book.metadata.title)}.txt`;
    triggerFileDownload(txt, fileName, 'text/plain;charset=utf-8');
    showExportSuccess(`已导出纯文本 ${fileName}`);
  };

  const handleExportNotes = (format: 'md' | 'txt' = 'md') => {
    if (!book) return;
    const content = buildAnnotationsExport(book, bookmarks, annotations, format);
    const fileName = `${sanitizeFileName(book.metadata.title)}_阅读笔记.${format}`;
    triggerFileDownload(content, fileName, 'text/plain;charset=utf-8');
    showExportSuccess(`已导出阅读笔记 ${fileName}`);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-white text-[#0F172A]">
      <TopBar
        book={book}
        activeView={activeView}
        onChangeView={setActiveView}
        onImportFile={handleImportFile}
        onExportEpub={handleExportEpub}
        onOpenSettings={() => setSettingsOpen(true)}
        isExporting={isExporting}
      />

      {!book || !activeChapter ? (
        <EmptyState
          onImportFile={handleImportFile}
          onLoadSample={handleLoadSample}
          isLoading={isLoading}
          errorMessage={errorMessage}
        />
      ) : (
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <LeftSidebar
            book={book}
            activeTab={sidebarTab}
            onChangeTab={setSidebarTab}
            activeChapterId={activeChapter.id}
            onSelectChapter={(id) => {
              setActiveChapterId(id);
              if (activeView === 'metadata') setActiveView('reader');
            }}
            onAddChapter={handleAddChapter}
            onDeleteChapter={handleDeleteChapter}
            onMoveChapter={handleMoveChapter}
            onMergeChapterWithNext={handleMergeChapterWithNext}
            onCloseBook={handleCloseBook}
            bookmarks={bookmarks}
            onAddBookmark={handleAddBookmark}
            onDeleteBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
            annotations={annotations}
            onDeleteAnnotation={(id) =>
              setAnnotations((prev) => prev.filter((a) => a.id !== id))
            }
            onExportNotes={() => handleExportNotes('md')}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            searchHits={searchHits}
          />

          {activeView === 'reader' && (
            <ReaderStage
              book={book}
              chapter={activeChapter}
              chapterIndex={activeChapterIndex}
              settings={readerSettings}
              onChangeSettings={handleChangeReaderSettings}
              onPrevChapter={() => {
                if (activeChapterIndex > 0) {
                  setActiveChapterId(book.chapters[activeChapterIndex - 1].id);
                }
              }}
              onNextChapter={() => {
                if (activeChapterIndex < book.chapters.length - 1) {
                  setActiveChapterId(book.chapters[activeChapterIndex + 1].id);
                }
              }}
              onAddBookmark={handleAddBookmark}
              onCreateAnnotation={handleCreateAnnotation}
              searchQuery={searchQuery}
            />
          )}

          {activeView === 'editor' && (
            <ChapterEditor
              chapter={activeChapter}
              hasNextChapter={activeChapterIndex < book.chapters.length - 1}
              onUpdateChapter={handleUpdateChapter}
              onSplitChapterAtMarker={handleSplitChapterAtMarker}
              onAutoResplitChapter={handleAutoResplitChapter}
              onMergeWithNext={handleMergeChapterWithNext}
            />
          )}

          {activeView === 'metadata' && (
            <MetadataEditor
              metadata={book.metadata}
              chapterCount={book.chapters.length}
              totalWords={totalWords}
              onUpdateMetadata={handleUpdateMetadata}
            />
          )}

          <RightPanel
            presets={presets}
            activePresetId={activePresetId}
            currentSettings={readerSettings}
            onApplyPreset={handleApplyPreset}
            onSavePreset={handleSavePreset}
            onDeletePreset={handleDeletePreset}
            onExportEpub={handleExportEpub}
            onExportHtml={handleExportHtml}
            onExportMarkdown={handleExportMarkdown}
            onExportTxt={handleExportTxt}
            onExportNotes={handleExportNotes}
            notesCount={bookmarks.length + annotations.length}
            isExporting={isExporting}
            lastExportMessage={exportMessage}
          />
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        settings={appSettings}
        onSave={setAppSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
