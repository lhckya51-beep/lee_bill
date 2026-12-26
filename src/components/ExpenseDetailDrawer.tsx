import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  X,
  XCircle,
} from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import { Expense, UserRole } from '../types/expense';
import { getReceiptSignedUrl } from '../lib/supabase';
import {
  formatFileSize,
  formatKRW,
  getStatusLabel,
  toSeoulDateTimeString,
} from '../utils/format';

interface ExpenseDetailDrawerProps {
  expense: Expense | null;
  onClose: () => void;
  effectiveRole: UserRole;
  supabaseClient: SupabaseClient | null;
  isSupabaseConnected: boolean;
  onApprove: (expense: Expense) => Promise<void>;
  onReject: (expense: Expense, reason: string) => Promise<void>;
  initialRejectMode?: boolean;
}

export const ExpenseDetailDrawer: React.FC<ExpenseDetailDrawerProps> = ({
  expense,
  onClose,
  effectiveRole,
  supabaseClient,
  isSupabaseConnected,
  onApprove,
  onReject,
  initialRejectMode = false,
}) => {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingImage, setLoadingImage] = useState<boolean>(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [rejectMode, setRejectMode] = useState<boolean>(initialRejectMode);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [processing, setProcessing] = useState<boolean>(false);

  useEffect(() => {
    setRejectMode(initialRejectMode);
    setRejectReason('');
    setReasonError(null);
  }, [expense?.id, initialRejectMode]);

  useEffect(() => {
    let active = true;
    const loadReceiptUrl = async () => {
      if (!expense) {
        setSignedUrl(null);
        setImageError(null);
        return;
      }

      if (expense.demo_receipt_url) {
        setSignedUrl(expense.demo_receipt_url);
        setImageError(null);
        return;
      }

      if (isSupabaseConnected && supabaseClient && expense.receipt_path) {
        setLoadingImage(true);
        setImageError(null);
        const res = await getReceiptSignedUrl(supabaseClient, expense.receipt_path);
        if (!active) return;
        setLoadingImage(false);
        if (res.error) {
          setImageError(res.error);
          setSignedUrl(null);
        } else {
          setSignedUrl(res.url);
        }
      } else {
        setSignedUrl(null);
        setImageError(null);
      }
    };

    void loadReceiptUrl();
    return () => {
      active = false;
    };
  }, [expense, isSupabaseConnected, supabaseClient]);

  if (!expense) return null;

  const isAdminPending = effectiveRole === 'admin' && expense.status === 'pending';
  const isPdf = (expense.receipt_file_name || '').toLowerCase().endsWith('.pdf');

  const statusBadgeClass =
    expense.status === 'pending'
      ? 'bg-[#FEF3C7] text-[#C2410C]'
      : expense.status === 'approved'
      ? 'bg-[#DCFCE7] text-[#15803D]'
      : expense.status === 'rejected'
      ? 'bg-[#FEE2E2] text-[#DC2626]'
      : 'bg-[#F1F5F9] text-[#475569]';

  const handleConfirmApprove = async () => {
    setProcessing(true);
    try {
      await onApprove(expense);
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectReason.trim()) {
      setReasonError('반려 사유를 반드시 입력해 주세요.');
      return;
    }
    setReasonError(null);
    setProcessing(true);
    try {
      await onReject(expense, rejectReason.trim());
      setRejectMode(false);
      setRejectReason('');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="relative z-10 flex h-full w-full max-w-[460px] flex-col border-l border-[#E2E8F0] bg-white shadow-2xl animate-slide-in-right"
        aria-label="지출 내역 상세"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[17px] font-bold text-[#0F172A]">
                {expense.merchant_name}
              </h2>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass}`}
              >
                {getStatusLabel(expense.status)}
              </span>
            </div>
            <p className="text-[12px] text-[#64748B] mt-1 tabular-nums">
              {toSeoulDateTimeString(expense.spent_at)} · {expense.user_name} (
              {expense.department_name})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Receipt Signed URL Preview */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold text-[#334155]">
                영수증 원본 (Signed URL)
              </span>
              {signedUrl && (
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                >
                  <span>새 창 열기</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="flex min-h-[210px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] overflow-hidden p-3">
              {loadingImage ? (
                <div className="flex flex-col items-center gap-2 text-[#64748B]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
                  <span className="text-[12px]">서명된 이미지 URL 불러오는 중...</span>
                </div>
              ) : imageError ? (
                <div className="flex flex-col items-center gap-2 text-center px-4 text-[#B91C1C]">
                  <AlertCircle className="h-6 w-6" />
                  <span className="text-[12px]">{imageError}</span>
                </div>
              ) : signedUrl ? (
                isPdf ? (
                  <div className="flex flex-col items-center gap-2 text-center py-6">
                    <FileText className="h-10 w-10 text-[#2563EB]" />
                    <span className="text-[13px] font-semibold text-[#0F172A]">
                      {expense.receipt_file_name}
                    </span>
                    <a
                      href={signedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
                    >
                      PDF 문서 열기
                    </a>
                  </div>
                ) : (
                  <img
                    src={signedUrl}
                    alt={`${expense.merchant_name} 영수증`}
                    referrerPolicy="no-referrer"
                    className="max-h-[260px] w-auto rounded-lg object-contain shadow-sm"
                  />
                )
              ) : (
                <div className="text-[12px] text-[#64748B]">
                  첨부된 영수증 파일이 없습니다.
                </div>
              )}
            </div>

            {expense.receipt_file_name && (
              <div className="mt-1.5 font-mono text-[11px] text-[#64748B] truncate">
                {expense.receipt_file_name}
                {expense.receipt_file_size
                  ? ` (${formatFileSize(expense.receipt_file_size)})`
                  : ''}
              </div>
            )}
          </div>

          {/* Amount highlight */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[#475569]">
              <span>공급가액</span>
              <span className="font-medium tabular-nums">
                {formatKRW(expense.supply_amount)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[12px] text-[#475569]">
              <span>부가세 (VAT)</span>
              <span className="font-medium tabular-nums">
                {formatKRW(expense.vat_amount)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2.5">
              <span className="text-[13px] font-semibold text-[#0F172A]">
                총 결제 금액
              </span>
              <span className="text-[20px] font-bold text-[#2563EB] tabular-nums">
                {formatKRW(expense.total_amount)}
              </span>
            </div>
          </div>

          {/* Metadata rows */}
          <dl className="divide-y divide-[#F1F5F9] text-[13px]">
            <div className="flex justify-between py-2.5 gap-4">
              <dt className="text-[#64748B] shrink-0">카테고리</dt>
              <dd className="font-semibold text-[#0F172A]">
                {expense.category_name || '-'}
              </dd>
            </div>
            <div className="flex justify-between py-2.5 gap-4">
              <dt className="text-[#64748B] shrink-0">사업자번호</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">
                {expense.business_number || '-'}
              </dd>
            </div>
            <div className="flex justify-between py-2.5 gap-4">
              <dt className="text-[#64748B] shrink-0">제출자 / 부서</dt>
              <dd className="font-medium text-[#0F172A] text-right">
                {expense.user_name} · {expense.department_name}
              </dd>
            </div>
            <div className="flex justify-between py-2.5 gap-4">
              <dt className="text-[#64748B] shrink-0">AI 인식 신뢰도</dt>
              <dd className="font-medium text-[#15803D] tabular-nums">
                {expense.ai_confidence != null ? `${expense.ai_confidence}%` : '수동 입력'}
              </dd>
            </div>
            <div className="py-2.5">
              <dt className="text-[#64748B] mb-1">사용 목적 / 메모</dt>
              <dd className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-[#0F172A] leading-relaxed">
                {expense.memo || '-'}
              </dd>
            </div>
            {expense.reviewer_name && (
              <div className="flex justify-between py-2.5 gap-4">
                <dt className="text-[#64748B] shrink-0">검토자 / 일시</dt>
                <dd className="text-[#0F172A] tabular-nums text-right">
                  {expense.reviewer_name}
                  {expense.reviewed_at
                    ? ` · ${toSeoulDateTimeString(expense.reviewed_at)}`
                    : ''}
                </dd>
              </div>
            )}
          </dl>

          {/* Existing reject reason display */}
          {expense.status === 'rejected' && expense.reject_reason && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[#991B1B]">
              <div className="text-[12px] font-bold mb-1">반려 사유</div>
              <p className="text-[13px] leading-relaxed">{expense.reject_reason}</p>
            </div>
          )}

          {/* Admin Reject reason input box */}
          {isAdminPending && rejectMode && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 space-y-2.5">
              <label className="block text-[12px] font-bold text-[#991B1B]">
                반려 사유 입력 (reject_reason) *
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  setReasonError(null);
                }}
                placeholder="예: 영수증 품목 식별 불가, 법인카드 사용 규정 미충족 등"
                className="w-full resize-none rounded-lg border border-[#FCA5A5] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#DC2626] focus:outline-none focus:ring-2 focus:ring-red-500/20"
              />
              {reasonError && (
                <p className="text-[11px] font-medium text-[#DC2626]">{reasonError}</p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRejectMode(false);
                    setReasonError(null);
                  }}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleConfirmReject}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                >
                  {processing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>반려 확정</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions for Admin */}
        {isAdminPending && !rejectMode && (
          <div className="border-t border-[#E2E8F0] bg-white px-6 py-4 flex items-center gap-3">
            <button
              type="button"
              disabled={processing}
              onClick={() => setRejectMode(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer"
            >
              <XCircle className="h-4 w-4" />
              <span>반려</span>
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={handleConfirmApprove}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
            >
              {processing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>승인 완료</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
