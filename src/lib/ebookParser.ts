import JSZip from 'jszip';
import type { BookFormat, BookMetadata, ChapterItem, EbookDocument } from '../types/ebook';
import {
  countWords,
  generateId,
  htmlToPlainText,
  markdownToChapters,
  sanitizeHtml,
  splitPlainTextIntoChapters,
} from './textUtils';

function normalizeZipPath(baseDir: string, relativePath: string): string {
  const cleanedRel = decodeURIComponent(relativePath.split('#')[0].split('?')[0]);
  const combined = baseDir ? `${baseDir}/${cleanedRel}` : cleanedRel;
  const parts = combined.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

function getDirName(filePath: string): string {
  const idx = filePath.lastIndexOf('/');
  return idx >= 0 ? filePath.slice(0, idx) : '';
}

function inferImageMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'image/jpeg';
}

function getFirstTagText(doc: Document, localNames: string[]): string {
  for (const name of localNames) {
    const byTag = doc.getElementsByTagName(name);
    if (byTag.length > 0 && byTag[0].textContent?.trim()) {
      return byTag[0].textContent.trim();
    }
    const shortName = name.includes(':') ? name.split(':')[1] : name;
    const byNs = doc.getElementsByTagNameNS('*', shortName);
    if (byNs.length > 0 && byNs[0].textContent?.trim()) {
      return byNs[0].textContent.trim();
    }
  }
  return '';
}

function stripExtension(name: string): string {
  return name.replace(/\.[^.]+$/, '') || '未命名书籍';
}

async function readZipEntryAsDataUrl(zip: JSZip, path: string, mime?: string): Promise<string | null> {
  const entry = zip.file(path);
  if (!entry) return null;
  const base64 = await entry.async('base64');
  const resolvedMime = mime || inferImageMime(path);
  return `data:${resolvedMime};base64,${base64}`;
}

async function parseTocTitleMap(
  zip: JSZip,
  opfDir: string,
  manifestMap: Map<string, { href: string; mediaType: string; properties: string }>
): Promise<Map<string, string>> {
  const titleMap = new Map<string, string>();
  const parser = new DOMParser();

  // Prefer EPUB 3 nav document
  let navPath: string | null = null;
  let ncxPath: string | null = null;
  manifestMap.forEach((item) => {
    if (item.properties.split(/\s+/).includes('nav')) {
      navPath = normalizeZipPath(opfDir, item.href);
    }
    if (item.mediaType === 'application/x-dtbncx+xml' || item.href.toLowerCase().endsWith('.ncx')) {
      ncxPath = normalizeZipPath(opfDir, item.href);
    }
  });

  if (navPath) {
    const navFile = zip.file(navPath);
    if (navFile) {
      const navText = await navFile.async('text');
      const navDoc = parser.parseFromString(navText, 'text/html');
      const navDir = getDirName(navPath);
      const links = navDoc.querySelectorAll('nav a[href], ol a[href]');
      links.forEach((a) => {
        const href = a.getAttribute('href');
        const label = a.textContent?.trim();
        if (href && label) {
          const full = normalizeZipPath(navDir, href);
          if (!titleMap.has(full)) {
            titleMap.set(full, label);
          }
        }
      });
    }
  }

  if (titleMap.size === 0 && ncxPath) {
    const ncxFile = zip.file(ncxPath);
    if (ncxFile) {
      const ncxText = await ncxFile.async('text');
      const ncxDoc = parser.parseFromString(ncxText, 'application/xml');
      const ncxDir = getDirName(ncxPath);
      const navPoints = Array.from(ncxDoc.getElementsByTagName('navPoint'));
      navPoints.forEach((pt) => {
        const labelEl = pt.getElementsByTagName('text')[0];
        const contentEl = pt.getElementsByTagName('content')[0];
        const label = labelEl?.textContent?.trim();
        const src = contentEl?.getAttribute('src');
        if (label && src) {
          const full = normalizeZipPath(ncxDir, src);
          if (!titleMap.has(full)) {
            titleMap.set(full, label);
          }
        }
      });
    }
  }

  return titleMap;
}

