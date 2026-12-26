import React, { useRef, useState } from 'react';
import {
  BookOpen,
  FileCode2,
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';

interface EmptyStateProps {
  onImportFile: (file: File) => void;
  onLoadSample: () => void;
  isLoading: boolean;
  errorMessage: string | null;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  onImportFile,
  onLoadSample,
  isLoading,
  errorMessage,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onImportFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
      e.target.value = '';
    }
  };

  const formats = [
    {
      icon: <BookOpen className="w-4 h-4 text-[#0F172A]" />,
      title: 'EPUB 电子书',
      desc: '完整解析目录、元数据、插图与正文结构',
    },
    {
      icon: <FileText className="w-4 h-4 text-[#0F172A]" />,
      title: 'TXT 长文本',
      desc: '智能识别“第X章 / Chapter”自动切分目录',
    },
    {
      icon: <FileCode2 className="w-4 h-4 text-[#0F172A]" />,
      title: 'Markdown 文稿',
      desc: '按标题层级生成章节并精修排版样式',
    },
    {
      icon: <ImageIcon className="w-4 h-4 text-[#0F172A]" />,
      title: 'CBZ 漫画画册',
      desc: '自然排序图片页，支持单页与双页连看',
    },
  ];

  return (
    <main className="flex-1 bg-white overflow-y-auto flex items-center justify-center p-8">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F9FAFB] border border-[#E5E7EB] text-xs text-[#475569] mb-4">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
            <span>纯本地离线处理 · 个人藏书与自制文稿安全无忧</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] mb-2">
            开始你的数字阅读与电子书精修之旅
          </h1>
          <p className="text-sm text-[#475569]">
            拖入本地电子书、文稿或漫画压缩包，即刻沉浸阅读、整理分章并一键导出标准 EPUB 电子书
          </p>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-10 text-center transition-all ${
            isDragging
              ? 'border-[#0F172A] bg-[#F9FAFB]'
              : 'border-[#E5E7EB] bg-[#F9FAFB]/70 hover:border-[#94A3B8]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".epub,.txt,.md,.markdown,.cbz"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="w-12 h-12 rounded-xl bg-white border border-[#E5E7EB] mx-auto mb-4 flex items-center justify-center">
            <Upload className="w-5 h-5 text-[#0F172A]" />
          </div>

          <p className="text-base font-medium text-[#0F172A] mb-1">
            {isLoading ? '正在解析电子书内容…' : '将电子书文件拖拽至此处'}
          </p>
          <p className="text-xs text-[#94A3B8] mb-6">
            支持 .epub · .txt · .md · .cbz 格式，完全在本地浏览器内解析
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-50 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>选择本地文件</span>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F9FAFB] disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#475569]" />
              <span>载入示例电子书</span>
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
            >
              {errorMessage}
            </div>
          )}
        </div>

        {/* Supported Formats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          {formats.map((item) => (
            <div
              key={item.title}
              className="p-3.5 rounded-xl bg-white border border-[#E5E7EB]"
            >
              <div className="mb-2">{item.icon}</div>
              <div className="text-xs font-semibold text-[#0F172A] mb-1">{item.title}</div>
              <div className="text-[11px] leading-relaxed text-[#475569]">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
};
