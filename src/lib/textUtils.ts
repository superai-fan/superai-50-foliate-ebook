import DOMPurify from 'dompurify';
import type { ChapterItem, SearchHit } from '../types/ebook';

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
  });
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const cjkMatches = trimmed.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjk = trimmed.replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g, ' ');
  const latinWords = nonCjk
    .split(/\s+/)
    .filter((token) => /[A-Za-z0-9]/.test(token)).length;
  return cjkCount + latinWords;
}

export function cleanTypographyText(raw: string): { text: string; cleanedLines: number } {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const output: string[] = [];
  let cleanedLines = 0;
  let blankStreak = 0;

  for (const line of rawLines) {
    const trimmed = line.replace(/^[\t \u3000]+/, '').replace(/[\t \u3000]+$/, '');
    if (trimmed !== line) {
      cleanedLines += 1;
    }
    if (!trimmed) {
      blankStreak += 1;
      if (blankStreak <= 1 && output.length > 0) {
        output.push('');
      } else {
        cleanedLines += 1;
      }
      continue;
    }
    blankStreak = 0;
    output.push(trimmed);
  }

  while (output.length > 0 && output[output.length - 1] === '') {
    output.pop();
  }

  return { text: output.join('\n'), cleanedLines };
}

export function plainTextToHtml(text: string): string {
  const { text: cleaned } = cleanTypographyText(text);
  if (!cleaned) return '<p></p>';
  const blocks = cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  return blocks.map((para) => `<p>${escapeHtml(para)}</p>`).join('\n');
}

