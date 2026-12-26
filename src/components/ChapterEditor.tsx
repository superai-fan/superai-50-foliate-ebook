import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Merge,
  Scissors,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { ChapterItem } from '../types/ebook';
import { cleanTypographyText, countWords } from '../lib/textUtils';

interface ChapterEditorProps {
  chapter: ChapterItem;
  hasNextChapter: boolean;
  onUpdateChapter: (chapterId: string, title: string, plainText: string) => void;
  onSplitChapterAtMarker: (chapterId: string, splitIndex: number) => void;
  onAutoResplitChapter: (chapterId: string, customRule?: string) => void;
  onMergeWithNext: (chapterId: string) => void;
}

export const ChapterEditor: React.FC<ChapterEditorProps> = ({
  chapter,
  hasNextChapter,
  onUpdateChapter,
  onSplitChapterAtMarker,
  onAutoResplitChapter,
  onMergeWithNext,
}) => {
  const [title, setTitle] = useState(chapter.title);
  const [body, setBody] = useState(chapter.plainText);
  const [customRule, setCustomRule] = useState('');
  const [showRuleInput, setShowRuleInput] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setTitle(chapter.title);
    setBody(chapter.plainText);
    setFeedback(null);
  }, [chapter.id, chapter.title, chapter.plainText]);

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    onUpdateChapter(chapter.id, nextTitle, body);
  };

  const handleBodyChange = (nextBody: string) => {
    setBody(nextBody);
    onUpdateChapter(chapter.id, title, nextBody);
  };

  const handleCleanText = () => {
    const { text, cleanedLines } = cleanTypographyText(body);
    setBody(text);
    onUpdateChapter(chapter.id, title, text);
    showTempFeedback(
      cleanedLines > 0
        ? `已完成排版整理，清理 ${cleanedLines} 处冗余空行与缩进`
        : '正文排版已十分整洁，无需额外清理'
    );
  };

  const handleSplitAtDivider = () => {
    const markerIndex = body.indexOf('\n---\n');
    if (markerIndex !== -1) {
      onSplitChapterAtMarker(chapter.id, markerIndex);
      showTempFeedback('已按 --- 分隔线拆分为两章');
      return;
    }
    const mid = Math.floor(body.length / 2);
    const nearestBreak = body.indexOf('\n', mid);
    const splitAt = nearestBreak !== -1 ? nearestBreak : mid;
    if (splitAt > 0 && splitAt < body.length - 1) {
      onSplitChapterAtMarker(chapter.id, splitAt);
      showTempFeedback('已在章节中段拆分为两个独立章节');
    } else {
      showTempFeedback('当前章节内容较短，可在欲拆分处插入独立一行 --- 后再拆分');
    }
  };

  const handleAutoResplit = () => {
    onAutoResplitChapter(chapter.id, customRule.trim() || undefined);
    showTempFeedback('已根据章节标题规则重新识别拆分');
  };

  const paragraphs = body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean).length;

  return (
    <section className="flex-1 flex flex-col bg-white min-w-0 h-full">
      {/* Toolbar */}
      <div className="shrink-0 px-6 py-3 border-b border-[#E5E7EB] bg-[#F9FAFB] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCleanText}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>智能排版整理</span>
          </button>

          <button
            type="button"
            onClick={handleSplitAtDivider}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F9FAFB]"
          >
            <Scissors className="w-3.5 h-3.5 text-[#475569]" />
            <span>拆分当前章节</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRuleInput((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F9FAFB]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#475569]" />
            <span>按标题智能分章</span>
          </button>

          <button
            type="button"
            disabled={!hasNextChapter}
            onClick={() => {
              onMergeWithNext(chapter.id);
              showTempFeedback('已与下一章合并');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F9FAFB] disabled:opacity-40"
          >
            <Merge className="w-3.5 h-3.5 text-[#475569]" />
            <span>与下一章合并</span>
          </button>
        </div>

        {feedback && (
          <div className="flex items-center gap-1 text-xs text-[#16A34A] font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{feedback}</span>
          </div>
        )}
      </div>

      {/* Optional custom split rule bar */}
      {showRuleInput && (
        <div className="shrink-0 px-6 py-2.5 bg-white border-b border-[#E5E7EB] flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#475569]">分章识别规则（留空使用内置中英文章节识别）：</span>
          <input
            type="text"
            value={customRule}
            onChange={(e) => setCustomRule(e.target.value)}
            placeholder="例如：^第[一二三四五六七八九十\\d]+章.*"
            className="flex-1 min-w-[200px] px-2.5 py-1.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
          />
          <button
            type="button"
            onClick={handleAutoResplit}
            className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-white font-medium hover:bg-[#1E293B]"
          >
            立即识别拆分
          </button>
        </div>
      )}

      {/* Editor Area */}
      <div className="flex-1 overflow-y-auto px-6 sm:px-10 py-6 flex flex-col">
        <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col gap-4">
          <div>
            <label htmlFor="chapter-title-input" className="block text-[11px] text-[#94A3B8] mb-1">
              章节标题
            </label>
            <input
              id="chapter-title-input"
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className="w-full px-3.5 py-2.5 text-lg font-semibold text-[#0F172A] bg-white border border-[#E5E7EB] rounded-xl focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          <div className="flex-1 flex flex-col min-h-[380px]">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="chapter-body-input" className="text-[11px] text-[#94A3B8]">
                章节正文（支持插入独立一行 <code className="px-1 bg-[#F9FAFB] rounded">---</code> 作为手动拆分点）
              </label>
              <span className="text-[11px] text-[#94A3B8] tabular-nums">
                {countWords(body)} 字 · {paragraphs} 段 · 实时同步
              </span>
            </div>
            <textarea
              id="chapter-body-input"
              value={body}
              onChange={(e) => handleBodyChange(e.target.value)}
              className="flex-1 w-full p-4 text-sm leading-7 text-[#0F172A] bg-[#F9FAFB]/40 border border-[#E5E7EB] rounded-xl resize-none focus:outline-none focus:bg-white focus:border-[#0F172A]"
              placeholder="在此输入或精修章节正文内容…"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
