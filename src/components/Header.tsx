import React, { useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, Database, Menu } from 'lucide-react';
import { ActiveScreen, Expense } from '../types/expense';
import { formatKRW, formatMonthLabel, toSeoulDateString } from '../utils/format';

interface HeaderProps {
  activeScreen: ActiveScreen;
  selectedMonth: string;
  availableMonths: string[];
  onChangeMonth: (month: string) => void;
  isSupabaseConnected: boolean;
  onOpenSupabaseModal: () => void;
  onOpenMobileMenu: () => void;
  pendingNotifications: Expense[];
  onSelectExpense: (expense: Expense) => void;
  onGoToList: () => void;
}

const SCREEN_TITLES: Record<ActiveScreen, string> = {
  upload: '영수증 등록',
  list: '지출 내역 목록',
  dashboard: '월별 통계 대시보드',
};

export const Header: React.FC<HeaderProps> = ({
  activeScreen,
  selectedMonth,
  availableMonths,
  onChangeMonth,
  isSupabaseConnected,
  onOpenSupabaseModal,
  onOpenMobileMenu,
  pendingNotifications,
  onSelectExpense,
  onGoToList,
}) => {
  const [monthOpen, setMonthOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const monthRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (monthRef.current && !monthRef.current.contains(e.target as Node)) {
        setMonthOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-[#475569] hover:bg-slate-100 lg:hidden cursor-pointer"
          aria-label="메뉴 열기"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate text-[19px] sm:text-[21px] font-bold tracking-tight text-[#0F172A]">
          {SCREEN_TITLES[activeScreen]}
        </h1>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {/* Supabase connection settings button + status badge */}
        <button
          type="button"
          onClick={onOpenSupabaseModal}
          className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
          title="Supabase 연결 설정"
        >
          <Database className="h-3.5 w-3.5 text-[#64748B]" />
          <span>Supabase 연결 설정</span>
          <span
            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
              isSupabaseConnected
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : 'bg-[#F1F5F9] text-[#475569]'
            }`}
          >
            {isSupabaseConnected ? '연결됨' : '데모 모드'}
          </span>
        </button>

        {/* Month selector */}
        <div className="relative" ref={monthRef}>
          <button
            type="button"
            onClick={() => setMonthOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <span>{formatMonthLabel(selectedMonth)}</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
          </button>

          {monthOpen && (
            <div className="absolute right-0 mt-1.5 w-36 rounded-xl border border-[#E2E8F0] bg-white py-1 shadow-lg animate-fade-in-scale z-40">
              {availableMonths.map((month) => (
                <button
                  key={month}
                  type="button"
                  onClick={() => {
                    onChangeMonth(month);
                    setMonthOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3.5 py-2 text-[13px] tabular-nums transition-colors cursor-pointer ${
                    month === selectedMonth
                      ? 'bg-[#EFF6FF] font-semibold text-[#2563EB]'
                      : 'text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span>{formatMonthLabel(month)}</span>
                  {month === selectedMonth && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications bell */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => setBellOpen((prev) => !prev)}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-[#F8FAFC] cursor-pointer"
            aria-label="알림 보기"
          >
            <Bell className="h-[18px] w-[18px]" />
            {pendingNotifications.length > 0 && (
              <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-[#EF4444] ring-2 ring-white" />
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 mt-1.5 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E2E8F0] bg-white shadow-lg animate-fade-in-scale z-40 overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
                <span className="text-[13px] font-bold text-[#0F172A]">
                  승인 대기 알림 ({pendingNotifications.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    onGoToList();
                  }}
                  className="text-[12px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  전체 보기
                </button>
              </div>
              <div className="max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto">
                {pendingNotifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-[13px] text-[#64748B]">
                    확인할 승인 대기 내역이 없습니다.
                  </div>
                ) : (
                  pendingNotifications.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        onSelectExpense(item);
                      }}
                      className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-[#0F172A]">
                          {item.merchant_name}
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                          {item.user_name} · {toSeoulDateString(item.spent_at)}
                        </div>
                      </div>
                      <span className="shrink-0 text-[13px] font-bold text-[#2563EB] tabular-nums">
                        {formatKRW(item.total_amount)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