export function htmlToPlainText(html: string): string {
  if (!html.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';
  const blocks = root.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, blockquote, pre');
  if (blocks.length > 0) {
    const lines: string[] = [];
    blocks.forEach((node) => {
      const value = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (value) lines.push(value);
    });
    if (lines.length > 0) {
      return lines.join('\n\n');
    }
  }
  return (root.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

export const DEFAULT_CHAPTER_HEADING_REGEX =
  /^(?:第\s*[零〇一二三四五六七八九十百千万两\d]+\s*[章节卷回部篇集](?:[\s：:·—\-.].*)?|(?:Chapter|CHAPTER|Part|PART|Section)\s+\d+(?:[\s：:·—\-.].*)?|(?:序言|序章|前言|引子|楔子|导读|导言|尾声|后记|番外|结语|附录|Prologue|Epilogue|Preface)(?:[\s：:·—\-.].*)?)$/;

export function splitPlainTextIntoChapters(
  raw: string,
  fallbackTitle = '正文',
  customRegexStr?: string
): ChapterItem[] {
  const { text: cleaned } = cleanTypographyText(raw);
  if (!cleaned.trim()) {
    return [
      {
        id: generateId('ch'),
        title: fallbackTitle,
        html: '<p></p>',
        plainText: '',
        wordCount: 0,
        order: 0,
      },
    ];
  }

  let headingRegex = DEFAULT_CHAPTER_HEADING_REGEX;
  if (customRegexStr && customRegexStr.trim()) {
    try {
      headingRegex = new RegExp(customRegexStr.trim());
    } catch {
      headingRegex = DEFAULT_CHAPTER_HEADING_REGEX;
    }
  }

  const lines = cleaned.split('\n');
  const sections: { title: string; lines: string[] }[] = [];
  let current: { title: string; lines: string[] } | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && trimmed.length <= 60 && headingRegex.test(trimmed)) {
      if (current && (current.lines.some((l) => l.trim()) || sections.length > 0)) {
        sections.push(current);
      }
      current = { title: trimmed, lines: [] };
    } else {
      if (!current) {
        current = { title: fallbackTitle, lines: [] };
      }
      current.lines.push(line);
    }
  }

  if (current) {
    sections.push(current);
  }

  const validSections = sections.filter(
    (s) => s.lines.some((l) => l.trim().length > 0) || sections.length === 1
  );

  const finalSections =
    validSections.length > 0
      ? validSections
      : [{ title: fallbackTitle, lines: cleaned.split('\n') }];

  return finalSections.map((sec, idx) => {
    const bodyText = sec.lines.join('\n').trim();
    const html = sanitizeHtml(plainTextToHtml(bodyText));
    return {
      id: generateId('ch'),
      title: sec.title,
      html,
      plainText: bodyText,
      wordCount: countWords(bodyText),
      order: idx,
    };
  });
}

function renderInlineMarkdown(line: string): string {
  let out = escapeHtml(line);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

export function renderMarkdownBodyToHtml(md: string): string {
  const normalized = md.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const htmlParts: string[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let inList: 'ul' | 'ol' | null = null;

  const closeList = () => {
    if (inList) {
      htmlParts.push(`</${inList}>`);
      inList = null;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      closeList();
      if (inCodeBlock) {
        htmlParts.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    if (!trimmed) {
      closeList();
      continue;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      closeList();
      htmlParts.push('<hr />');
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      closeList();
      const level = Math.min(headingMatch[1].length + 1, 4);
      htmlParts.push(`<h${level}>${renderInlineMarkdown(headingMatch[2].trim())}</h${level}>`);
      continue;
    }

    if (trimmed.startsWith('>')) {
      closeList();
      htmlParts.push(`<blockquote><p>${renderInlineMarkdown(trimmed.replace(/^>\s?/, ''))}</p></blockquote>`);
      continue;
    }

    const ulMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (inList !== 'ul') {
        closeList();
        inList = 'ul';
        htmlParts.push('<ul>');
      }
      htmlParts.push(`<li>${renderInlineMarkdown(ulMatch[1])}</li>`);
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (inList !== 'ol') {
        closeList();
        inList = 'ol';
        htmlParts.push('<ol>');
      }
      htmlParts.push(`<li>${renderInlineMarkdown(olMatch[1])}</li>`);
      continue;
    }

    closeList();
    htmlParts.push(`<p>${renderInlineMarkdown(trimmed)}</p>`);
  }

  closeList();
  if (inCodeBlock && codeLines.length > 0) {
    htmlParts.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }

  return sanitizeHtml(htmlParts.join('\n') || '<p></p>');
}

export function markdownToChapters(raw: string, fallbackTitle = '正文'): ChapterItem[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) {
    return [
      {
        id: generateId('ch'),
        title: fallbackTitle,
        html: '<p></p>',
        plainText: '',
        wordCount: 0,
        order: 0,
      },
    ];
  }

  const lines = normalized.split('\n');
  const hasH1 = lines.some((l) => /^#\s+/.test(l.trim()));
  const splitRegex = hasH1 ? /^#\s+(.+)$/ : /^##\s+(.+)$/;

  const sections: { title: string; bodyLines: string[] }[] = [];
  let current: { title: string; bodyLines: string[] } | null = null;
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inFence = !inFence;
    }
    const match = !inFence ? trimmed.match(splitRegex) : null;
    if (match) {
      if (current && (current.bodyLines.some((b) => b.trim()) || sections.length > 0)) {
        sections.push(current);
      }
      current = { title: match[1].trim(), bodyLines: [] };
    } else {
      if (!current) {
        current = { title: fallbackTitle, bodyLines: [] };
      }
      current.bodyLines.push(line);
    }
  }
  if (current) {
    sections.push(current);
  }

  return sections.map((sec, idx) => {
    const bodyMd = sec.bodyLines.join('\n').trim();
    const html = renderMarkdownBodyToHtml(bodyMd);
    const plainText = htmlToPlainText(html) || bodyMd;
    return {
      id: generateId('ch'),
      title: sec.title,
      html,
      plainText,
      wordCount: countWords(plainText),
      order: idx,
    };
  });
}

export function searchBook(chapters: ChapterItem[], query: string): SearchHit[] {
  const q = query.trim();
  if (!q) return [];
  const lowerQ = q.toLowerCase();
  const hits: SearchHit[] = [];

  chapters.forEach((chapter, chapterIndex) => {
    const source = `${chapter.title}\n${chapter.plainText}`;
    const lowerSource = source.toLowerCase();
    let count = 0;
    let pos = lowerSource.indexOf(lowerQ);
    const firstPos = pos;

    while (pos !== -1) {
      count += 1;
      pos = lowerSource.indexOf(lowerQ, pos + lowerQ.length);
    }

    if (count > 0 && firstPos !== -1) {
      const start = Math.max(0, firstPos - 28);
      const end = Math.min(source.length, firstPos + q.length + 56);
      const prefix = start > 0 ? '…' : '';
      const suffix = end < source.length ? '…' : '';
      const snippet = `${prefix}${source.slice(start, end).replace(/\s+/g, ' ')}${suffix}`;

      hits.push({
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        chapterIndex,
        snippet,
        matchCount: count,
      });
    }
  });

  return hits;
}

export function highlightQueryInHtml(html: string, query: string): string {
  const q = query.trim();
  if (!q) return html;
  const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escapedQuery})`, 'gi');
  // Replace only outside HTML tags
  return html
    .split(/(<[^>]+>)/g)
    .map((part) => {
      if (part.startsWith('<')) return part;
      return part.replace(regex, '<mark class="ebook-search-mark">$1</mark>');
    })
    .join('');
}
