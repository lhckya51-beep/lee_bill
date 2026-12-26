import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronDown,
  CreditCard,
  Download,
  FileSpreadsheet,
  Printer,
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Category,
  Department,
  Expense,
  MonthlyHistoryPoint,
} from '../types/expense';
import { DEMO_HISTORICAL_MONTHLY } from '../data/mockData';
import {
  daysBetweenSeoul,
  downloadExpensesCsv,
  formatCompactKRW,
  formatKRW,
  formatMonthLabel,
  getPreviousYearMonth,
  getSeoulYearMonth,
  toSeoulDateString,
} from '../utils/format';
import { ErrorBanner } from './FeedbackUI';

interface DashboardScreenProps {
  expenses: Expense[];
  departments: Department[];
  categories: Category[];
  selectedMonth: string;
  isSupabaseConnected: boolean;
  onSelectExpense: (expense: Expense) => void;
  onGoToList: () => void;
  onRefresh?: () => void;
}

interface FlaggedItem {
  expense: Expense;
  tag: '고액 결제' | '중복 의심' | '승인대기 지연';
  detailText: string;
  priority: number;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  expenses,
  departments,
  categories,
  selectedMonth,
  isSupabaseConnected,
  onSelectExpense,
  onGoToList,
  onRefresh,
}) => {
  const [showErrorTest, setShowErrorTest] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);

  const totalBudget = useMemo(
    () =>
      departments.reduce((sum, d) => sum + (Number(d.monthly_budget) || 0), 0) ||
      20_000_000,
    [departments]
  );

  // Filter selected month expenses
  const monthExpenses = useMemo(
    () => expenses.filter((e) => getSeoulYearMonth(e.spent_at) === selectedMonth),
    [expenses, selectedMonth]
  );

  // Spend counting approved + pending (excludes rejected & draft)
  const countableExpenses = useMemo(
    () =>
      monthExpenses.filter(
        (e) => e.status === 'approved' || e.status === 'pending'
      ),
    [monthExpenses]
  );

  const currentMonthTotal = useMemo(
    () => countableExpenses.reduce((sum, e) => sum + e.total_amount, 0),
    [countableExpenses]
  );

  const approvedCount = monthExpenses.filter((e) => e.status === 'approved').length;
  const pendingCount = monthExpenses.filter((e) => e.status === 'pending').length;
  const rejectedCount = monthExpenses.filter((e) => e.status === 'rejected').length;
  const processedCount = approvedCount + pendingCount + rejectedCount;

  const executionRate = totalBudget > 0 ? (currentMonthTotal / totalBudget) * 100 : 0;
  const remainingBudget = totalBudget - currentMonthTotal;
  const avgSpend =
    countableExpenses.length > 0
      ? Math.round(currentMonthTotal / countableExpenses.length)
      : 0;

  // 6-month trend data
  const sixMonthData: MonthlyHistoryPoint[] = useMemo(() => {
    const months = [
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ];

    if (isSupabaseConnected) {
      return months.map((mk) => {
        const sum = expenses
          .filter(
            (e) =>
              getSeoulYearMonth(e.spent_at) === mk &&
              (e.status === 'approved' || e.status === 'pending')
          )
          .reduce((acc, e) => acc + e.total_amount, 0);
        return {
          monthKey: mk,
          label: `${Number(mk.slice(5))}월`,
          amount: sum,
          budget: totalBudget,
        };
      });
    }

    return DEMO_HISTORICAL_MONTHLY.map((pt) => {
      if (pt.monthKey === selectedMonth) {
        return { ...pt, amount: currentMonthTotal, budget: totalBudget };
      }
      return { ...pt, budget: totalBudget };
    });
  }, [isSupabaseConnected, expenses, selectedMonth, currentMonthTotal, totalBudget]);

  // Previous month delta calculation
  const prevMonthKey = getPreviousYearMonth(selectedMonth);
  const prevMonthTotal = useMemo(() => {
    const found = sixMonthData.find((p) => p.monthKey === prevMonthKey);
    return found ? found.amount : 0;
  }, [sixMonthData, prevMonthKey]);

  const totalDeltaPct =
    prevMonthTotal > 0
      ? ((currentMonthTotal - prevMonthTotal) / prevMonthTotal) * 100
      : 0;

  const prevAvgBaseline = prevMonthTotal > 0 ? prevMonthTotal / 139 : avgSpend;
  const avgDeltaPct =
    prevAvgBaseline > 0 ? ((avgSpend - prevAvgBaseline) / prevAvgBaseline) * 100 : 0;

  // Category Donut Chart Data
  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    for (const c of categories) totals.set(c.id, 0);

    for (const e of countableExpenses) {
      totals.set(e.category_id, (totals.get(e.category_id) || 0) + e.total_amount);
    }

    const totalSum = Array.from(totals.values()).reduce((a, b) => a + b, 0);
    return categories
      .map((cat) => {
        const value = totals.get(cat.id) || 0;
        const pct = totalSum > 0 ? Math.round((value / totalSum) * 100) : 0;
        return {
          id: cat.id,
          name: cat.name,
          value,
          pct,
          color: cat.color_hex || '#64748B',
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [categories, countableExpenses]);

  // Department budget execution rows
  const departmentUsage = useMemo(() => {
    return departments
      .map((dept) => {
        const used = countableExpenses
          .filter((e) => e.department_id === dept.id)
          .reduce((sum, e) => sum + e.total_amount, 0);
        const budget = Number(dept.monthly_budget) || 0;
        const pct = budget > 0 ? Math.round((used / budget) * 100) : 0;
        return { dept, used, budget, pct, isAlert: pct >= 85 };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [departments, countableExpenses]);

  // Flagged items TOP 4 (high amount, duplicate, delayed pending)
  const topFlagged: FlaggedItem[] = useMemo(() => {
    const items: FlaggedItem[] = [];
    const seenIds = new Set<string>();
    const refDate = selectedMonth === '2026-12' ? '2026-12-26' : `${selectedMonth}-28`;

    // Duplicate detection map: merchant + date + total
    const dupCounts = new Map<string, number>();
    for (const e of monthExpenses) {
      if (e.status === 'rejected') continue;
      const key = `${e.merchant_name.trim()}|${toSeoulDateString(e.spent_at)}|${e.total_amount}`;
      dupCounts.set(key, (dupCounts.get(key) || 0) + 1);
    }

    for (const e of monthExpenses) {
      if (e.status === 'approved' || e.status === 'rejected' || e.status === 'draft') {
        continue;
      }
      const key = `${e.merchant_name.trim()}|${toSeoulDateString(e.spent_at)}|${e.total_amount}`;
      const dupCount = dupCounts.get(key) || 0;
      const elapsedDays = daysBetweenSeoul(e.spent_at, refDate);
      const shortDate = toSeoulDateString(e.spent_at).slice(5);

      if (dupCount >= 2 && !seenIds.has(e.id)) {
        // Avoid adding both identical duplicate cards separately
        const alreadySameDup = items.some(
          (i) =>
            i.tag === '중복 의심' &&
            i.expense.merchant_name === e.merchant_name &&
            toSeoulDateString(i.expense.spent_at) === toSeoulDateString(e.spent_at)
        );
        if (!alreadySameDup) {
          seenIds.add(e.id);
          items.push({
            expense: e,
            tag: '중복 의심',
            detailText: `${e.user_name} (${e.department_name}) · ${formatKRW(
              e.total_amount
            )} · 동일 일자 ${dupCount}건`,
            priority: 2,
          });
          continue;
        }
      }

      if (e.total_amount >= 300_000 && !seenIds.has(e.id)) {
        seenIds.add(e.id);
        items.push({
          expense: e,
          tag: '고액 결제',
          detailText: `${e.user_name} (${e.department_name}) · ${formatKRW(
            e.total_amount
          )} · ${shortDate}`,
          priority: e.total_amount >= 450_000 ? 1 : 4,
        });
        continue;
      }

      if (elapsedDays >= 4 && !seenIds.has(e.id)) {
        seenIds.add(e.id);
        items.push({
          expense: e,
          tag: '승인대기 지연',
          detailText: `${e.user_name} (${e.department_name}) · ${formatKRW(
            e.total_amount
          )} · ${elapsedDays}일 경과`,
          priority: 3,
        });
      }
    }

    return items.sort((a, b) => a.priority - b.priority).slice(0, 4);
  }, [monthExpenses, selectedMonth]);

  const yDomainMax = Math.max(
    totalBudget * 1.18,
    ...sixMonthData.map((d) => d.amount * 1.15),
    24_000_000
  );

  return (
    <div className="space-y-5">
      {/* Subheader matching Screen 3 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[14px] text-[#64748B]">
          {formatMonthLabel(selectedMonth)} 전사 법인카드 정산 실시간 집계
        </p>

        <div className="flex items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={() => setShowErrorTest((prev) => !prev)}
            className={`rounded-lg border px-3.5 py-2 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              showErrorTest
                ? 'border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C]'
                : 'border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2]'
            }`}
          >
            집계 오류 배너 테스트
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setDownloadMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>월별 리포트 다운로드 (PDF/CSV)</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>

            {downloadMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-[#E2E8F0] bg-white py-1 shadow-lg z-30 animate-fade-in-scale">
                <button
                  type="button"
                  onClick={() => {
                    setDownloadMenuOpen(false);
                    downloadExpensesCsv(
                      monthExpenses,
                      `smart_expence_report_${selectedMonth}.csv`
                    );
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />
                  <span>CSV 리포트 다운로드</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDownloadMenuOpen(false);
                    window.print();
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <Printer className="h-4 w-4 text-[#2563EB]" />
                  <span>PDF 리포트 인쇄/저장</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Simulated aggregation error banner */}
      {showErrorTest && (
        <ErrorBanner
          title="월별 통계 집계 오류"
          message="일시적인 집계 쿼리 타임아웃으로 최신 데이터가 일부 누락되었을 수 있습니다. 다시 시도 버튼을 눌러 최신 집계를 불러오세요."
          onRetry={() => {
            setShowErrorTest(false);
            onRefresh?.();
          }}
          onDismiss={() => setShowErrorTest(false)}
        />
      )}

      {/* Row 1: 4 KPI Cards matching Screen 3 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[#64748B]">
              이번 달 총 지출
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB] shrink-0">
              <Wallet className="h-[18px] w-[18px]" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-[26px] font-bold tracking-tight text-[#0F172A] tabular-nums leading-tight">
              {formatKRW(currentMonthTotal)}
            </div>
            <div className="mt-1.5 text-[12px] font-semibold tabular-nums">
              {prevMonthTotal > 0 ? (
                <span
                  className={
                    totalDeltaPct <= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }
                >
                  전월 대비 {totalDeltaPct <= 0 ? '▼' : '▲'}
                  {Math.abs(totalDeltaPct).toFixed(1)}%
                </span>
              ) : (
                <span className="text-[#64748B]">전월 비교 데이터 없음</span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[#64748B]">
              예산 대비 집행률
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB] shrink-0">
              <CreditCard className="h-[18px] w-[18px]" />
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[26px] font-bold tracking-tight text-[#0F172A] tabular-nums leading-tight">
                {executionRate.toFixed(1)}%
              </span>
              <span className="text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                {remainingBudget >= 0
                  ? `잔여 ${formatKRW(remainingBudget)}`
                  : `초과 ${formatKRW(Math.abs(remainingBudget))}`}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  executionRate >= 90 ? 'bg-[#DC2626]' : 'bg-[#2563EB]'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, executionRate))}%` }}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-[#64748B] tabular-nums">
              총 예산 {formatKRW(totalBudget)} 기준
            </div>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[#64748B]">
              총 처리 건수
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB] shrink-0">
              <ReceiptText className="h-[18px] w-[18px]" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-[26px] font-bold tracking-tight text-[#0F172A] tabular-nums leading-tight">
              {processedCount}건
            </div>
            <div className="mt-1.5 text-[12px] text-[#64748B] tabular-nums">
              승인완료 {approvedCount} · 대기 {pendingCount} · 반려 {rejectedCount}
            </div>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[#64748B]">
              건당 평균 지출
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB] shrink-0">
              <TrendingUp className="h-[18px] w-[18px]" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-[26px] font-bold tracking-tight text-[#0F172A] tabular-nums leading-tight">
              {formatKRW(avgSpend)}
            </div>
            <div className="mt-1.5 text-[12px] font-semibold tabular-nums">
              {countableExpenses.length > 0 && prevAvgBaseline > 0 ? (
                <span
                  className={
                    avgDeltaPct > 0 ? 'text-[#C2410C]' : 'text-[#16A34A]'
                  }
                >
                  전월 대비 {avgDeltaPct > 0 ? '▲' : '▼'}
                  {Math.abs(avgDeltaPct).toFixed(1)}%
                </span>
              ) : (
                <span className="text-[#64748B]">승인·대기 건 기준 평균</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Charts 7:3 ratio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: 6-Month Bar Chart */}
        <section className="lg:col-span-8 flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[17px] font-bold text-[#0F172A]">
                최근 6개월 지출 추이
              </h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                2026년 7월 ~ 12월 월별 총액 및 예산 기준선
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px] font-medium text-[#475569] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                <span>실제 지출</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#DC2626]">
                <span className="w-4 border-t-2 border-dashed border-[#EF4444]" />
                <span>월 예산 ({formatCompactKRW(totalBudget).replace('.0', '')})</span>
              </span>
            </div>
          </div>

          <div className="h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sixMonthData}
                margin={{ top: 28, right: 20, left: 0, bottom: 4 }}
                barCategoryGap="30%"
              >
                <XAxis
                  dataKey="label"
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  tick={({ x, y, payload }) => {
                    const isCurrent =
                      payload.value === `${Number(selectedMonth.slice(5))}월`;
                    return (
                      <text
                        x={x}
                        y={Number(y) + 16}
                        textAnchor="middle"
                        fill={isCurrent ? '#2563EB' : '#475569'}
                        fontSize={12}
                        fontWeight={isCurrent ? 700 : 500}
                      >
                        {payload.value}
                      </text>
                    );
                  }}
                />
                <YAxis hide domain={[0, yDomainMax]} />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  formatter={(value: unknown) => [
                    formatKRW(Number(value) || 0),
                    '월 지출 총액',
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 8px 20px -6px rgba(15,23,42,0.12)',
                    fontSize: 12,
                  }}
                />
                <ReferenceLine
                  y={totalBudget}
                  stroke="#EF4444"
                  strokeDasharray="5 5"
                  strokeWidth={1.5}
                  label={{
                    value: `예산 ${formatKRW(totalBudget)}`,
                    position: 'insideTopRight',
                    fill: '#DC2626',
                    fontSize: 11,
                    fontWeight: 600,
                    offset: -18,
                  }}
                />
                <Bar dataKey="amount" radius={[8, 8, 2, 2]} maxBarSize={54}>
                  {sixMonthData.map((entry) => (
                    <Cell
                      key={entry.monthKey}
                      fill={
                        entry.monthKey === selectedMonth ? '#2563EB' : '#81A6F8'
                      }
                    />
                  ))}
                  <LabelList
                    dataKey="amount"
                    position="top"
                    formatter={(val: unknown) => formatCompactKRW(Number(val) || 0)}
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      fill: '#475569',
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right: Category Donut Chart */}
        <section className="lg:col-span-4 flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="mb-2">
            <h2 className="text-[17px] font-bold text-[#0F172A]">
              카테고리별 지출 비중
            </h2>
            <p className="text-[12px] text-[#64748B] mt-0.5">
              {Number(selectedMonth.slice(5))}월 승인·대기 합산 기준
            </p>
          </div>

          <div className="relative h-[196px] w-full flex items-center justify-center my-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={
                    categoryBreakdown.some((c) => c.value > 0)
                      ? categoryBreakdown
                      : [{ id: 'empty', name: '데이터 없음', value: 1, color: '#E2E8F0', pct: 0 }]
                  }
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={categoryBreakdown.some((c) => c.value > 0) ? 1.5 : 0}
                  stroke="none"
                >
                  {(categoryBreakdown.some((c) => c.value > 0)
                    ? categoryBreakdown
                    : [{ id: 'empty', name: '데이터 없음', value: 1, color: '#E2E8F0', pct: 0 }]
                  ).map((entry) => (
                    <Cell key={entry.id} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatKRW(Number(value) || 0),
                    String(name),
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[14px] font-bold text-[#0F172A]">
                총 {categories.length}종
              </span>
              <span className="text-[12px] font-medium text-[#64748B] tabular-nums">
                {categoryBreakdown.some((c) => c.value > 0) ? '100%' : '0%'}
              </span>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-auto space-y-2 pt-2">
            {categoryBreakdown.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-[13px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate text-[#334155] font-medium">
                    {item.name}
                  </span>
                </div>
                <span className="font-bold text-[#0F172A] tabular-nums shrink-0">
                  {item.pct}%
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Row 3: Department Budget Bars + TOP 4 Flagged Items (5:5 ratio) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Department Budget Usage */}
        <section className="lg:col-span-6 rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[17px] font-bold text-[#0F172A]">
                부서별 예산 집행 현황
              </h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                departments.monthly_budget 대비 사용률
              </p>
            </div>
            <span className="inline-flex items-center rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-1 text-[11px] font-semibold text-[#C2410C] whitespace-nowrap">
              임계치 85% 주의
            </span>
          </div>

          <div className="space-y-4">
            {departmentUsage.map(({ dept, used, budget, pct, isAlert }) => {
              const barColor = isAlert
                ? 'bg-[#DC2626]'
                : pct < 56
                ? 'bg-[#15803D]'
                : 'bg-[#2563EB]';
              return (
                <div key={dept.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-[#0F172A] truncate">
                        {dept.name}
                      </span>
                      {isAlert && (
                        <span className="inline-flex items-center rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-bold text-[#DC2626] whitespace-nowrap">
                          예산 초과 주의
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[12px] font-semibold tabular-nums whitespace-nowrap ${
                        isAlert ? 'text-[#DC2626]' : 'text-[#475569]'
                      }`}
                    >
                      {pct}% ({formatKRW(used)} / {formatKRW(budget)})
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: TOP 4 Items Needing Review */}
        <section className="lg:col-span-6 rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[17px] font-bold text-[#0F172A]">
                확인 필요 항목 TOP 4
              </h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                이상 징후 및 장기 미처리 건 우선 검토
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToList}
              className="text-[12px] font-semibold text-[#2563EB] hover:underline whitespace-nowrap cursor-pointer"
            >
              전체 보기
            </button>
          </div>

          {topFlagged.length === 0 ? (
            <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-[13px] text-[#64748B]">
              현재 즉시 검토가 필요한 이상 징후 항목이 없습니다.
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {topFlagged.map(({ expense, tag, detailText }) => {
                const tagClass =
                  tag === '고액 결제'
                    ? 'bg-[#FEE2E2] text-[#DC2626]'
                    : tag === '중복 의심'
                    ? 'bg-[#FEF3C7] text-[#B45309]'
                    : 'bg-[#FFEDD5] text-[#C2410C]';
                return (
                  <div
                    key={`${expense.id}-${tag}`}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[10px] font-bold ${tagClass}`}
                        >
                          {tag}
                        </span>
                        <span className="truncate text-[14px] font-bold text-[#0F172A]">
                          {expense.merchant_name}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[12px] text-[#64748B] tabular-nums">
                        {detailText}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectExpense(expense)}
                      className="shrink-0 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
                    >
                      상세 확인
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
