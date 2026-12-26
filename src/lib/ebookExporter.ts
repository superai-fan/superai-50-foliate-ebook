import JSZip from 'jszip';
import type {
  AnnotationItem,
  BookmarkItem,
  EbookDocument,
  ReaderSettings,
} from '../types/ebook';
import { escapeHtml, escapeXml, sanitizeHtml } from './textUtils';

const VOID_TAGS = new Set(['br', 'hr', 'img', 'meta', 'link', 'input', 'area', 'base', 'col', 'source']);

function serializeNodeToXhtml(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeXml(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (['script', 'style', 'iframe', 'object', 'embed'].includes(tag)) {
    return '';
  }

  const attrs: string[] = [];
  for (let i = 0; i < el.attributes.length; i += 1) {
    const attr = el.attributes[i];
    const name = attr.name.toLowerCase();
    if (name.startsWith('on') || name === 'style') continue;
    if (!/^[a-z][a-z0-9:_-]*$/.test(name)) continue;
    attrs.push(` ${name}="${escapeXml(attr.value)}"`);
  }

  if (VOID_TAGS.has(tag)) {
    return `<${tag}${attrs.join('')} />`;
  }

  let inner = '';
  el.childNodes.forEach((child) => {
    inner += serializeNodeToXhtml(child);
  });
  return `<${tag}${attrs.join('')}>${inner}</${tag}>`;
}

export function htmlToStrictXhtml(html: string): string {
  const clean = sanitizeHtml(html);
  if (typeof DOMParser === 'undefined') {
    return `<p>${escapeXml(clean.replace(/<[^>]+>/g, ' '))}</p>`;
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${clean}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '<p></p>';
  let out = '';
  root.childNodes.forEach((child) => {
    out += serializeNodeToXhtml(child);
  });
  return out.trim() || '<p></p>';
}

function buildTypographyCss(settings: ReaderSettings): string {
  const fontStack =
    settings.fontFamily === 'serif'
      ? '"Songti SC", "Noto Serif SC", "Source Han Serif SC", SimSun, Georgia, serif'
      : '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
  const bg = settings.paperTheme === 'warm' ? '#FBF7EC' : '#FFFFFF';

  return `body {
  background-color: ${bg};
  color: #0F172A;
  font-family: ${fontStack};
  font-size: ${settings.fontSize}px;
  line-height: ${settings.lineHeight};
  margin: 2em auto;
  max-width: ${settings.contentWidth}px;
  padding: 0 1.25em;
}
h1, h2, h3 {
  color: #0F172A;
  font-weight: 600;
  line-height: 1.4;
  text-indent: 0;
  margin: 1.2em 0 0.6em;
}
p {
  margin: 0 0 ${settings.paragraphSpacing}px 0;
  text-indent: ${settings.cjkIndentEm}em;
  text-align: justify;
}
blockquote {
  margin: 1em 0;
  padding: 0.5em 1em;
  border-left: 3px solid #0F172A;
  color: #475569;
  text-indent: 0;
}
img {
  max-width: 100%;
  height: auto;
  display: block;
  margin: 1em auto;
}
`;
}

function parseDataUrl(dataUrl: string): { mime: string; ext: string; base64: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const base64 = match[2];
  let ext = 'jpg';
  if (mime.includes('png')) ext = 'png';
  else if (mime.includes('webp')) ext = 'webp';
  else if (mime.includes('gif')) ext = 'gif';
  else if (mime.includes('svg')) ext = 'svg';
  return { mime, ext, base64 };
}

export async function buildEpubBlob(book: EbookDocument, settings: ReaderSettings): Promise<Blob> {
  const zip = new JSZip();

  // EPUB3 requirement: mimetype must be first entry and stored uncompressed
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  // META-INF/container.xml
  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`;
  zip.file('META-INF/container.xml', containerXml);

  // Stylesheet
  zip.file('OEBPS/styles.css', buildTypographyCss(settings));

  const manifestItems: string[] = [
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />',
    '<item id="css" href="styles.css" media-type="text/css" />',
  ];
  const spineItems: string[] = [];
  const navEntries: string[] = [];

  // Optional cover image
  if (book.metadata.coverDataUrl) {
    const parsed = parseDataUrl(book.metadata.coverDataUrl);
    if (parsed) {
      const coverFile = `images/cover.${parsed.ext}`;
      zip.file(`OEBPS/${coverFile}`, parsed.base64, { base64: true });
      manifestItems.push(
        `<item id="cover-image" href="${coverFile}" media-type="${parsed.mime}" properties="cover-image" />`
      );
    }
  }

  // Chapters
  book.chapters.forEach((chapter, index) => {
    const seq = String(index + 1).padStart(3, '0');
    const fileName = `chapter-${seq}.xhtml`;
    const itemId = `ch-${seq}`;

    let bodyXhtml = '';
    if (book.isComic && chapter.imageDataUrl) {
      const parsed = parseDataUrl(chapter.imageDataUrl);
      if (parsed) {
        const imgFile = `images/page-${seq}.${parsed.ext}`;
        zip.file(`OEBPS/${imgFile}`, parsed.base64, { base64: true });
        manifestItems.push(
          `<item id="img-${seq}" href="${imgFile}" media-type="${parsed.mime}" />`
        );
        bodyXhtml = `<figure><img src="${imgFile}" alt="${escapeXml(chapter.title)}" /></figure>`;
      } else {
        bodyXhtml = `<p>${escapeXml(chapter.title)}</p>`;
      }
    } else {
      bodyXhtml = htmlToStrictXhtml(chapter.html);
    }

    const chapterXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(book.metadata.language || 'zh-CN')}">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(chapter.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
  <section>
    <h1>${escapeXml(chapter.title)}</h1>
    ${bodyXhtml}
  </section>
</body>
</html>`;

    zip.file(`OEBPS/${fileName}`, chapterXhtml);
    manifestItems.push(
      `<item id="${itemId}" href="${fileName}" media-type="application/xhtml+xml" />`
    );
    spineItems.push(`<itemref idref="${itemId}" />`);
    navEntries.push(`      <li><a href="${fileName}">${escapeXml(chapter.title)}</a></li>`);
  });

  // OEBPS/nav.xhtml
  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(book.metadata.language || 'zh-CN')}">
