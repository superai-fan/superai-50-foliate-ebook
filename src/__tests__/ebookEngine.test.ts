import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import {
  cleanTypographyText,
  markdownToChapters,
  searchBook,
  splitPlainTextIntoChapters,
} from '../lib/textUtils';
import {
  parseCbzBuffer,
  parseEpubBuffer,
  parsePlainTextBook,
} from '../lib/ebookParser';
import {
  buildAnnotationsExport,
  buildEpubBlob,
  buildMarkdownExport,
  buildPlainTextExport,
  buildStandaloneHtml,
} from '../lib/ebookExporter';
import { createSampleEbook } from '../data/sampleBook';
import { DEFAULT_READER_SETTINGS } from '../types/ebook';

describe('Ebook text processing & chapter splitting', () => {
  it('cleans extra blank lines and indentation accurately', () => {
    const raw = '   \u3000第一段文字   \r\n\r\n\r\n\t第二段文字  \n\n';
    const { text, cleanedLines } = cleanTypographyText(raw);
    expect(text).toBe('第一段文字\n\n第二段文字');
    expect(cleanedLines).toBeGreaterThan(0);
  });

  it('splits Chinese and English chapters from raw TXT', () => {
    const raw = [
      '序言',
      '这是序言内容。',
      '',
      '第一章 起步',
      '第一章的第一段。',
      '第一章的第二段。',
      '',
      'Chapter 2 Refinement',
      'Second chapter content here.',
    ].join('\n');

    const chapters = splitPlainTextIntoChapters(raw);
    expect(chapters).toHaveLength(3);
    expect(chapters[0].title).toBe('序言');
    expect(chapters[1].title).toBe('第一章 起步');
    expect(chapters[2].title).toBe('Chapter 2 Refinement');
    expect(chapters[1].wordCount).toBeGreaterThan(0);
  });

  it('splits Markdown document by top headings and renders sanitized HTML', () => {
    const md = '# 标题一\n\n正文 **加粗** 内容\n\n<script>alert(1)</script>\n\n# 标题二\n\n- 列表项一\n- 列表项二';
    const chapters = markdownToChapters(md);
    expect(chapters).toHaveLength(2);
    expect(chapters[0].html).toContain('<strong>加粗</strong>');
    expect(chapters[0].html).not.toContain('<script>');
    expect(chapters[1].html).toContain('<ul>');
  });

  it('searches across chapters and returns match counts', () => {
    const book = createSampleEbook();
    const hits = searchBook(book.chapters, '排版');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].matchCount).toBeGreaterThan(0);
  });
});

describe('EPUB3 round-trip export & offline parser', () => {
  it('generates a compliant EPUB3 package and parses it back cleanly', async () => {
    const sample = createSampleEbook();
    const epubBlob = await buildEpubBlob(sample, DEFAULT_READER_SETTINGS);
    expect(epubBlob.size).toBeGreaterThan(1000);

    // Inspect ZIP entries directly (FileReader works across jsdom & real browsers)
    const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(epubBlob);
    });
    const zip = await JSZip.loadAsync(arrayBuffer);

    expect(zip.file('mimetype')).not.toBeNull();
    expect(await zip.file('mimetype')!.async('text')).toBe('application/epub+zip');
    expect(zip.file('META-INF/container.xml')).not.toBeNull();
    expect(zip.file('OEBPS/content.opf')).not.toBeNull();
    expect(zip.file('OEBPS/nav.xhtml')).not.toBeNull();
    expect(zip.file('OEBPS/styles.css')).not.toBeNull();
    expect(zip.file('OEBPS/chapter-001.xhtml')).not.toBeNull();

    // Round-trip parse with our offline EPUB parser
    const parsed = await parseEpubBuffer(arrayBuffer, 'roundtrip.epub');
    expect(parsed.sourceFormat).toBe('epub');
    expect(parsed.metadata.title).toBe(sample.metadata.title);
    expect(parsed.metadata.author).toBe(sample.metadata.author);
    expect(parsed.chapters).toHaveLength(sample.chapters.length);
    expect(parsed.chapters[0].title).toBe(sample.chapters[0].title);
  });

  it('parses CBZ comic archive in natural page order', async () => {
    const zip = new JSZip();
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    zip.file('page_10.png', tinyPngBase64, { base64: true });
    zip.file('page_2.png', tinyPngBase64, { base64: true });
    zip.file('page_1.png', tinyPngBase64, { base64: true });

    const buf = await zip.generateAsync({ type: 'arraybuffer' });
    const comic = await parseCbzBuffer(buf, '测试漫画.cbz');
    expect(comic.isComic).toBe(true);
    expect(comic.chapters).toHaveLength(3);
    expect(comic.chapters[0].title).toContain('page_1.png');
    expect(comic.chapters[1].title).toContain('page_2.png');
    expect(comic.chapters[2].title).toContain('page_10.png');
  });

  it('exports HTML, Markdown, TXT and Annotations cleanly', () => {
    const txtBook = parsePlainTextBook('第一章 问好\n\n你好世界。', '问好.txt');
    const html = buildStandaloneHtml(txtBook, DEFAULT_READER_SETTINGS);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('第一章 问好');

    const md = buildMarkdownExport(txtBook);
    expect(md).toContain('# 第一章 问好');

    const plain = buildPlainTextExport(txtBook);
    expect(plain).toContain('《问好》');

    const notes = buildAnnotationsExport(
      txtBook,
      [
        {
          id: 'bm-1',
          chapterId: txtBook.chapters[0].id,
          chapterTitle: '第一章 问好',
          excerpt: '你好世界。',
          createdAt: '10:00',
        },
      ],
      [
        {
          id: 'ann-1',
          chapterId: txtBook.chapters[0].id,
          chapterTitle: '第一章 问好',
          quote: '你好世界。',
          note: '开篇点题',
          tone: 'ink',
          createdAt: '10:01',
        },
      ],
      'md'
    );
    expect(notes).toContain('开篇点题');
    expect(notes).toContain('你好世界。');
  });
});
