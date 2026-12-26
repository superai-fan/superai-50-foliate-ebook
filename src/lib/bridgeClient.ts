import type { EbookDocument, ReaderSettings, TypographyPreset } from '../types/ebook';

export interface ServiceHealth {
  status: string;
  service: string;
  preset_count: number;
  job_count: number;
}

export interface RemoteSplitResult {
  chapter_count: number;
  total_chars: number;
  cleaned_lines: number;
  chapters: Array<{
    title: string;
    content: string;
    char_count: number;
  }>;
}

export interface RemoteEpubBuildResult {
  valid_epub3: boolean;
  entry_count: number;
  mimetype_first_uncompressed: boolean;
  opf_valid_xml: boolean;
  nav_valid_xml: boolean;
  chapter_count: number;
  byte_size: number;
  epub_base64: string;
}

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

export async function checkLocalServiceHealth(baseUrl: string): Promise<ServiceHealth | null> {
  const clean = normalizeBaseUrl(baseUrl);
  if (!clean) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const resp = await fetch(`${clean}/api/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) return null;
    return (await resp.json()) as ServiceHealth;
  } catch {
    return null;
  }
}

export async function splitChaptersViaService(
  baseUrl: string,
  text: string,
  customPattern?: string
): Promise<RemoteSplitResult> {
  const clean = normalizeBaseUrl(baseUrl);
  const resp = await fetch(`${clean}/api/ebook/split-chapters`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      custom_pattern: customPattern || null,
    }),
  });
  if (!resp.ok) {
    throw new Error('本地增强服务分章失败，请检查服务是否启动');
  }
  return (await resp.json()) as RemoteSplitResult;
}

export async function buildEpubViaService(
  baseUrl: string,
  book: EbookDocument,
  settings: ReaderSettings
): Promise<RemoteEpubBuildResult> {
  const clean = normalizeBaseUrl(baseUrl);
  const resp = await fetch(`${clean}/api/ebook/build-epub`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: book.metadata.title,
      author: book.metadata.author,
      language: book.metadata.language || 'zh-CN',
      publisher: book.metadata.publisher || 'SuperAI 电子书工坊',
      description: book.metadata.description || '',
      font_family: settings.fontFamily,
      font_size: settings.fontSize,
      line_height: settings.lineHeight,
      cjk_indent_em: settings.cjkIndentEm,
      chapters: book.chapters.map((ch) => ({
        title: ch.title,
        content: ch.plainText,
      })),
    }),
  });
  if (!resp.ok) {
    throw new Error('本地增强服务打包校验失败');
  }
  return (await resp.json()) as RemoteEpubBuildResult;
}

export async function syncPresetsFromService(baseUrl: string): Promise<TypographyPreset[] | null> {
  const clean = normalizeBaseUrl(baseUrl);
  if (!clean) return null;
  try {
    const resp = await fetch(`${clean}/api/presets`);
    if (!resp.ok) return null;
    const data = (await resp.json()) as { items?: TypographyPreset[] };
    return Array.isArray(data.items) ? data.items : null;
  } catch {
    return null;
  }
}
