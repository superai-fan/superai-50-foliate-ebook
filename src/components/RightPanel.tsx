import React, { useState } from 'react';
import {
  BookDown,
  Check,
  CheckCircle2,
  FileCode,
  FileText,
  NotebookPen,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ReaderSettings, TypographyPreset } from '../types/ebook';

interface RightPanelProps {
  presets: TypographyPreset[];
  activePresetId: string | null;
  currentSettings: ReaderSettings;
  onApplyPreset: (preset: TypographyPreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onExportEpub: () => void;
  onExportHtml: () => void;
  onExportMarkdown: () => void;
  onExportTxt: () => void;
  onExportNotes: (format: 'md' | 'txt') => void;
  notesCount: number;
  isExporting: boolean;
  lastExportMessage: string | null;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  presets,
  activePresetId,
  currentSettings,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  onExportEpub,
  onExportHtml,
  onExportMarkdown,
  onExportTxt,
  onExportNotes,
  notesCount,
  isExporting,
  lastExportMessage,
}) => {
  const [presetName, setPresetName] = useState('');
  const [addingPreset, setAddingPreset] = useState(false);

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    onSavePreset(presetName.trim());
    setPresetName('');
    setAddingPreset(false);
  };

  return (
    <aside className="hidden lg:flex w-[288px] shrink-0 bg-[#F9FAFB] border-l border-[#E5E7EB] flex-col h-full select-none">
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Export Center */}
        <div>
          <h3 className="text-xs font-semibold text-[#0F172A] mb-2.5">打包与导出中心</h3>

          <button
            type="button"
            disabled={isExporting}
            onClick={onExportEpub}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-50 transition-colors"
          >
            <BookDown className="w-4 h-4" />
            <span>{isExporting ? '正在生成标准 EPUB…' : '打包导出标准 EPUB 电子书'}</span>
          </button>

          <p className="text-[11px] text-[#94A3B8] mt-1.5 leading-relaxed">
            包含规范目录、书籍元数据、排版样式表与章节正文，可直接导入主流阅读器
          </p>

          <div className="grid grid-cols-3 gap-2 mt-3">
            <button
              type="button"
              onClick={onExportHtml}
              className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#0F172A] transition-colors"
            >
              <FileCode className="w-3.5 h-3.5 text-[#0F172A]" />
              <span className="text-[11px] font-medium text-[#0F172A]">HTML</span>
            </button>
            <button
              type="button"
              onClick={onExportMarkdown}
              className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#0F172A] transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#0F172A]" />
              <span className="text-[11px] font-medium text-[#0F172A]">Markdown</span>
            </button>
            <button
              type="button"
              onClick={onExportTxt}
              className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#0F172A] transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#475569]" />
              <span className="text-[11px] font-medium text-[#0F172A]">TXT</span>
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onExportNotes('md')}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-[11px] font-medium bg-white border border-[#E5E7EB] text-[#0F172A] hover:border-[#0F172A] transition-colors"
            >
              <NotebookPen className="w-3.5 h-3.5 text-[#475569]" />
              <span>导出批注笔记 ({notesCount})</span>
            </button>
          </div>

          {lastExportMessage && (
            <div className="mt-3 p-2.5 rounded-lg bg-white border border-[#16A34A]/30 flex items-start gap-2 text-[11px] text-[#16A34A]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{lastExportMessage}</span>
            </div>
          )}
        </div>

        <hr className="border-[#E5E7EB]" />

        {/* Typography Presets */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-[#0F172A]">排版方案预设</h3>
            <button
              type="button"
              onClick={() => setAddingPreset((v) => !v)}
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#475569] hover:text-[#0F172A]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>存为方案</span>
            </button>
          </div>

          {addingPreset && (
            <form
              onSubmit={handleSavePreset}
              className="mb-3 p-2.5 rounded-lg bg-white border border-[#E5E7EB] space-y-2"
            >
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="输入新方案名称，例如：深夜大字护眼"
                className="w-full px-2.5 py-1.5 text-xs bg-[#F9FAFB] border border-[#E5E7EB] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setAddingPreset(false)}
                  className="px-2 py-1 text-[11px] text-[#475569]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0F172A] text-white"
                >
                  保存
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {presets.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <div
                  key={preset.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    isActive
                      ? 'bg-white border-[#0F172A]'
                      : 'bg-white border-[#E5E7EB] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onApplyPreset(preset)}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-[#0F172A] truncate">
                          {preset.name}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-[#0F172A] text-white">
                            <Check className="w-2.5 h-2.5" />
                            当前
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#475569] mt-1 leading-relaxed">
                        {preset.description}
                      </p>
                    </button>
                    {!preset.builtIn && (
                      <button
                        type="button"
                        aria-label="删除排版方案"
                        onClick={() => onDeletePreset(preset.id)}
                        className="p-1 text-[#94A3B8] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Current Typography Summary */}
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 text-[11px] text-[#475569] space-y-1">
          <div className="font-semibold text-[#0F172A] mb-1">当前版式参数</div>
          <div className="flex justify-between">
            <span>字体与字号</span>
            <span className="text-[#0F172A]">
              {currentSettings.fontFamily === 'serif' ? '宋体' : '黑体'} · {currentSettings.fontSize}px
            </span>
          </div>
          <div className="flex justify-between">
            <span>行距 / 段距</span>
            <span className="text-[#0F172A]">
              {currentSettings.lineHeight} / {currentSettings.paragraphSpacing}px
            </span>
          </div>
          <div className="flex justify-between">
            <span>阅读纸张与分栏</span>
            <span className="text-[#0F172A]">
              {currentSettings.paperTheme === 'warm' ? '护眼米黄' : '纸白'} ·{' '}
              {currentSettings.layoutMode === 'double' ? '双栏' : '单栏'}
            </span>
          </div>
        </div>
      </div>

      {/* Subtle Attribution Footer */}
      <div className="px-4 py-2.5 border-t border-[#E5E7EB] bg-white text-[10px] text-[#94A3B8] text-center">
        Powered by foliate-js (MIT) · SuperAI 电子书工坊
      </div>
    </aside>
  );
};
