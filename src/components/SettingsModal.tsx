import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Server, X } from 'lucide-react';
import type { AppSettings } from '../types/ebook';
import { checkLocalServiceHealth } from '../lib/bridgeClient';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    setDraft(settings);
    setStatusMsg(null);
  }, [settings, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleTestService = async () => {
    if (!draft.serviceUrl.trim()) {
      setStatusMsg({ ok: false, text: '请先填写本地增强服务地址后再检测' });
      return;
    }
    setChecking(true);
    setStatusMsg(null);
    const health = await checkLocalServiceHealth(draft.serviceUrl);
    setChecking(false);
    if (health) {
      setStatusMsg({
        ok: true,
        text: `服务已连接（预设 ${health.preset_count} 个，任务 ${health.job_count} 条）`,
      });
    } else {
      setStatusMsg({
        ok: false,
        text: '未检测到运行中的本地增强服务，工坊仍可离线使用全部基础功能',
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-[#E5E7EB] rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div>
            <h2 id="settings-modal-title" className="text-base font-semibold text-[#0F172A]">
              偏好与外部服务设置
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              所有密钥默认留空并采用遮掩输入，仅在本地按需使用（按 Esc 关闭）
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭设置"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#475569] hover:text-[#0F172A] hover:bg-[#F9FAFB]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Local Service */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <Server className="w-3.5 h-3.5 text-[#475569]" />
              <span>本地增强服务（可选）</span>
            </div>

            <div>
              <label htmlFor="setting-service-url" className="block text-xs text-[#475569] mb-1">
                本地服务地址
              </label>
              <div className="flex gap-2">
                <input
                  id="setting-service-url"
                  type="text"
                  value={draft.serviceUrl}
                  onChange={(e) => setDraft({ ...draft, serviceUrl: e.target.value })}
                  placeholder="http://127.0.0.1:11434/v1"
                  className="flex-1 px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
                />
                <button
                  type="button"
                  disabled={checking}
                  onClick={handleTestService}
                  className="px-3 py-2 text-xs font-medium rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50"
                >
                  {checking ? '检测中…' : '测试连接'}
                </button>
              </div>
              {statusMsg && (
                <p
                  className={`mt-1.5 text-xs flex items-center gap-1 ${
                    statusMsg.ok ? 'text-[#16A34A]' : 'text-[#475569]'
                  }`}
                >
                  {statusMsg.ok && <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{statusMsg.text}</span>
                </p>
              )}
            </div>
          </div>

          <hr className="border-[#E5E7EB]" />

          {/* Optional Model & Media Credentials */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <KeyRound className="w-3.5 h-3.5 text-[#475569]" />
              <span>自定义模型与扩展凭据（默认留空）</span>
            </div>

            <div>
              <label htmlFor="setting-model-url" className="block text-xs text-[#475569] mb-1">
                模型服务地址
              </label>
              <input
                id="setting-model-url"
                type="text"
                value={draft.modelBaseUrl}
                onChange={(e) => setDraft({ ...draft, modelBaseUrl: e.target.value })}
                placeholder="https://api.example.com/v1"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="setting-model-key" className="block text-xs text-[#475569] mb-1">
                  模型访问密钥
                </label>
                <input
                  id="setting-model-key"
                  type="password"
                  autoComplete="off"
                  value={draft.modelApiKey}
                  onChange={(e) => setDraft({ ...draft, modelApiKey: e.target.value })}
                  placeholder="请输入密钥"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label htmlFor="setting-model-name" className="block text-xs text-[#475569] mb-1">
                  模型名称
                </label>
                <input
                  id="setting-model-name"
                  type="text"
                  value={draft.modelName}
                  onChange={(e) => setDraft({ ...draft, modelName: e.target.value })}
                  placeholder="例如：通用文本模型"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="setting-tts-key" className="block text-xs text-[#475569] mb-1">
                  语音朗读密钥
                </label>
                <input
                  id="setting-tts-key"
                  type="password"
                  autoComplete="off"
                  value={draft.ttsApiKey}
                  onChange={(e) => setDraft({ ...draft, ttsApiKey: e.target.value })}
                  placeholder="留空则禁用"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label htmlFor="setting-ocr-key" className="block text-xs text-[#475569] mb-1">
                  图像文字识别密钥
                </label>
                <input
                  id="setting-ocr-key"
                  type="password"
                  autoComplete="off"
                  value={draft.ocrApiKey}
                  onChange={(e) => setDraft({ ...draft, ocrApiKey: e.target.value })}
                  placeholder="留空则禁用"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#475569] hover:text-[#0F172A]"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#0F172A] text-white hover:bg-[#1E293B]"
            >
              保存设置
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
