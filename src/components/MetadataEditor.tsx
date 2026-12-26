import React, { useRef, useState } from 'react';
import { CheckCircle2, ImagePlus, RotateCcw } from 'lucide-react';
import type { BookMetadata } from '../types/ebook';

interface MetadataEditorProps {
  metadata: BookMetadata;
  chapterCount: number;
  totalWords: number;
  onUpdateMetadata: (patch: Partial<BookMetadata>) => void;
}

export const MetadataEditor: React.FC<MetadataEditorProps> = ({
  metadata,
  chapterCount,
  totalWords,
  onUpdateMetadata,
}) => {
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleFieldChange = (patch: Partial<BookMetadata>) => {
    onUpdateMetadata(patch);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleFieldChange({ coverDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <section className="flex-1 overflow-y-auto bg-white p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">书籍信息与封面设置</h2>
            <p className="text-xs text-[#475569] mt-0.5">
              修改后的元数据会直接写入导出的 EPUB 电子书与 HTML 书稿中
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>已自动更新</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8">
          {/* Cover Preview */}
          <div className="space-y-3">
            <div className="aspect-[3/4] w-full rounded-xl border border-[#E5E7EB] overflow-hidden bg-[#F9FAFB] flex flex-col justify-between shadow-sm">
              {metadata.coverDataUrl ? (
                <img
                  src={metadata.coverDataUrl}
                  alt={metadata.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="h-full p-6 flex flex-col justify-between bg-white">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-1 bg-[#0F172A] rounded-full" />
                    <span className="text-[10px] tracking-widest text-[#94A3B8] uppercase">
                      EPUB 3
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[#0F172A] leading-snug break-words">
                      {metadata.title || '未命名书籍'}
                    </h3>
                    <p className="text-xs text-[#475569] mt-2">
                      {metadata.author || '佚名'}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#E5E7EB] text-[10px] text-[#94A3B8]">
                    {metadata.publisher || 'SuperAI 电子书工坊'}
                  </div>
                </div>
              )}
            </div>

            <input
              ref={coverInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleCoverUpload}
              className="hidden"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-[#0F172A] text-white hover:bg-[#1E293B]"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>上传封面</span>
              </button>
              {metadata.coverDataUrl && (
                <button
                  type="button"
                  title="恢复简约文字封面"
                  onClick={() => handleFieldChange({ coverDataUrl: undefined })}
                  className="p-2 rounded-lg bg-white border border-[#E5E7EB] text-[#475569] hover:text-[#0F172A]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-3 text-xs space-y-1.5">
              <div className="flex justify-between text-[#475569]">
                <span>章节总数</span>
                <span className="font-medium text-[#0F172A]">{chapterCount}</span>
              </div>
              <div className="flex justify-between text-[#475569]">
                <span>全书字数</span>
                <span className="font-medium text-[#0F172A]">
                  {totalWords.toLocaleString('zh-CN')}
                </span>
              </div>
            </div>
          </div>

          {/* Metadata Form */}
          <div className="space-y-4">
            <div>
              <label htmlFor="meta-title" className="block text-xs font-medium text-[#475569] mb-1">
                书名
              </label>
              <input
                id="meta-title"
                type="text"
                value={metadata.title}
                onChange={(e) => handleFieldChange({ title: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="meta-author"
                  className="block text-xs font-medium text-[#475569] mb-1"
                >
                  作者
                </label>
                <input
                  id="meta-author"
                  type="text"
                  value={metadata.author}
                  onChange={(e) => handleFieldChange({ author: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label
                  htmlFor="meta-language"
                  className="block text-xs font-medium text-[#475569] mb-1"
                >
                  语言
                </label>
                <select
                  id="meta-language"
                  value={metadata.language}
                  onChange={(e) => handleFieldChange({ language: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                >
                  <option value="zh-CN">简体中文 (zh-CN)</option>
                  <option value="zh-TW">繁体中文 (zh-TW)</option>
                  <option value="en">English (en)</option>
                  <option value="ja">日本語 (ja)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="meta-publisher"
                  className="block text-xs font-medium text-[#475569] mb-1"
                >
                  出版方 / 出品方
                </label>
                <input
                  id="meta-publisher"
                  type="text"
                  value={metadata.publisher}
                  onChange={(e) => handleFieldChange({ publisher: e.target.value })}
                  placeholder="例如：个人独立出版"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label
                  htmlFor="meta-identifier"
                  className="block text-xs font-medium text-[#475569] mb-1"
                >
                  书籍唯一标识
                </label>
                <input
                  id="meta-identifier"
                  type="text"
                  value={metadata.identifier}
                  onChange={(e) => handleFieldChange({ identifier: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="meta-description"
                className="block text-xs font-medium text-[#475569] mb-1"
              >
                内容简介
              </label>
              <textarea
                id="meta-description"
                rows={4}
                value={metadata.description}
                onChange={(e) => handleFieldChange({ description: e.target.value })}
                placeholder="填写本书内容提要或导读说明…"
                className="w-full px-3.5 py-2.5 text-sm leading-relaxed bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
