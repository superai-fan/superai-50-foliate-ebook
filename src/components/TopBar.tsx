import React, { useRef } from 'react';
import {
  BookOpen,
  Download,
  FileEdit,
  FileText,
  FolderOpen,
  Settings,
} from 'lucide-react';
import type { EbookDocument, WorkspaceView } from '../types/ebook';

interface TopBarProps {
  book: EbookDocument | null;
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  onImportFile: (file: File) => void;
  onExportEpub: () => void;
  onOpenSettings: () => void;
  isExporting: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  book,
  activeView,
  onChangeView,
  onImportFile,
  onExportEpub,
  onOpenSettings,
  isExporting,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
      e.target.value = '';
    }
  };

  const navItems: Array<{ id: WorkspaceView; label: string; icon: React.ReactNode }> = [
    { id: 'reader', label: '沉浸阅读', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'editor', label: '精修编辑', icon: <FileEdit className="w-3.5 h-3.5" /> },
    { id: 'metadata', label: '书籍信息', icon: <FileText className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="h-14 shrink-0 bg-white border-b border-[#E5E7EB] px-4 flex items-center justify-between gap-4 select-none">
      {/* Left: Brand + active book badge */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="./superai-icon.svg"
            alt="SuperAI 电子书工坊"
            className="w-7 h-7 rounded-md shrink-0"
          />
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold tracking-tight text-[#0F172A]">
              SuperAI 电子书工坊
            </span>
            <span className="text-[11px] text-[#94A3B8]">
              离线阅读 · 排版精修 · 格式转换
            </span>
          </div>
        </div>

        {book && (
          <>
            <div className="h-5 w-px bg-[#E5E7EB] mx-1 shrink-0" />
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-medium text-[#0F172A] truncate max-w-[220px]">
                《{book.metadata.title}》
              </span>
              <span className="text-[11px] uppercase px-1.5 py-0.5 rounded bg-[#F9FAFB] border border-[#E5E7EB] text-[#475569] shrink-0">
                {book.sourceFormat}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Center: Workspace mode switch */}
      {book && (
        <nav
          aria-label="工作区视图"
          className="flex items-center bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-0.5 shrink-0"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Right: Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".epub,.txt,.md,.markdown,.cbz"
          onChange={handleFileChange}
          className="hidden"
          aria-label="选择本地电子书文件"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F9FAFB] transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#475569]" />
          <span>打开书籍</span>
        </button>

        {book && (
          <button
            type="button"
            disabled={isExporting}
            onClick={onExportEpub}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? '打包中…' : '导出 EPUB'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          title="偏好与服务设置"
          aria-label="打开设置"
          className="p-2 rounded-lg bg-white border border-[#E5E7EB] text-[#475569] hover:text-[#0F172A] hover:bg-[#F9FAFB] transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
