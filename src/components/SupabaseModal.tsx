import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  X,
  AlertCircle,
} from 'lucide-react';
import { SupabaseConfig } from '../types/expense';
import { testSupabaseConnection } from '../lib/supabase';

interface SupabaseModalProps {
  open: boolean;
  onClose: () => void;
  activeConfig: SupabaseConfig;
  isConnected: boolean;
  onSaveAndApply: (url: string, anonKey: string) => Promise<void>;
  onResetToDemo: () => void;
}

export const SupabaseModal: React.FC<SupabaseModalProps> = ({
  open,
  onClose,
  activeConfig,
  isConnected,
  onSaveAndApply,
  onResetToDemo,
}) => {
  const [url, setUrl] = useState(activeConfig.url);
  const [anonKey, setAnonKey] = useState(activeConfig.anonKey);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setUrl(activeConfig.url);
      setAnonKey(activeConfig.anonKey);
      setFeedback(null);
    }
  }, [open, activeConfig]);

  if (!open) return null;

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    const result = await testSupabaseConnection(url, anonKey);
    setTesting(false);
    setFeedback({
      type: result.ok ? 'success' : 'error',
      message: result.message,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !anonKey.trim()) {
      setFeedback({
        type: 'error',
        message: 'Supabase Project URL과 Anon Key를 모두 입력해 주세요.',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    const testResult = await testSupabaseConnection(url, anonKey);
    if (!testResult.ok) {
      setSaving(false);
      setFeedback({ type: 'error', message: testResult.message });
      return;
    }
    await onSaveAndApply(url.trim(), anonKey.trim());
    setSaving(false);
    onClose();
  };

  const handleReset = () => {
    setUrl('');
    setAnonKey('');
    setFeedback(null);
    onResetToDemo();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white shadow-xl animate-fade-in-scale overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#E2E8F0] px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-[#0F172A]">
                Supabase 연결 설정
              </h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                프로젝트 URL과 Anon Key를 입력하여 실제 DB·Storage와 연동합니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 cursor-pointer"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSave} className="px-6 py-5 space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[12px]">
            <span className="font-medium text-[#475569]">현재 연결 상태</span>
            <div className="flex items-center gap-2">
              {activeConfig.source === 'env' && (
                <span className="text-[#64748B]">환경변수 적용됨</span>
              )}
              {activeConfig.source === 'localStorage' && (
                <span className="text-[#64748B]">브라우저 저장됨</span>
              )}
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  isConnected
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#E2E8F0] text-[#475569]'
                }`}
              >
                {isConnected ? '연결됨' : '데모 모드'}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
              Supabase Project URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://apnnniewebrgkagklxal.supabase.co"
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
              Supabase Anon Key (Publishable Key)
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="sb_publishable_tp7_-pqGYqcB0dNC2WzgSA_FwQzkoHF"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-3.5 pr-10 py-2.5 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:bg-slate-100 cursor-pointer"
                aria-label={showKey ? '키 숨기기' : '키 보기'}
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-[#64748B]">
              입력값은 현재 브라우저의 localStorage에 저장되며, 새로고침 후에도 유지됩니다.
            </p>
          </div>

          {/* Feedback alert */}
          {feedback && (
            <div
              className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[12px] ${
                feedback.type === 'success'
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{feedback.message}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-[12px] font-medium text-[#475569] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>초기화 / 데모 모드로 전환</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || saving}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>연결 테스트</span>
              </button>
              <button
                type="submit"
                disabled={saving || testing}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>저장 및 적용</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
