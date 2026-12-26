import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  X,
} from 'lucide-react';
import { ToastItem } from '../types/expense';

interface ErrorBannerProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  title = '요청 처리 중 오류가 발생했습니다',
  message,
  onRetry,
  onDismiss,
}) => (
  <div
    role="alert"
    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[#991B1B]"
  >
    <div className="flex items-start gap-2.5">
      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#DC2626]" />
      <div>
        <div className="text-[13px] font-semibold">{title}</div>
        <div className="text-[12px] text-[#B91C1C] mt-0.5 leading-relaxed">
          {message}
        </div>
      </div>
    </div>
    <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>다시 시도</span>
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-1 text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
          aria-label="배너 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  </div>
);

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none no-print">
      {toasts.map((toast) => {
        const styles =
          toast.type === 'success'
            ? 'border-[#BBF7D0] bg-white text-[#0F172A]'
            : toast.type === 'error'
            ? 'border-[#FECACA] bg-white text-[#0F172A]'
            : toast.type === 'warning'
            ? 'border-[#FDE68A] bg-white text-[#0F172A]'
            : 'border-[#BFDBFE] bg-white text-[#0F172A]';

        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0 mt-0.5" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />
          ) : (
            <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
          );

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg animate-fade-in-scale ${styles}`}
          >
            {icon}
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold">{toast.title}</div>
              {toast.message && (
                <div className="text-[12px] text-[#475569] mt-0.5 leading-relaxed">
                  {toast.message}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-md p-0.5 text-[#94A3B8] hover:text-[#475569] cursor-pointer"
              aria-label="알림 닫기"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