export async function parseEpubBuffer(buffer: ArrayBuffer, fileName: string): Promise<EbookDocument> {
  const zip = await JSZip.loadAsync(buffer);
  const parser = new DOMParser();

  // 1. Locate OPF via META-INF/container.xml
  let opfPath = '';
  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('text');
    const containerDoc = parser.parseFromString(containerXml, 'application/xml');
    const rootfile = containerDoc.getElementsByTagName('rootfile')[0];
    opfPath = rootfile?.getAttribute('full-path') || '';
  }

  if (!opfPath) {
    const opfCandidate = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf'));
    if (!opfCandidate) {
      throw new Error('无法识别电子书包结构：未找到内容清单文件');
    }
    opfPath = opfCandidate;
  }

  const opfFile = zip.file(opfPath);
  if (!opfFile) {
    throw new Error('电子书内容清单已损坏或缺失');
  }

  const opfDir = getDirName(opfPath);
  const opfText = await opfFile.async('text');
  const opfDoc = parser.parseFromString(opfText, 'application/xml');

  // 2. Extract metadata
  const metadata: BookMetadata = {
    title: getFirstTagText(opfDoc, ['dc:title', 'title']) || stripExtension(fileName),
    author: getFirstTagText(opfDoc, ['dc:creator', 'creator']) || '佚名',
    language: getFirstTagText(opfDoc, ['dc:language', 'language']) || 'zh-CN',
    publisher: getFirstTagText(opfDoc, ['dc:publisher', 'publisher']) || '',
    description: getFirstTagText(opfDoc, ['dc:description', 'description']) || '',
    identifier:
      getFirstTagText(opfDoc, ['dc:identifier', 'identifier']) || `urn:uuid:${generateId('book')}`,
  };

  // 3. Build manifest map
  const manifestMap = new Map<string, { href: string; mediaType: string; properties: string }>();
  const itemEls = Array.from(opfDoc.getElementsByTagName('item'));
  let coverId = '';
  const metaEls = Array.from(opfDoc.getElementsByTagName('meta'));
  metaEls.forEach((m) => {
    if (m.getAttribute('name') === 'cover' && m.getAttribute('content')) {
      coverId = m.getAttribute('content') || '';
    }
  });

  itemEls.forEach((item) => {
    const id = item.getAttribute('id') || '';
    const href = item.getAttribute('href') || '';
    const mediaType = item.getAttribute('media-type') || '';
    const properties = item.getAttribute('properties') || '';
    if (id && href) {
      manifestMap.set(id, { href, mediaType, properties });
      if (properties.split(/\s+/).includes('cover-image')) {
        coverId = id;
      }
    }
  });

  if (coverId && manifestMap.has(coverId)) {
    const coverItem = manifestMap.get(coverId)!;
    const coverFullPath = normalizeZipPath(opfDir, coverItem.href);
    const coverData = await readZipEntryAsDataUrl(zip, coverFullPath, coverItem.mediaType);
    if (coverData) {
      metadata.coverDataUrl = coverData;
    }
  }

  // 4. Parse TOC titles
  const tocTitles = await parseTocTitleMap(zip, opfDir, manifestMap);

  // 5. Read spine chapters
  const spineItemRefs = Array.from(opfDoc.getElementsByTagName('itemref'));
  const chapters: ChapterItem[] = [];

  for (let i = 0; i < spineItemRefs.length; i += 1) {
    const idref = spineItemRefs[i].getAttribute('idref') || '';
    const linear = spineItemRefs[i].getAttribute('linear');
    if (linear === 'no') continue;
    const manifestEntry = manifestMap.get(idref);
    if (!manifestEntry) continue;
    if (
      manifestEntry.properties.split(/\s+/).includes('nav') &&
      spineItemRefs.length > 1
    ) {
      continue;
    }

    const chapterPath = normalizeZipPath(opfDir, manifestEntry.href);
    const chapterFile = zip.file(chapterPath);
    if (!chapterFile) continue;

    const rawXhtml = await chapterFile.async('text');
    const htmlDoc = parser.parseFromString(rawXhtml, 'text/html');
    const chapterDir = getDirName(chapterPath);

    // Inline local images as data URLs so illustrations display cleanly offline
    const imgs = Array.from(htmlDoc.querySelectorAll('img[src]'));
    for (const img of imgs) {
      const src = img.getAttribute('src');
      if (src && !src.startsWith('data:') && !src.startsWith('http://') && !src.startsWith('https://')) {
        const imgZipPath = normalizeZipPath(chapterDir, src);
        const dataUrl = await readZipEntryAsDataUrl(zip, imgZipPath);
        if (dataUrl) {
          img.setAttribute('src', dataUrl);
        } else {
          img.remove();
        }
      }
    }

    const bodyHtml = htmlDoc.body ? htmlDoc.body.innerHTML : rawXhtml;
    const cleanHtml = sanitizeHtml(bodyHtml);
    const plainText = htmlToPlainText(cleanHtml);
    if (!plainText.trim() && !cleanHtml.includes('<img')) {
      continue;
    }

    const headingEl = htmlDoc.querySelector('h1, h2, h3');
    const titleFromToc = tocTitles.get(chapterPath);
    const titleFromDoc =
      headingEl?.textContent?.trim() || htmlDoc.querySelector('title')?.textContent?.trim();
    const resolvedTitle = titleFromToc || titleFromDoc || `第 ${chapters.length + 1} 章`;

    chapters.push({
      id: generateId('ch'),
      title: resolvedTitle,
      html: cleanHtml,
      plainText,
      wordCount: countWords(plainText),
      order: chapters.length,
    });
  }

  if (chapters.length === 0) {
    throw new Error('未能从该电子书中解析出有效章节内容');
  }

  return {
    id: generateId('book'),
    sourceFormat: 'epub',
    fileName,
    metadata,
    chapters,
    isComic: false,
    importedAt: new Date().toISOString(),
  };
}

