import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  RotateCw,
  SlidersHorizontal,
  UploadCloud,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  Category,
  Department,
  Expense,
  ExpenseStatus,
  OcrResult,
  Profile,
} from '../types/expense';
import { DEMO_SAMPLE_RECEIPT_IMAGE } from '../data/mockData';
import {
  formatFileSize,
  formatKRW,
  parseAmountInput,
  seoulDateTimeToIso,
  toSeoulDateString,
} from '../utils/format';
import {
  checkDuplicateExpensesInSupabase,
  insertExpenseToSupabase,
  uploadReceiptToStorage,
} from '../lib/supabase';
import { ErrorBanner } from './FeedbackUI';
import { CameraCaptureModal } from './CameraCaptureModal';

type PreviewState =
  | 'recognized'
  | 'analyzing'
  | 'failed'
  | 'duplicate'
  | 'save_error';

interface ReceiptUploadScreenProps {
  profile: Profile;
  departments: Department[];
  categories: Category[];
  expenses: Expense[];
  supabaseClient: SupabaseClient | null;
  isSupabaseConnected: boolean;
  isAuthenticated: boolean;
  onOpenAuthModal: () => void;
  onExpenseSaved: (expense: Expense, status: ExpenseStatus) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
  onNavigateToList: () => void;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'application/pdf', 'image/webp'];

const SAMPLE_OCR_FORM = {
  spentAt: '2026-12-26 11:42',
  businessNumber: '201-81-21515',
  merchantName: '스타벅스 강남역점',
  supplyAmount: 16818,
  vatAmount: 1682,
  memo: '신규 프로젝트 킥오프 회의 다과',
  confidence: 96,
};

