import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Download,
  ListTree,
  Merge,
  MessageSquareText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnnotationItem,
  BookmarkItem,
  EbookDocument,
  SearchHit,
  SidebarTab,
} from '../types/ebook';

interface LeftSidebarProps {
  book: EbookDocument;
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  activeChapterId: string;
  onSelectChapter: (chapterId: string) => void;
  onAddChapter: () => void;
  onDeleteChapter: (chapterId: string) => void;
  onMoveChapter: (chapterId: string, direction: 'up' | 'down') => void;
  onMergeChapterWithNext: (chapterId: string) => void;
  onCloseBook: () => void;
  bookmarks: BookmarkItem[];
  onAddBookmark: () => void;
  onDeleteBookmark: (id: string) => void;
  annotations: AnnotationItem[];
  onDeleteAnnotation: (id: string) => void;
  onExportNotes: () => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchHits: SearchHit[];
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  book,
  activeTab,
  onChangeTab,
  activeChapterId,
  onSelectChapter,
  onAddChapter,
  onDeleteChapter,
  onMoveChapter,
  onMergeChapterWithNext,
  onCloseBook,
  bookmarks,
  onAddBookmark,
  onDeleteBookmark,
  annotations,
  onDeleteAnnotation,
  onExportNotes,
  searchQuery,
  onSearchQueryChange,
  searchHits,
}) => {
  const totalWords = book.chapters.reduce((sum, ch) => sum + ch.wordCount, 0);

  const tabs: Array<{ id: SidebarTab; label: string; count?: number; icon: React.ReactNode }> = [
    { id: 'toc', label: '目录', count: book.chapters.length, icon: <ListTree className="w-3.5 h-3.5" /> },
    { id: 'bookmarks', label: '书签', count: bookmarks.length, icon: <Bookmark className="w-3.5 h-3.5" /> },
    { id: 'annotations', label: '批注', count: annotations.length, icon: <MessageSquareText className="w-3.5 h-3.5" /> },
    { id: 'search', label: '检索', icon: <Search className="w-3.5 h-3.5" /> },
  ];

  const toneBorder: Record<AnnotationItem['tone'], string> = {
    ink: 'border-l-[#0F172A]',
    amber: 'border-l-amber-500',
    emerald: 'border-l-[#16A34A]',
  };

  return (
    <aside className="w-[292px] shrink-0 bg-[#F9FAFB] border-r border-[#E5E7EB] flex flex-col h-full select-none">
      {/* Tab bar */}
      <div className="grid grid-cols-4 border-b border-[#E5E7EB] bg-white p-1 gap-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-md text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F9FAFB]'
              }`}
            >
              <div className="flex items-center gap-1">
                {tab.icon}
                <span>{tab.label}</span>
              </div>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`text-[10px] mt-0.5 ${
                    active ? 'text-white/80' : 'text-[#94A3B8]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'toc' && (
          <div className="p-3">
            <div className="flex items-center justify-between text-[11px] text-[#475569] px-1 mb-2">
              <span>共 {book.chapters.length} {book.isComic ? '页' : '章'}</span>
              {!book.isComic && <span>约 {totalWords.toLocaleString('zh-CN')} 字</span>}
            </div>

            <div className="space-y-1">
              {book.chapters.map((chapter, idx) => {
                const isActive = chapter.id === activeChapterId;
                return (
                  <div
                    key={chapter.id}
                    className={`group rounded-lg border transition-colors ${
                      isActive
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-[#E5E7EB] text-[#0F172A] hover:border-[#94A3B8]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectChapter(chapter.id)}
                      className="w-full text-left px-3 py-2 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate">{chapter.title}</div>
                        {!book.isComic && (
                          <div
                            className={`text-[11px] mt-0.5 ${
                              isActive ? 'text-white/70' : 'text-[#94A3B8]'
                            }`}
                          >
                            {chapter.wordCount} 字
                          </div>
                        )}
                      </div>
                      <span
                        className={`text-[10px] tabular-nums shrink-0 mt-0.5 ${
                          isActive ? 'text-white/60' : 'text-[#94A3B8]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </button>

                    {!book.isComic && (
                      <div
                        className={`px-2 pb-1.5 pt-0.5 flex items-center justify-end gap-1 border-t ${
                          isActive
                            ? 'border-white/15 text-white/80'
                            : 'border-[#F1F5F9] text-[#475569] hidden group-hover:flex'
                        }`}
                      >
                        <button
                          type="button"
                          title="上移章节"
                          disabled={idx === 0}
                          onClick={() => onMoveChapter(chapter.id, 'up')}
                          className="p-1 rounded hover:bg-black/10 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="下移章节"
                          disabled={idx === book.chapters.length - 1}
                          onClick={() => onMoveChapter(chapter.id, 'down')}
                          className="p-1 rounded hover:bg-black/10 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="与下一章合并"
                          disabled={idx === book.chapters.length - 1}
                          onClick={() => onMergeChapterWithNext(chapter.id)}
                          className="p-1 rounded hover:bg-black/10 disabled:opacity-30"
                        >
                          <Merge className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="删除章节"
                          disabled={book.chapters.length <= 1}
                          onClick={() => onDeleteChapter(chapter.id)}
                          className="p-1 rounded hover:bg-red-500/20 disabled:opacity-30"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'bookmarks' && (
          <div className="p-3 space-y-2.5">
            <button
              type="button"
              onClick={onAddBookmark}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>将当前章节加入书签</span>
            </button>

            {bookmarks.length === 0 ? (
              <div className="text-center py-10 px-4">
                <p className="text-xs text-[#475569] mb-1">暂无书签记录</p>
                <p className="text-[11px] text-[#94A3B8]">
                  阅读时点击上方按钮可随时记录当前章节位置
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="bg-white border border-[#E5E7EB] rounded-lg p-3 hover:border-[#94A3B8] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectChapter(bm.chapterId)}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="text-xs font-medium text-[#0F172A] truncate">
                          {bm.chapterTitle}
                        </div>
                        <p className="text-[11px] text-[#475569] line-clamp-2 mt-1">
                          {bm.excerpt}
                        </p>
                        <div className="text-[10px] text-[#94A3B8] mt-1.5">{bm.createdAt}</div>
                      </button>
                      <button
                        type="button"
                        aria-label="删除书签"
                        onClick={() => onDeleteBookmark(bm.id)}
                        className="p-1 text-[#94A3B8] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'annotations' && (
          <div className="p-3 space-y-2.5">
            {annotations.length > 0 && (
              <button
                type="button"
                onClick={onExportNotes}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F9FAFB] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出全部批注笔记</span>
              </button>
            )}

            {annotations.length === 0 ? (
              <div className="text-center py-10 px-4">
                <p className="text-xs text-[#475569] mb-1">暂无划线批注</p>
                <p className="text-[11px] text-[#94A3B8]">
                  在阅读区选中句子或点击工具栏“划线批注”即可记录想法
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {annotations.map((ann) => (
                  <div
                    key={ann.id}
                    className={`bg-white border border-[#E5E7EB] border-l-[3px] ${toneBorder[ann.tone]} rounded-lg p-3`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectChapter(ann.chapterId)}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="text-[11px] font-medium text-[#94A3B8] truncate">
                          {ann.chapterTitle}
                        </div>
                        <blockquote className="text-xs text-[#0F172A] mt-1 leading-relaxed">
                          “{ann.quote}”
                        </blockquote>
                        {ann.note && (
                          <p className="text-[11px] text-[#475569] mt-1.5 bg-[#F9FAFB] rounded px-2 py-1">
                            {ann.note}
                          </p>
                        )}
                        <div className="text-[10px] text-[#94A3B8] mt-1.5">{ann.createdAt}</div>
                      </button>
                      <button
                        type="button"
                        aria-label="删除批注"
                        onClick={() => onDeleteAnnotation(ann.id)}
                        className="p-1 text-[#94A3B8] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'search' && (
          <div className="p-3 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                placeholder="输入全书关键词检索…"
                aria-label="全书关键词检索"
                className="w-full pl-8 pr-7 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => onSearchQueryChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchQuery.trim() ? (
              searchHits.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#94A3B8]">
                  未在全书中找到匹配内容
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-[11px] text-[#475569] px-1">
                    在 {searchHits.length} 个章节中找到匹配
                  </div>
                  {searchHits.map((hit) => (
                    <button
                      key={hit.chapterId}
                      type="button"
                      onClick={() => onSelectChapter(hit.chapterId)}
                      className="w-full text-left bg-white border border-[#E5E7EB] rounded-lg p-2.5 hover:border-[#0F172A] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-medium text-[#0F172A] truncate">
                          {hit.chapterTitle}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F9FAFB] border border-[#E5E7EB] text-[#475569] shrink-0">
                          {hit.matchCount} 处
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] leading-relaxed line-clamp-3">
                        {hit.snippet}
                      </p>
                    </button>
                  ))}
                </div>
              )
            ) : (
              <div className="text-center py-8 px-4 text-[11px] text-[#94A3B8]">
                支持按人名、术语或片段瞬间检索全书章节并高亮定位
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom footer actions */}
      <div className="p-2.5 border-t border-[#E5E7EB] bg-white flex items-center gap-2">
        {!book.isComic && (
          <button
            type="button"
            onClick={onAddChapter}
            className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg text-xs font-medium bg-[#F9FAFB] border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增章节</span>
          </button>
        )}
        <button
          type="button"
          onClick={onCloseBook}
          className="px-2.5 py-1.5 rounded-lg text-xs text-[#475569] hover:text-[#0F172A] hover:bg-[#F9FAFB] border border-transparent hover:border-[#E5E7EB] transition-colors"
        >
          关闭书籍
        </button>
      </div>
    </aside>
  );
};