export async function parseCbzBuffer(buffer: ArrayBuffer, fileName: string): Promise<EbookDocument> {
  const zip = await JSZip.loadAsync(buffer);
  const imageExt = /\.(jpe?g|png|webp|gif)$/i;

  const entryPaths = Object.keys(zip.files)
    .filter((name) => {
      const entry = zip.files[name];
      if (entry.dir) return false;
      if (name.startsWith('__MACOSX/') || name.split('/').some((seg) => seg.startsWith('.'))) {
        return false;
      }
      return imageExt.test(name);
    })
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  if (entryPaths.length === 0) {
    throw new Error('漫画压缩包中未检测到图片页面（支持 JPG/PNG/WebP/GIF）');
  }

  const chapters: ChapterItem[] = [];
  let coverDataUrl: string | undefined;

  for (let i = 0; i < entryPaths.length; i += 1) {
    const path = entryPaths[i];
    const dataUrl = await readZipEntryAsDataUrl(zip, path);
    if (!dataUrl) continue;
    if (!coverDataUrl) coverDataUrl = dataUrl;
    const baseName = path.split('/').pop() || `第 ${i + 1} 页`;
    chapters.push({
      id: generateId('page'),
      title: `第 ${i + 1} 页 · ${baseName}`,
      html: `<figure><img src="${dataUrl}" alt="第 ${i + 1} 页" /></figure>`,
      plainText: `漫画第 ${i + 1} 页（${baseName}）`,
      wordCount: 0,
      order: i,
      imageDataUrl: dataUrl,
    });
  }

  return {
    id: generateId('book'),
    sourceFormat: 'cbz',
    fileName,
    metadata: {
      title: stripExtension(fileName),
      author: '漫画画册',
      language: 'zh-CN',
      publisher: '',
      description: `共 ${chapters.length} 页漫画图片，支持单页与双页连看浏览。`,
      identifier: `urn:uuid:${generateId('cbz')}`,
      coverDataUrl,
    },
    chapters,
    isComic: true,
    importedAt: new Date().toISOString(),
  };
}

function decodeTextBuffer(buffer: ArrayBuffer): string {
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  const replacementCount = (utf8Text.match(/\uFFFD/g) || []).length;
  if (replacementCount > 4 && utf8Text.length > 0 && replacementCount / utf8Text.length > 0.01) {
    try {
      return new TextDecoder('gb18030', { fatal: false }).decode(buffer);
    } catch {
      return utf8Text;
    }
  }
  return utf8Text;
}

export function parsePlainTextBook(rawText: string, fileName: string): EbookDocument {
  const title = stripExtension(fileName);
  const chapters = splitPlainTextIntoChapters(rawText, title);
  const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCount, 0);

  return {
    id: generateId('book'),
    sourceFormat: 'txt',
    fileName,
    metadata: {
      title,
      author: '佚名',
      language: 'zh-CN',
      publisher: '',
      description: `由文本稿件自动分章导入，共 ${chapters.length} 章、约 ${totalWords} 字。`,
      identifier: `urn:uuid:${generateId('txt')}`,
    },
    chapters,
    isComic: false,
    importedAt: new Date().toISOString(),
  };
}

export function parseMarkdownBook(rawText: string, fileName: string): EbookDocument {
  const title = stripExtension(fileName);
  const chapters = markdownToChapters(rawText, title);
  const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCount, 0);

  return {
    id: generateId('book'),
    sourceFormat: 'md',
    fileName,
    metadata: {
      title,
      author: '佚名',
      language: 'zh-CN',
      publisher: '',
      description: `由文稿自动解析导入，共 ${chapters.length} 章、约 ${totalWords} 字。`,
      identifier: `urn:uuid:${generateId('md')}`,
    },
    chapters,
    isComic: false,
    importedAt: new Date().toISOString(),
  };
}

export function detectBookFormat(fileName: string): BookFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.epub')) return 'epub';
  if (lower.endsWith('.txt')) return 'txt';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  if (lower.endsWith('.cbz')) return 'cbz';
  return null;
}

export async function parseEbookFile(file: File): Promise<EbookDocument> {
  const format = detectBookFormat(file.name);
  if (!format) {
    throw new Error('暂不支持该文件格式，请拖入 .epub、.txt、.md 或 .cbz 文件');
  }

  const buffer = await file.arrayBuffer();
  if (format === 'epub') {
    return parseEpubBuffer(buffer, file.name);
  }
  if (format === 'cbz') {
    return parseCbzBuffer(buffer, file.name);
  }
  const text = decodeTextBuffer(buffer);
  if (format === 'md') {
    return parseMarkdownBook(text, file.name);
  }
  return parsePlainTextBook(text, file.name);
}