export const ReceiptUploadScreen: React.FC<ReceiptUploadScreenProps> = ({
  profile,
  departments,
  categories,
  expenses,
  supabaseClient,
  isSupabaseConnected,
  isAuthenticated,
  onOpenAuthModal,
  onExpenseSaved,
  onNotify,
  onNavigateToList,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const defaultCatId =
    categories.find((c) => c.name === '식대')?.id || categories[0]?.id || '';
  const userDept =
    departments.find((d) => d.id === profile.department_id) ||
    profile.department ||
    departments[0];

  const [previewState, setPreviewState] = useState<PreviewState>('recognized');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(DEMO_SAMPLE_RECEIPT_IMAGE);
  const [fileName, setFileName] = useState<string>('receipt_20261226_starbucks.jpg');
  const [fileSize, setFileSize] = useState<number>(1_468_006);
  const [isPdf, setIsPdf] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [cameraModalOpen, setCameraModalOpen] = useState<boolean>(false);

  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  // Form fields
  const [spentAt, setSpentAt] = useState<string>(SAMPLE_OCR_FORM.spentAt);
  const [businessNumber, setBusinessNumber] = useState<string>(
    SAMPLE_OCR_FORM.businessNumber
  );
  const [merchantName, setMerchantName] = useState<string>(SAMPLE_OCR_FORM.merchantName);
  const [categoryId, setCategoryId] = useState<string>(defaultCatId);
  const [supplyAmount, setSupplyAmount] = useState<number>(SAMPLE_OCR_FORM.supplyAmount);
  const [vatAmount, setVatAmount] = useState<number>(SAMPLE_OCR_FORM.vatAmount);
  const [memo, setMemo] = useState<string>(SAMPLE_OCR_FORM.memo);
  const [aiConfidence, setAiConfidence] = useState<number | null>(
    SAMPLE_OCR_FORM.confidence
  );

  const [ocrErrorMsg, setOcrErrorMsg] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [confirmDuplicateBypass, setConfirmDuplicateBypass] = useState<boolean>(false);

  const totalAmount = useMemo(
    () => Math.round((supplyAmount || 0) + (vatAmount || 0)),
    [supplyAmount, vatAmount]
  );

  // Live duplicate check against loaded expenses (same merchant + same total + same Seoul date)
  const localDuplicateMatch = useMemo(() => {
    const cleanMerchant = merchantName.trim();
    const targetDate = toSeoulDateString(spentAt);
    if (!cleanMerchant || totalAmount <= 0 || !targetDate) return null;
    return (
      expenses.find(
        (e) =>
          e.status !== 'rejected' &&
          e.merchant_name.trim() === cleanMerchant &&
          Math.round(e.total_amount) === Math.round(totalAmount) &&
          toSeoulDateString(e.spent_at) === targetDate
      ) || null
    );
  }, [expenses, merchantName, totalAmount, spentAt]);

  const showDuplicateWarning =
    previewState === 'duplicate' ||
    (Boolean(localDuplicateMatch) && previewState !== 'analyzing');

  const applySampleDemo = () => {
    setSelectedFile(null);
    setPreviewUrl(DEMO_SAMPLE_RECEIPT_IMAGE);
    setFileName('receipt_20261226_starbucks.jpg');
    setFileSize(1_468_006);
    setIsPdf(false);
    setZoom(1);
    setRotation(0);
    setSpentAt(SAMPLE_OCR_FORM.spentAt);
    setBusinessNumber(SAMPLE_OCR_FORM.businessNumber);
    setMerchantName(SAMPLE_OCR_FORM.merchantName);
    setCategoryId(defaultCatId);
    setSupplyAmount(SAMPLE_OCR_FORM.supplyAmount);
    setVatAmount(SAMPLE_OCR_FORM.vatAmount);
    setMemo(SAMPLE_OCR_FORM.memo);
    setAiConfidence(SAMPLE_OCR_FORM.confidence);
    setOcrErrorMsg(null);
    setSaveErrorMsg(null);
    setValidationErrors({});
    setConfirmDuplicateBypass(false);
  };

  const handleStatePreviewClick = (state: PreviewState) => {
    setPreviewState(state);
    setSaveErrorMsg(null);
    setOcrErrorMsg(null);

    if (state === 'recognized') {
      applySampleDemo();
    } else if (state === 'failed') {
      setAiConfidence(null);
      setOcrErrorMsg(
        '영수증 텍스트가 흐리거나 접혀 있어 자동 인식에 실패했습니다. 아래 입력란에 결제 정보를 직접 입력해 주세요.'
      );
    } else if (state === 'save_error') {
      setSaveErrorMsg(
        'Supabase 서버 응답 지연으로 정산 내역을 저장하지 못했습니다. 네트워크 상태를 확인하고 다시 시도해 주세요.'
      );
    } else if (state === 'duplicate') {
      applySampleDemo();
      setPreviewState('duplicate');
    }
  };

  const runServerOcr = async (file: File) => {
    setPreviewState('analyzing');
    setOcrErrorMsg(null);
    setSaveErrorMsg(null);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
        reader.readAsDataURL(file);
      });

      const response = await fetch('/api/ocr-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type,
          fileName: file.name,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || '영수증 자동 인식 요청에 실패했습니다.');
      }

      const ocr = data as OcrResult;
      if (!ocr.readable || (!ocr.merchant_name && ocr.total_amount === 0)) {
        setPreviewState('failed');
        setAiConfidence(null);
        setOcrErrorMsg(
          '영수증에서 결제 정보를 충분히 판독하지 못했습니다. 원본을 확인하며 수동으로 입력해 주세요.'
        );
        return;
      }

      if (ocr.spent_at) setSpentAt(ocr.spent_at);
      if (ocr.business_number) setBusinessNumber(ocr.business_number);
      if (ocr.merchant_name) setMerchantName(ocr.merchant_name);
      if (ocr.supply_amount || ocr.vat_amount) {
        setSupplyAmount(Math.round(ocr.supply_amount));
        setVatAmount(Math.round(ocr.vat_amount));
      }
      if (ocr.memo) setMemo(ocr.memo);

      const matchedCat = categories.find((c) => c.name === ocr.category_name);
      if (matchedCat) setCategoryId(matchedCat.id);

      setAiConfidence(ocr.confidence);
      setPreviewState('recognized');
      onNotify(
        'success',
        `AI 영수증 인식 완료 (${ocr.confidence}%)`,
        `${ocr.merchant_name || '가맹점'} · ${formatKRW(ocr.total_amount)}`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : '알 수 없는 OCR 오류가 발생했습니다.';
      setPreviewState('failed');
      setAiConfidence(null);
      setOcrErrorMsg(`${msg} 수동 입력으로 계속 진행할 수 있습니다.`);
      onNotify('warning', 'AI 자동인식 실패', '수동 입력 모드로 전환되었습니다.');
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      onNotify(
        'error',
        '지원하지 않는 파일 형식입니다',
        'JPG, PNG, WEBP 또는 PDF 파일만 업로드할 수 있습니다.'
      );
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      onNotify(
        'error',
        '파일 용량 초과',
        '영수증 파일은 최대 10MB까지 업로드할 수 있습니다.'
      );
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
    setFileName(file.name);
    setFileSize(file.size);
    setIsPdf(file.type === 'application/pdf');
    setZoom(1);
    setRotation(0);
    setConfirmDuplicateBypass(false);

    await runServerOcr(file);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setFileName('');
    setFileSize(0);
    setIsPdf(false);
    setZoom(1);
    setRotation(0);
    setSpentAt('');
    setBusinessNumber('');
    setMerchantName('');
    setCategoryId(defaultCatId);
    setSupplyAmount(0);
    setVatAmount(0);
    setMemo('');
    setAiConfidence(null);
    setPreviewState('recognized');
    setOcrErrorMsg(null);
    setSaveErrorMsg(null);
    setValidationErrors({});
    setConfirmDuplicateBypass(false);
  };

  const validateForm = (targetStatus: ExpenseStatus): boolean => {
    const errors: Record<string, string> = {};
    if (!spentAt.trim()) errors.spentAt = '결제일시를 입력해 주세요.';
    if (!merchantName.trim()) errors.merchantName = '가맹점명을 입력해 주세요.';
    if (targetStatus === 'pending') {
      if (!businessNumber.trim()) {
        errors.businessNumber = '사업자번호를 입력해 주세요.';
      }
      if (!categoryId) {
        errors.categoryId = '지출 카테고리를 선택해 주세요.';
      }
      if (totalAmount <= 0) {
        errors.totalAmount = '총 결제 금액은 0원보다 커야 합니다.';
      }
      if (!memo.trim()) {
        errors.memo = '사용 목적 / 메모를 입력해 주세요.';
      }
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async (targetStatus: ExpenseStatus) => {
    setSaveErrorMsg(null);

    if (!validateForm(targetStatus)) {
      onNotify('warning', '필수 항목 확인 필요', '표시된 입력란을 확인해 주세요.');
      return;
    }

    if (
      targetStatus === 'pending' &&
      (localDuplicateMatch || previewState === 'duplicate') &&
      !confirmDuplicateBypass
    ) {
      setConfirmDuplicateBypass(true);
      onNotify(
        'warning',
        '중복 의심 내역 확인',
        '동일 날짜·가맹점·금액 건이 존재합니다. 계속 제출하려면 버튼을 한 번 더 눌러 주세요.'
      );
      return;
    }

    if (isSupabaseConnected && supabaseClient && !isAuthenticated) {
      onNotify('info', '로그인이 필요합니다', 'Supabase 계정으로 로그인 후 저장해 주세요.');
      onOpenAuthModal();
      return;
    }

    setSubmitting(true);

    try {
      const targetDeptId = userDept?.id || departments[0]?.id || '';
      const targetCat = categories.find((c) => c.id === categoryId) || categories[0];

      if (isSupabaseConnected && supabaseClient && isAuthenticated) {
        // Double-check duplicates in DB on submit
        if (targetStatus === 'pending' && !confirmDuplicateBypass) {
          const hasDbDup = await checkDuplicateExpensesInSupabase(supabaseClient, {
            merchantName,
            totalAmount,
            dateYmd: toSeoulDateString(spentAt),
          });
          if (hasDbDup) {
            setConfirmDuplicateBypass(true);
            setSubmitting(false);
            onNotify(
              'warning',
              '중복 의심 내역 감지',
              'DB에 동일 가맹점·금액·결제일 내역이 있습니다. 확인 후 다시 제출해 주세요.'
            );
            return;
          }
        }

        let uploadedPath: string | null = null;
        if (selectedFile) {
          const uploadRes = await uploadReceiptToStorage(
            supabaseClient,
            profile.id,
            selectedFile
          );
          if (uploadRes.error) {
            setSaveErrorMsg(uploadRes.error);
            setSubmitting(false);
            return;
          }
          uploadedPath = uploadRes.path;
        }

        const insertRes = await insertExpenseToSupabase(supabaseClient, {
          user_id: profile.id,
          department_id: targetDeptId,
          category_id: categoryId,
          spent_at: seoulDateTimeToIso(spentAt),
          merchant_name: merchantName.trim(),
          business_number: businessNumber.trim(),
          supply_amount: Math.round(supplyAmount),
          vat_amount: Math.round(vatAmount),
          total_amount: Math.round(totalAmount),
          receipt_path: uploadedPath,
          receipt_file_name: fileName || null,
          receipt_file_size: fileSize || null,
          memo: memo.trim(),
          status: targetStatus,
          ai_confidence: aiConfidence,
        });

        if (insertRes.error || !insertRes.data) {
          setSaveErrorMsg(insertRes.error || '지출 내역 저장에 실패했습니다.');
          setSubmitting(false);
          return;
        }

        const newExpense: Expense = {
          ...insertRes.data,
          business_number: insertRes.data.business_number || '',
          memo: insertRes.data.memo || '',
          user_name: profile.name,
          user_email: profile.email,
          department_name: userDept?.name || '',
          category_name: targetCat?.name || '',
          category_color: targetCat?.color_hex || '#64748B',
          demo_receipt_url: previewUrl || undefined,
        };
        onExpenseSaved(newExpense, targetStatus);
      } else {
        // Demo mode local state append
        const nowId = `exp-local-${Date.now()}`;
        const newExpense: Expense = {
          id: nowId,
          user_id: profile.id,
          user_name: profile.name,
          user_email: profile.email,
          department_id: targetDeptId,
          department_name: userDept?.name || '경영지원팀',
          category_id: targetCat?.id || categoryId,
          category_name: targetCat?.name || '식대',
          category_color: targetCat?.color_hex || '#2563EB',
          spent_at: spentAt.trim(),
          merchant_name: merchantName.trim(),
          business_number: businessNumber.trim(),
          supply_amount: Math.round(supplyAmount),
          vat_amount: Math.round(vatAmount),
          total_amount: Math.round(totalAmount),
          receipt_path: null,
          receipt_file_name: fileName || null,
          receipt_file_size: fileSize || null,
          memo: memo.trim(),
          status: targetStatus,
          reject_reason: null,
          ai_confidence: aiConfidence,
          reviewed_by: null,
          reviewed_at: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          demo_receipt_url: previewUrl || DEMO_SAMPLE_RECEIPT_IMAGE,
        };
        onExpenseSaved(newExpense, targetStatus);
      }

      setConfirmDuplicateBypass(false);
      onNotify(
        'success',
        targetStatus === 'draft' ? '임시저장 완료' : '정산 제출 완료',
        `${merchantName.trim()} (${formatKRW(totalAmount)})`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const previewButtons: Array<{
    id: PreviewState;
    label: string;
    danger?: boolean;
  }> = [
    { id: 'recognized', label: '인식 완료(96%)' },
    { id: 'analyzing', label: 'AI 분석 중' },
    { id: 'failed', label: '인식 실패(수동입력)' },
    { id: 'duplicate', label: '중복 의심 경고' },
    { id: 'save_error', label: '저장 실패 배너', danger: true },
  ];

  return (
    <div className="space-y-5">
      {/* Top state preview bar matching Screen 1 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3.5">
        <div className="flex items-center gap-2 text-[13px] font-medium text-[#475569] whitespace-nowrap">
          <SlidersHorizontal className="h-4 w-4 text-[#2563EB]" />
          <span>상태 프리뷰:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {previewButtons.map((btn) => {
            const active = previewState === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => handleStatePreviewClick(btn.id)}
                className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  btn.danger
                    ? active
                      ? 'border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C]'
                      : 'border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2]'
                    : active
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Contextual error / warning banners */}
      {saveErrorMsg && (
        <ErrorBanner
          title="정산 내역 저장 실패"
          message={saveErrorMsg}
          onRetry={() => handleSave('pending')}
          onDismiss={() => setSaveErrorMsg(null)}
        />
      )}

      {ocrErrorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[#92400E]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
          <div className="text-[13px] leading-relaxed">
            <span className="font-semibold">수동 입력 안내: </span>
            {ocrErrorMsg}
          </div>
        </div>
      )}

      {showDuplicateWarning && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[#92400E]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
            <div className="text-[13px]">
              <span className="font-semibold">중복 의심 경고: </span>
              동일한 가맹점({merchantName}), 금액({formatKRW(totalAmount)}), 날짜(
              {toSeoulDateString(spentAt)})의 정산 건이 이미 등록되어 있습니다.
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateToList}
            className="text-[12px] font-semibold text-[#B45309] underline hover:text-[#78350F] whitespace-nowrap cursor-pointer pl-6 sm:pl-0"
          >
            기존 내역 확인
          </button>
        </div>
      )}

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Card: Original Receipt Preview & Storage */}
        <section className="lg:col-span-6 flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-[17px] font-bold text-[#0F172A]">
                원본 영수증 (Storage)
              </h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                카메라로 촬영하거나 파일을 업로드하면 AI가 결제 정보를 자동 추출합니다.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCameraModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>사진 촬영</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#64748B]" />
                <span>교체</span>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              className="hidden"
              onChange={(e) => {
                void handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                void handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {/* Dropzone / Preview viewport */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            className={`relative flex flex-1 min-h-[380px] items-center justify-center rounded-xl border overflow-hidden transition-colors ${
              isDragging
                ? 'border-[#2563EB] bg-[#EFF6FF]'
                : 'border-[#E2E8F0] bg-[#F1F5F9]'
            }`}
          >
            {previewUrl ? (
              isPdf ? (
                <div className="flex flex-col items-center gap-3 p-8 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-[#E2E8F0] text-[#2563EB] shadow-sm">
                    <FileText className="h-8 w-8" />
                  </div>
                  <div className="text-[14px] font-semibold text-[#0F172A]">
                    PDF 영수증 첨부됨
                  </div>
                  <div className="text-[12px] text-[#64748B] font-mono">
                    {fileName}
                  </div>
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    새 탭에서 미리보기
                  </a>
                </div>
              ) : (
                <img
                  src={previewUrl}
                  alt={fileName || '업로드된 영수증 원본'}
                  referrerPolicy="no-referrer"
                  className="max-h-[430px] w-auto object-contain rounded-lg shadow-sm transition-transform duration-200 select-none"
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  }}
                />
              )
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white border border-[#E2E8F0] text-[#2563EB] mb-3 shadow-sm">
                  <UploadCloud className="h-7 w-7" />
                </div>
                <p className="text-[14px] font-semibold text-[#0F172A]">
                  영수증을 촬영하거나 파일을 드래그하세요
                </p>
                <p className="text-[12px] text-[#64748B] mt-1">
                  카메라 촬영 및 JPG, PNG, PDF 형식 지원 (최대 10MB)
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => setCameraModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer whitespace-nowrap"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>사진 촬영</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
                  >
                    파일 선택
                  </button>
                  <button
                    type="button"
                    onClick={applySampleDemo}
                    className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
                  >
                    샘플 불러오기
                  </button>
                </div>
              </div>
            )}

            {/* Analyzing overlay */}
            {previewState === 'analyzing' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/80 backdrop-blur-[2px]">
                <Loader2 className="h-8 w-8 animate-spin text-[#2563EB]" />
                <div className="text-[14px] font-bold text-[#0F172A]">
                  AI가 영수증을 분석하고 있습니다...
                </div>
                <div className="text-[12px] text-[#64748B]">
                  가맹점명 · 사업자번호 · 공급가액 · 부가세 자동 추출 중
                </div>
              </div>
            )}
          </div>

          {/* File name & zoom/rotate controls */}
          <div className="mt-4 space-y-2.5">
            <div className="truncate font-mono text-[12px] text-[#475569]">
              {fileName
                ? `${fileName} (${formatFileSize(fileSize)})`
                : '첨부된 영수증 없음'}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!previewUrl || isPdf}
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(1))))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                <span>확대</span>
              </button>
              <button
                type="button"
                disabled={!previewUrl || isPdf}
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(1))))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
                <span>축소</span>
              </button>
              <button
                type="button"
                disabled={!previewUrl || isPdf}
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>회전</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right Card: Expense Form */}
        <section className="lg:col-span-6 flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h2 className="text-[17px] font-bold text-[#0F172A]">정산 내역 입력</h2>

            {previewState === 'analyzing' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3 py-1 text-[12px] font-semibold text-[#2563EB]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>AI 분석 중...</span>
              </span>
            ) : previewState === 'failed' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-[12px] font-semibold text-[#B45309]">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>수동 입력 모드</span>
              </span>
            ) : aiConfidence !== null ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[12px] font-semibold text-[#15803D] tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>AI 자동인식 완료 · 신뢰도 {aiConfidence}%</span>
              </span>
            ) : null}
          </div>

          <div className="space-y-4 flex-1">
            {/* Row 1: spent_at & business_number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                  결제일시 (spent_at) <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={spentAt}
                  onChange={(e) => {
                    setSpentAt(e.target.value);
                    setValidationErrors((p) => ({ ...p, spentAt: '' }));
                  }}
                  placeholder="2026-12-26 11:42"
                  className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-[13px] text-[#0F172A] tabular-nums focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                    validationErrors.spentAt ? 'border-[#EF4444]' : 'border-[#CBD5E1]'
                  }`}
                />
                {validationErrors.spentAt && (
                  <p className="mt-1 text-[11px] text-[#DC2626]">
                    {validationErrors.spentAt}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                  사업자번호 (business_number) <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={businessNumber}
                  onChange={(e) => {
                    setBusinessNumber(e.target.value);
                    setValidationErrors((p) => ({ ...p, businessNumber: '' }));
                  }}
                  placeholder="201-81-21515"
                  className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-[13px] text-[#0F172A] tabular-nums focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                    validationErrors.businessNumber
                      ? 'border-[#EF4444]'
                      : 'border-[#CBD5E1]'
                  }`}
                />
                {validationErrors.businessNumber && (
                  <p className="mt-1 text-[11px] text-[#DC2626]">
                    {validationErrors.businessNumber}
                  </p>
                )}
              </div>
            </div>

            {/* Row 2: merchant_name */}
            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                가맹점명 (merchant_name) <span className="text-[#EF4444]">*</span>
              </label>
              <input
                type="text"
                value={merchantName}
                onChange={(e) => {
                  setMerchantName(e.target.value);
                  setConfirmDuplicateBypass(false);
                  setValidationErrors((p) => ({ ...p, merchantName: '' }));
                }}
                placeholder="스타벅스 강남역점"
                className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                  validationErrors.merchantName ? 'border-[#EF4444]' : 'border-[#CBD5E1]'
                }`}
              />
              {validationErrors.merchantName && (
                <p className="mt-1 text-[11px] text-[#DC2626]">
                  {validationErrors.merchantName}
                </p>
              )}
            </div>

            {/* Row 3: category_id & department_id */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                  지출 카테고리 (category_id) <span className="text-[#EF4444]">*</span>
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setValidationErrors((p) => ({ ...p, categoryId: '' }));
                  }}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                  부서 (department_id)
                </label>
                <input
                  type="text"
                  readOnly
                  value={userDept?.name || '경영지원팀'}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] px-3.5 py-2.5 text-[13px] font-medium text-[#475569] cursor-not-allowed"
                />
              </div>
            </div>

            {/* Amount Box */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                    공급가액 (supply_amount)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-[#64748B]">
                      ₩
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={supplyAmount ? supplyAmount.toString() : ''}
                      onChange={(e) => {
                        setSupplyAmount(parseAmountInput(e.target.value));
                        setConfirmDuplicateBypass(false);
                        setValidationErrors((p) => ({ ...p, totalAmount: '' }));
                      }}
                      placeholder="0"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-8 pr-3.5 py-2 text-right text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                    부가세 (vat_amount)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-[#64748B]">
                      ₩
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={vatAmount ? vatAmount.toString() : ''}
                      onChange={(e) => {
                        setVatAmount(parseAmountInput(e.target.value));
                        setConfirmDuplicateBypass(false);
                        setValidationErrors((p) => ({ ...p, totalAmount: '' }));
                      }}
                      placeholder="0"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-8 pr-3.5 py-2 text-right text-[14px] font-semibold text-[#0F172A] tabular-nums focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                <span className="text-[13px] font-semibold text-[#0F172A]">
                  총 결제 금액 (total_amount)
                </span>
                <span className="text-[22px] font-bold tracking-tight text-[#2563EB] tabular-nums">
                  {formatKRW(totalAmount)}
                </span>
              </div>
              {validationErrors.totalAmount && (
                <p className="text-[11px] text-[#DC2626] text-right">
                  {validationErrors.totalAmount}
                </p>
              )}
            </div>

            {/* Memo */}
            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                사용 목적 / 메모 (memo) <span className="text-[#EF4444]">*</span>
              </label>
              <textarea
                rows={3}
                value={memo}
                onChange={(e) => {
                  setMemo(e.target.value);
                  setValidationErrors((p) => ({ ...p, memo: '' }));
                }}
                placeholder="지출 사유 및 참석자 등 정산 증빙 메모를 입력하세요."
                className={`w-full resize-none rounded-lg border bg-white px-3.5 py-2.5 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                  validationErrors.memo ? 'border-[#EF4444]' : 'border-[#CBD5E1]'
                }`}
              />
              {validationErrors.memo && (
                <p className="mt-1 text-[11px] text-[#DC2626]">
                  {validationErrors.memo}
                </p>
              )}
            </div>
          </div>

          {/* Action Buttons Footer */}
          <div className="mt-6 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg px-2.5 py-2 text-[13px] font-semibold text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#334155] cursor-pointer"
            >
              초기화
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSave('draft')}
                className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                임시저장
              </button>
              <button
                type="button"
                disabled={submitting || previewState === 'analyzing'}
                onClick={() => handleSave('pending')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {confirmDuplicateBypass ? '중복 확인 후 제출' : '정산 제출'}
                </span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Live Camera Capture Modal */}
      <CameraCaptureModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCaptureFile={(file) => void handleFileSelected(file)}
        onFallbackFilePick={() => cameraInputRef.current?.click()}
      />
    </div>
  );
};
