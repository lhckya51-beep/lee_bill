import React from 'react';
import {
  BarChart3,
  Database,
  LogIn,
  LogOut,
  ReceiptText,
  ScanText,
  X,
} from 'lucide-react';
import { ActiveScreen, Profile } from '../types/expense';

interface SidebarProps {
  activeScreen: ActiveScreen;
  onSelectScreen: (screen: ActiveScreen) => void;
  profile: Profile;
  isSupabaseConnected: boolean;
  isAuthenticated: boolean;
  onOpenSupabaseModal: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveScreen;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'upload', label: '영수증 등록', icon: ScanText },
  { id: 'list', label: '지출 내역 목록', icon: ReceiptText },
  { id: 'dashboard', label: '월별 통계 대시보드', icon: BarChart3 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeScreen,
  onSelectScreen,
  profile,
  isSupabaseConnected,
  isAuthenticated,
  onOpenSupabaseModal,
  onOpenAuthModal,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}) => {
  const initial = (profile.name || '사').trim().charAt(0);
  const deptName = profile.department?.name || '경영지원팀';

  const sidebarContent = (
    <div className="flex h-full w-[240px] flex-col border-r border-[#E2E8F0] bg-white select-none">
      {/* Brand header */}
      <div className="flex h-[76px] items-center justify-between px-5">
        <button
          type="button"
          onClick={() => {
            onSelectScreen('upload');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#2563EB] text-white shadow-sm shadow-blue-600/20">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Smart Expence
            </div>
            <div className="truncate text-[11px] font-medium text-[#64748B] mt-0.5">
              법인카드·영수증 정산
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 lg:hidden"
          aria-label="메뉴 닫기"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation menu */}
      <nav className="flex-1 px-3 py-3 space-y-1" aria-label="주요 메뉴">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectScreen(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-[14px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#EFF6FF] font-semibold text-[#2563EB]'
                  : 'font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${
                  isActive ? 'text-[#2563EB]' : 'text-[#64748B]'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Supabase settings + Profile section */}
      <div className="border-t border-[#E2E8F0] px-4 py-4 space-y-3">
        {/* Supabase connection trigger */}
        <button
          type="button"
          onClick={() => {
            onOpenSupabaseModal();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left transition-colors hover:border-[#CBD5E1] hover:bg-[#F1F5F9] cursor-pointer"
        >
          <span className="flex items-center gap-2 text-[12px] font-medium text-[#334155] whitespace-nowrap">
            <Database className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
            <span>Supabase 설정</span>
          </span>
          <span
            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
              isSupabaseConnected
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : 'bg-[#E2E8F0] text-[#475569]'
            }`}
          >
            {isSupabaseConnected ? '연결됨' : '데모 모드'}
          </span>
        </button>

        {/* User profile */}
        <div className="flex items-center gap-3 px-0.5 pt-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[13px] font-bold text-[#2563EB]">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[13px] font-semibold text-[#0F172A]">
                {profile.name}
              </span>
              <span
                className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                  profile.role === 'admin'
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {profile.role}
              </span>
            </div>
            <div className="truncate text-[11px] text-[#64748B] mt-0.5">
              {deptName}
            </div>
          </div>
        </div>

        {/* Auth action button */}
        {isSupabaseConnected && !isAuthenticated ? (
          <button
            type="button"
            onClick={() => {
              onOpenAuthModal();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>로그인 / 회원가입</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC] cursor-pointer"
          >
            <LogOut className="h-4 w-4 text-[#64748B]" />
            <span>로그아웃</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
