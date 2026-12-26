import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Plus,
  Search,
  SearchX,
} from 'lucide-react';
import {
  Category,
  Department,
  Expense,
  ExpenseStatus,
  UserRole,
} from '../types/expense';
import {
  downloadExpensesCsv,
  formatKRW,
  getMonthBounds,
  getStatusLabel,
  toSeoulDateString,
} from '../utils/format';
import { ErrorBanner } from './FeedbackUI';

interface ExpenseListScreenProps {
  expenses: Expense[];
  departments: Department[];
  categories: Category[];
  selectedMonth: string;
  isSupabaseConnected: boolean;
  effectiveRole: UserRole;
  onChangeDemoRole: (role: UserRole) => void;
  onOpenDetail: (expense: Expense, startInRejectMode?: boolean) => void;
  onQuickApprove: (expense: Expense) => Promise<void>;
  onGoToUpload: () => void;
  loading?: boolean;
  loadError?: string | null;
  onRetryLoad?: () => void;
}

type StatusFilter = 'all' | ExpenseStatus;
type TestMode = 'normal' | 'skeleton' | 'empty' | 'error';

const PAGE_SIZE = 10;

export const ExpenseListScreen: React.FC<ExpenseListScreenProps> = ({
  expenses,
  departments,
  categories,
  selectedMonth,
  isSupabaseConnected,
  effectiveRole,
  onChangeDemoRole,
  onOpenDetail,
  onQuickApprove,
  onGoToUpload,
  loading = false,
  loadError = null,
  onRetryLoad,
}) => {
  const monthBounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);

  const [testMode, setTestMode] = useState<TestMode>('normal');
  const [dateStart, setDateStart] = useState<string>(monthBounds.start);
  const [dateEnd, setDateEnd] = useState<string>(
    selectedMonth === '2026-12' ? '2026-12-26' : monthBounds.end
  );
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);

  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState<number>(1);

  // Sync date range when global selectedMonth changes
  React.useEffect(() => {
    const b = getMonthBounds(selectedMonth);
    setDateStart(b.start);
    setDateEnd(selectedMonth === '2026-12' ? '2026-12-26' : b.end);
    setPage(1);
  }, [selectedMonth]);

  const baseFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((e) => {
      const ymd = toSeoulDateString(e.spent_at);
      if (dateStart && ymd < dateStart) return false;
      if (dateEnd && ymd > dateEnd) return false;
      if (departmentFilter !== 'all' && e.department_id !== departmentFilter) return false;
      if (categoryFilter !== 'all' && e.category_id !== categoryFilter) return false;
      if (q) {
        const merchantMatch = e.merchant_name.toLowerCase().includes(q);
        const userMatch = (e.user_name || '').toLowerCase().includes(q);
        const memoMatch = (e.memo || '').toLowerCase().includes(q);
        if (!merchantMatch && !userMatch && !memoMatch) return false;
      }
      return true;
    });
  }, [expenses, dateStart, dateEnd, departmentFilter, categoryFilter, searchQuery]);

  const counts = useMemo(() => {
    return {
      all: baseFiltered.length,
      pending: baseFiltered.filter((e) => e.status === 'pending').length,
      approved: baseFiltered.filter((e) => e.status === 'approved').length,
      rejected: baseFiltered.filter((e) => e.status === 'rejected').length,
    };
  }, [baseFiltered]);

  const filteredRows = useMemo(() => {
    if (testMode === 'empty') return [];
    if (statusFilter === 'all') return baseFiltered;
    return baseFiltered.filter((e) => e.status === statusFilter);
  }, [baseFiltered, statusFilter, testMode]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredRows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const rangeDisplayLabel = `${dateStart.replace(/-/g, '.')} ~ ${dateEnd
    .slice(5)
    .replace(/-/g, '.')}`;

  const allOnPageSelected =
    paginatedRows.length > 0 && paginatedRows.every((r) => selectedIds.has(r.id));

  const toggleAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        for (const r of paginatedRows) next.delete(r.id);
      } else {
        for (const r of paginatedRows) next.add(r.id);
      }
      return next;
    });
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isLoadingView = loading || testMode === 'skeleton';
  const activeError =
    loadError ||
    (testMode === 'error'
      ? '지출 내역 조회 API 호출 중 일시적인 네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
      : null);

  const handleDownloadCsv = () => {
    const targetRows =
      selectedIds.size > 0
        ? filteredRows.filter((r) => selectedIds.has(r.id))
        : filteredRows;
    downloadExpensesCsv(targetRows, `smart_expence_${selectedMonth}.csv`);
  };

  return (
    <div className="space-y-4">
      {/* Top Role View Toggle & Test State Bar matching Screen 2 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[12px] font-medium text-[#64748B]">권한 보기:</span>
          <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              disabled={isSupabaseConnected}
              onClick={() => onChangeDemoRole('admin')}
              className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                effectiveRole === 'admin'
                  ? 'bg-[#EFF6FF] text-[#2563EB]'
                  : 'text-[#64748B] hover:text-[#334155]'
              }`}
            >
              admin (경영지원팀)
            </button>
            <button
              type="button"
              disabled={isSupabaseConnected}
              onClick={() => onChangeDemoRole('employee')}
              className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                effectiveRole === 'employee'
                  ? 'bg-[#EFF6FF] text-[#2563EB]'
                  : 'text-[#64748B] hover:text-[#334155]'
              }`}
            >
              employee (임직원)
            </button>
          </div>
          {isSupabaseConnected && (
            <span className="text-[11px] text-[#64748B]">
              (profiles.role 자동 반영됨)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setTestMode((m) => (m === 'skeleton' ? 'normal' : 'skeleton'))
            }
            className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              testMode === 'skeleton'
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
            }`}
          >
            로딩 스켈레톤
          </button>
          <button
            type="button"
            onClick={() => setTestMode((m) => (m === 'empty' ? 'normal' : 'empty'))}
            className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              testMode === 'empty'
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
            }`}
          >
            검색 결과 없음
          </button>
          <button
            type="button"
            onClick={() => setTestMode((m) => (m === 'error' ? 'normal' : 'error'))}
            className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              testMode === 'error'
                ? 'border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C]'
                : 'border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2]'
            }`}
          >
            조회 실패 배너
          </button>
        </div>
      </div>

      {/* Filter Toolbar matching Screen 2 */}
      <div className="flex flex-col xl:flex-row xl:items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          {/* Date range trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDatePicker((p) => !p)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[12px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] tabular-nums whitespace-nowrap cursor-pointer"
            >
              <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
              <span>{rangeDisplayLabel}</span>
            </button>

            {showDatePicker && (
              <div className="absolute left-0 mt-1.5 z-30 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-lg space-y-2.5 w-64 animate-fade-in-scale">
                <div>
                  <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                    시작일
                  </label>
                  <input
                    type="date"
                    value={dateStart}
                    onChange={(e) => {
                      setDateStart(e.target.value);
                      setPage(1);
                    }}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-[12px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                    종료일
                  </label>
                  <input
                    type="date"
                    value={dateEnd}
                    onChange={(e) => {
                      setDateEnd(e.target.value);
                      setPage(1);
                    }}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-[12px] tabular-nums"
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDatePicker(false)}
                    className="rounded-lg bg-[#2563EB] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    적용
                  </button>
                </div>
              </div>
            )}
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[12px] font-medium text-[#334155] focus:border-[#2563EB] focus:outline-none cursor-pointer"
          >
            <option value="all">전체 부서</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[12px] font-medium text-[#334155] focus:border-[#2563EB] focus:outline-none cursor-pointer"
          >
            <option value="all">전체 카테고리</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StatusFilter);
              setPage(1);
            }}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[12px] font-medium text-[#334155] focus:border-[#2563EB] focus:outline-none cursor-pointer"
          >
            <option value="all">전체 상태</option>
            <option value="pending">승인대기</option>
            <option value="approved">승인완료</option>
            <option value="rejected">반려</option>
            <option value="draft">임시저장</option>
          </select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="가맹점명 또는 제출자 검색"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 py-2 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#475569]" />
            <span>
              CSV 다운로드
              {selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={onGoToUpload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>영수증 등록</span>
          </button>
        </div>
      </div>

      {/* Error banner */}
      {activeError && (
        <ErrorBanner
          title="지출 내역 조회 실패"
          message={activeError}
          onRetry={() => {
            setTestMode('normal');
            onRetryLoad?.();
          }}
          onDismiss={() => setTestMode('normal')}
        />
      )}

      {/* Status Summary Tabs matching Screen 2 */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: '전체', count: counts.all, badge: 'bg-[#DBEAFE] text-[#1D4ED8]' },
            {
              id: 'pending',
              label: '승인대기',
              count: counts.pending,
              badge: 'bg-[#FEF3C7] text-[#C2410C]',
            },
            {
              id: 'approved',
              label: '승인완료',
              count: counts.approved,
              badge: 'bg-[#DCFCE7] text-[#15803D]',
            },
            {
              id: 'rejected',
              label: '반려',
              count: counts.rejected,
              badge: 'bg-[#FEE2E2] text-[#DC2626]',
            },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#EFF6FF] text-[#2563EB]'
                  : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${tab.badge}`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Data Table Card */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]">
                <th className="w-12 py-3.5 pl-5 pr-2">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleAllOnPage}
                    className="h-4 w-4 rounded border-[#CBD5E1] accent-[#2563EB] cursor-pointer"
                    aria-label="전체 선택"
                  />
                </th>
                <th className="py-3.5 px-3 whitespace-nowrap">결제일</th>
                <th className="py-3.5 px-3 whitespace-nowrap">제출자</th>
                <th className="py-3.5 px-3 whitespace-nowrap">가맹점명</th>
                <th className="py-3.5 px-3 whitespace-nowrap">카테고리</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">총 금액</th>
                <th className="py-3.5 px-3 text-center whitespace-nowrap">영수증</th>
                <th className="py-3.5 px-3 whitespace-nowrap">상태</th>
                <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
              {isLoadingView ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 pl-5 pr-2">
                      <div className="h-4 w-4 rounded bg-slate-200" />
                    </td>
                    <td className="py-4 px-3">
                      <div className="h-4 w-24 rounded bg-slate-200" />
                    </td>
                    <td className="py-4 px-3">
                      <div className="h-4 w-16 rounded bg-slate-200 mb-1" />
                      <div className="h-3 w-12 rounded bg-slate-100" />
                    </td>
                    <td className="py-4 px-3">
                      <div className="h-4 w-36 rounded bg-slate-200" />
                    </td>
                    <td className="py-4 px-3">
                      <div className="h-6 w-14 rounded-md bg-slate-100" />
                    </td>
                    <td className="py-4 px-3">
                      <div className="h-4 w-20 rounded bg-slate-200 ml-auto" />
                    </td>
                    <td className="py-4 px-3">
                      <div className="h-5 w-5 rounded bg-slate-100 mx-auto" />
                    </td>
                    <td className="py-4 px-3">
                      <div className="h-6 w-16 rounded-full bg-slate-100" />
                    </td>
                    <td className="py-4 pl-3 pr-5">
                      <div className="h-7 w-24 rounded-md bg-slate-100 ml-auto" />
                    </td>
                  </tr>
                ))
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <div className="flex flex-col items-center justify-center gap-2.5 text-[#64748B]">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F9]">
                        <SearchX className="h-6 w-6 text-[#94A3B8]" />
                      </div>
                      <p className="text-[14px] font-semibold text-[#0F172A]">
                        조건에 일치하는 지출 내역이 없습니다
                      </p>
                      <p className="text-[12px]">
                        검색어 또는 필터 조건을 변경하거나 새 영수증을 등록해 주세요.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setTestMode('normal');
                          setDepartmentFilter('all');
                          setCategoryFilter('all');
                          setStatusFilter('all');
                          setSearchQuery('');
                        }}
                        className="mt-1 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        필터 초기화
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => {
                  const statusStyle =
                    row.status === 'pending'
                      ? {
                          bg: 'bg-[#FEF3C7] text-[#C2410C]',
                          dot: 'bg-[#EA580C]',
                        }
                      : row.status === 'approved'
                      ? {
                          bg: 'bg-[#DCFCE7] text-[#15803D]',
                          dot: 'bg-[#16A34A]',
                        }
                      : row.status === 'rejected'
                      ? {
                          bg: 'bg-[#FEE2E2] text-[#DC2626]',
                          dot: 'bg-[#DC2626]',
                        }
                      : {
                          bg: 'bg-[#F1F5F9] text-[#475569]',
                          dot: 'bg-[#64748B]',
                        };

                  const showAdminButtons =
                    effectiveRole === 'admin' && row.status === 'pending';

                  return (
                    <tr
                      key={row.id}
                      onClick={() => onOpenDetail(row)}
                      className="transition-colors hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <td
                        className="py-3.5 pl-5 pr-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(row.id)}
                          onChange={() => toggleRow(row.id)}
                          className="h-4 w-4 rounded border-[#CBD5E1] accent-[#2563EB] cursor-pointer"
                          aria-label={`${row.merchant_name} 선택`}
                        />
                      </td>
                      <td className="py-3.5 px-3 text-[#334155] tabular-nums whitespace-nowrap">
                        {toSeoulDateString(row.spent_at)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-semibold text-[#0F172A] leading-tight">
                          {row.user_name}
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          {row.department_name}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-medium text-[#0F172A] max-w-[220px] truncate">
                        {row.merchant_name}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                          {row.category_name}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatKRW(row.total_amount)}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDetail(row);
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                          title="영수증 미리보기"
                        >
                          <FileText className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle.bg}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                          />
                          <span>{getStatusLabel(row.status)}</span>
                        </span>
                      </td>
                      <td
                        className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(row)}
                            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                          >
                            상세
                          </button>
                          {showAdminButtons && (
                            <>
                              <button
                                type="button"
                                onClick={() => void onQuickApprove(row)}
                                className="rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
                              >
                                승인
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenDetail(row, true)}
                                className="rounded-lg border border-[#FECACA] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                              >
                                반려
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer matching Screen 2 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E2E8F0] px-5 py-3.5 text-[12px] text-[#64748B]">
          <div className="tabular-nums">
            {filteredRows.length === 0
              ? '총 0건 표시'
              : `총 ${filteredRows.length}건 중 ${(safePage - 1) * PAGE_SIZE + 1}-${Math.min(
                  safePage * PAGE_SIZE,
                  filteredRows.length
                )} 표시`}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
              aria-label="이전 페이지"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {Array.from({ length: totalPages }).map((_, i) => {
              const pNum = i + 1;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-[12px] font-semibold tabular-nums transition-colors cursor-pointer ${
                    pNum === safePage
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {pNum}
                </button>
              );
            })}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
              aria-label="다음 페이지"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