<head>
  <meta charset="utf-8" />
  <title>目录 - ${escapeXml(book.metadata.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>目录</h1>
    <ol>
${navEntries.join('\n')}
    </ol>
  </nav>
</body>
</html>`;
  zip.file('OEBPS/nav.xhtml', navXhtml);

  // OEBPS/content.opf
  const modifiedIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${escapeXml(book.metadata.identifier || 'urn:uuid:superai-ebook')}</dc:identifier>
    <dc:title>${escapeXml(book.metadata.title)}</dc:title>
    <dc:creator>${escapeXml(book.metadata.author || '佚名')}</dc:creator>
    <dc:language>${escapeXml(book.metadata.language || 'zh-CN')}</dc:language>
    <dc:publisher>${escapeXml(book.metadata.publisher || 'SuperAI 电子书工坊')}</dc:publisher>
    <dc:description>${escapeXml(book.metadata.description || '')}</dc:description>
    <meta property="dcterms:modified">${modifiedIso}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine>
    ${spineItems.join('\n    ')}
  </spine>
</package>`;
  zip.file('OEBPS/content.opf', contentOpf);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/epub+zip',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export function buildStandaloneHtml(book: EbookDocument, settings: ReaderSettings): string {
  const tocItems = book.chapters
    .map((ch, idx) => `<li><a href="#chapter-${idx + 1}">${escapeHtml(ch.title)}</a></li>`)
    .join('\n');

  const bodySections = book.chapters
    .map(
      (ch, idx) => `<section id="chapter-${idx + 1}" style="margin-bottom:3em;">
  <h1>${escapeHtml(ch.title)}</h1>
  ${sanitizeHtml(ch.html)}
</section>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(book.metadata.language || 'zh-CN')}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(book.metadata.title)}</title>
  <style>
${buildTypographyCss(settings)}
.book-header { border-bottom: 1px solid #E5E7EB; padding-bottom: 1.5em; margin-bottom: 2em; }
.book-meta { color: #475569; font-size: 0.9em; text-indent: 0; }
.book-toc { background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 1.2em 1.5em; margin-bottom: 2.5em; }
.book-toc a { color: #0F172A; text-decoration: none; }
.book-toc a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <header class="book-header">
    <h1>${escapeHtml(book.metadata.title)}</h1>
    <p class="book-meta">作者：${escapeHtml(book.metadata.author || '佚名')}</p>
    ${book.metadata.description ? `<p class="book-meta">${escapeHtml(book.metadata.description)}</p>` : ''}
  </header>
  <nav class="book-toc">
    <h2>目录</h2>
    <ol>${tocItems}</ol>
  </nav>
  <main>
${bodySections}
  </main>
</body>
</html>`;
}

export function buildMarkdownExport(book: EbookDocument): string {
  const lines: string[] = [
    '---',
    `title: ${book.metadata.title}`,
    `author: ${book.metadata.author}`,
    `language: ${book.metadata.language}`,
    ...(book.metadata.publisher ? [`publisher: ${book.metadata.publisher}`] : []),
    '---',
    '',
  ];

  if (book.metadata.description) {
    lines.push(`> ${book.metadata.description}`, '');
  }

  book.chapters.forEach((ch) => {
    lines.push(`# ${ch.title}`, '', ch.plainText.trim(), '');
  });

  return lines.join('\n').trim() + '\n';
}

export function buildPlainTextExport(book: EbookDocument): string {
  const lines: string[] = [
    `《${book.metadata.title}》`,
    `作者：${book.metadata.author || '佚名'}`,
  ];
  if (book.metadata.description) {
    lines.push(`简介：${book.metadata.description}`);
  }
  lines.push('', '====================================', '');

  book.chapters.forEach((ch) => {
    lines.push(ch.title, '', ch.plainText.trim(), '', '------------------------------------', '');
  });

  return lines.join('\n').trim() + '\n';
}

export function buildAnnotationsExport(
  book: EbookDocument,
  bookmarks: BookmarkItem[],
  annotations: AnnotationItem[],
  format: 'md' | 'txt'
): string {
  if (format === 'md') {
    const lines: string[] = [
      `# 《${book.metadata.title}》阅读笔记与批注`,
      '',
      `- 作者：${book.metadata.author || '佚名'}`,
      `- 导出时间：${new Date().toLocaleString('zh-CN')}`,
      `- 书签数：${bookmarks.length} · 批注数：${annotations.length}`,
      '',
    ];

    if (annotations.length > 0) {
      lines.push('## 划线批注', '');
      annotations.forEach((ann, i) => {
        lines.push(`### ${i + 1}. ${ann.chapterTitle}`);
        lines.push(`> ${ann.quote}`);
        if (ann.note.trim()) {
          lines.push('', `**想法**：${ann.note.trim()}`);
        }
        lines.push('', `<sub>记录于 ${ann.createdAt}</sub>`, '');
      });
    }

    if (bookmarks.length > 0) {
      lines.push('## 书签目录', '');
      bookmarks.forEach((bm, i) => {
        lines.push(`${i + 1}. **${bm.chapterTitle}** — ${bm.excerpt}（${bm.createdAt}）`);
      });
      lines.push('');
    }

    return lines.join('\n');
  }

  const lines: string[] = [
    `《${book.metadata.title}》阅读笔记与批注`,
    `作者：${book.metadata.author || '佚名'}`,
    `书签数：${bookmarks.length} | 批注数：${annotations.length}`,
    '====================================',
    '',
  ];

  if (annotations.length > 0) {
    lines.push('【划线批注】', '');
    annotations.forEach((ann, i) => {
      lines.push(`${i + 1}. [${ann.chapterTitle}]`);
      lines.push(`   摘录：${ann.quote}`);
      if (ann.note.trim()) {
        lines.push(`   批注：${ann.note.trim()}`);
      }
      lines.push('');
    });
  }

  if (bookmarks.length > 0) {
    lines.push('【书签列表】', '');
    bookmarks.forEach((bm, i) => {
      lines.push(`${i + 1}. ${bm.chapterTitle} — ${bm.excerpt}`);
    });
  }

  return lines.join('\n').trim() + '\n';
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'SuperAI电子书';
}

export function triggerFileDownload(
  content: Blob | string,
  fileName: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
