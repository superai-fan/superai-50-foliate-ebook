export type BookFormat = 'epub' | 'txt' | 'md' | 'cbz';
export type PaperTheme = 'white' | 'warm';
export type FontChoice = 'serif' | 'sans';
export type LayoutMode = 'single' | 'double';
export type WorkspaceView = 'reader' | 'editor' | 'metadata';
export type SidebarTab = 'toc' | 'bookmarks' | 'annotations' | 'search';
export type AnnotationTone = 'ink' | 'amber' | 'emerald';

export interface BookMetadata {
  title: string;
  author: string;
  language: string;
  publisher: string;
  description: string;
  identifier: string;
  coverDataUrl?: string;
}

export interface ChapterItem {
  id: string;
  title: string;
  html: string;
  plainText: string;
  wordCount: number;
  order: number;
  imageDataUrl?: string;
}

export interface BookmarkItem {
  id: string;
  chapterId: string;
  chapterTitle: string;
  excerpt: string;
  createdAt: string;
}

export interface AnnotationItem {
  id: string;
  chapterId: string;
  chapterTitle: string;
  quote: string;
  note: string;
  tone: AnnotationTone;
  createdAt: string;
}

export interface ReaderSettings {
  fontSize: number;
  lineHeight: number;
  paragraphSpacing: number;
  contentWidth: number;
  fontFamily: FontChoice;
  cjkIndentEm: 0 | 2;
  layoutMode: LayoutMode;
  paperTheme: PaperTheme;
}

export interface TypographyPreset {
  id: string;
  name: string;
  description: string;
  settings: ReaderSettings;
  builtIn?: boolean;
}

export interface EbookDocument {
  id: string;
  sourceFormat: BookFormat;
  fileName: string;
  metadata: BookMetadata;
  chapters: ChapterItem[];
  isComic: boolean;
  importedAt: string;
}

export interface SearchHit {
  chapterId: string;
  chapterTitle: string;
  chapterIndex: number;
  snippet: string;
  matchCount: number;
}

export interface AppSettings {
  serviceUrl: string;
  modelBaseUrl: string;
  modelApiKey: string;
  modelName: string;
  ttsApiKey: string;
  ocrApiKey: string;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  fontSize: 18,
  lineHeight: 1.8,
  paragraphSpacing: 14,
  contentWidth: 720,
  fontFamily: 'serif',
  cjkIndentEm: 2,
  layoutMode: 'single',
  paperTheme: 'white',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  serviceUrl: '',
  modelBaseUrl: '',
  modelApiKey: '',
  modelName: '',
  ttsApiKey: '',
  ocrApiKey: '',
};

export const BUILTIN_PRESETS: TypographyPreset[] = [
  {
    id: 'preset-classic-serif',
    name: '经典纸书宋体',
    description: '18px 宋体 · 1.8 行距 · 首行缩进两字符，适合长篇沉浸阅读',
    builtIn: true,
    settings: {
      fontSize: 18,
      lineHeight: 1.8,
      paragraphSpacing: 14,
      contentWidth: 720,
      fontFamily: 'serif',
      cjkIndentEm: 2,
      layoutMode: 'single',
      paperTheme: 'white',
    },
  },
  {
    id: 'preset-warm-double',
    name: '护眼米黄双栏',
    description: '17px 宋体 · 护眼米黄纸底 · 双栏分页，还原实体对开书页',
    builtIn: true,
    settings: {
      fontSize: 17,
      lineHeight: 1.75,
      paragraphSpacing: 12,
      contentWidth: 880,
      fontFamily: 'serif',
      cjkIndentEm: 2,
      layoutMode: 'double',
      paperTheme: 'warm',
    },
  },
  {
    id: 'preset-modern-sans',
    name: '现代清爽黑体',
    description: '16px 黑体 · 无缩进段距分明，适合技术手册与非虚构书籍',
    builtIn: true,
    settings: {
      fontSize: 16,
      lineHeight: 1.75,
      paragraphSpacing: 18,
      contentWidth: 760,
      fontFamily: 'sans',
      cjkIndentEm: 0,
      layoutMode: 'single',
      paperTheme: 'white',
    },
  },
];
