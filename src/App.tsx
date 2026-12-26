/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SupabaseClient } from '@supabase/supabase-js';
import { AlertCircle, Database } from 'lucide-react';
import {
  ActiveScreen,
  Category,
  Department,
  Expense,
  ExpenseStatus,
  Profile,
  SupabaseConfig,
  ToastItem,
  UserRole,
} from './types/expense';
import {
  DEMO_ADMIN_PROFILE,
  DEMO_CATEGORIES,
  DEMO_DEPARTMENTS,
  DEMO_EMPLOYEE_PROFILE,
  DEMO_EXPENSES,
} from './data/mockData';
import {
  clearSupabaseConfig,
  createDynamicSupabaseClient,
  fetchExpensesFromSupabase,
  fetchReferenceData,
  fetchUserProfile,
  getActiveSupabaseConfig,
  reviewExpenseInSupabase,
  saveSupabaseConfig,
} from './lib/supabase';
import { getSeoulYearMonth } from './utils/format';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { SupabaseModal } from './components/SupabaseModal';
import { AuthModal } from './components/AuthModal';
import { ReceiptUploadScreen } from './components/ReceiptUploadScreen';
import { ExpenseListScreen } from './components/ExpenseListScreen';
import { ExpenseDetailDrawer } from './components/ExpenseDetailDrawer';
import { DashboardScreen } from './components/DashboardScreen';
import { ToastContainer } from './components/FeedbackUI';

const AVAILABLE_MONTHS = [
  '2026-12',
  '2026-11',
  '2026-10',
  '2026-09',
  '2026-08',
  '2026-07',
];

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('upload');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Supabase connection state
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() =>
    getActiveSupabaseConfig()
  );
  const [supabaseClient, setSupabaseClient] = useState<SupabaseClient | null>(null);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);
  const [connectionWarning, setConnectionWarning] = useState<string | null>(null);
  const [supabaseModalOpen, setSupabaseModalOpen] = useState<boolean>(false);

  // Auth state
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [demoRole, setDemoRole] = useState<UserRole>('admin');
  const [supabaseProfile, setSupabaseProfile] = useState<Profile | null>(null);

  // Domain data state (defaults to demo data so app never crashes/white-screens)
  const [departments, setDepartments] = useState<Department[]>(DEMO_DEPARTMENTS);
  const [categories, setCategories] = useState<Category[]>(DEMO_CATEGORIES);
  const [expenses, setExpenses] = useState<Expense[]>(DEMO_EXPENSES);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Detail drawer state
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [drawerRejectMode, setDrawerRejectMode] = useState<boolean>(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (type: ToastItem['type'], title: string, message?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load all data from a Supabase client instance with safe fallback
  const loadFromSupabase = useCallback(
    async (client: SupabaseClient) => {
      setDataLoading(true);
      setDataError(null);
      setConnectionWarning(null);

      try {
        const refRes = await fetchReferenceData(client);
        if (refRes.error) {
          setIsSupabaseConnected(false);
          setConnectionWarning(
            `Supabase 연결 오류로 데모 모드로 표시 중입니다 (${refRes.error})`
          );
          setDepartments(DEMO_DEPARTMENTS);
          setCategories(DEMO_CATEGORIES);
          setExpenses(DEMO_EXPENSES);
          return;
        }

        const nextDepts =
          refRes.departments.length > 0 ? refRes.departments : DEMO_DEPARTMENTS;
        const nextCats =
          refRes.categories.length > 0 ? refRes.categories : DEMO_CATEGORIES;

        setDepartments(nextDepts);
        setCategories(nextCats);
        setIsSupabaseConnected(true);

        const {
          data: { session },
        } = await client.auth.getSession();

        if (session?.user) {
          setIsAuthenticated(true);
          const profRes = await fetchUserProfile(client, session.user, nextDepts);
          if (profRes.error) {
            setDataError(profRes.error);
          } else if (profRes.profile) {
            setSupabaseProfile(profRes.profile);
          }
        } else {
          setIsAuthenticated(false);
          setSupabaseProfile(null);
        }

        const expRes = await fetchExpensesFromSupabase(client, nextDepts, nextCats);
        if (expRes.error) {
          setDataError(expRes.error);
        } else {
          setExpenses(expRes.expenses);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '네트워크 오류';
        setIsSupabaseConnected(false);
        setConnectionWarning(`Supabase 연결 확인 실패로 데모 모드로 폴백되었습니다: ${msg}`);
        setDepartments(DEMO_DEPARTMENTS);
        setCategories(DEMO_CATEGORIES);
        setExpenses(DEMO_EXPENSES);
      } finally {
        setDataLoading(false);
      }
    },
    []
  );

  // Initialize Supabase client from env/localStorage on boot
  useEffect(() => {
    const cfg = getActiveSupabaseConfig();
    setSupabaseConfig(cfg);
    if (cfg.source !== 'none') {
      const client = createDynamicSupabaseClient(cfg.url, cfg.anonKey);
      if (client) {
        setSupabaseClient(client);
        void loadFromSupabase(client);
      } else {
        setConnectionWarning(
          '저장된 Supabase URL 형식이 올바르지 않아 데모 모드로 실행 중입니다.'
        );
      }
    }
  }, [loadFromSupabase]);

  // Subscribe to Auth state changes when connected
  useEffect(() => {
    if (!supabaseClient) return;
    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setIsAuthenticated(true);
        void fetchUserProfile(supabaseClient, session.user, departments).then(
          (res) => {
            if (res.profile) setSupabaseProfile(res.profile);
          }
        );
      } else {
        setIsAuthenticated(false);
        setSupabaseProfile(null);
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [supabaseClient, departments]);

  const activeProfile: Profile = useMemo(() => {
    if (isSupabaseConnected && supabaseProfile) return supabaseProfile;
    return demoRole === 'admin' ? DEMO_ADMIN_PROFILE : DEMO_EMPLOYEE_PROFILE;
  }, [isSupabaseConnected, supabaseProfile, demoRole]);

  const effectiveRole: UserRole = activeProfile.role;

  const pendingNotifications = useMemo(
    () =>
      expenses
        .filter(
          (e) =>
            e.status === 'pending' &&
            getSeoulYearMonth(e.spent_at) === selectedMonth
        )
        .slice(0, 8),
    [expenses, selectedMonth]
  );

  // Save & apply Supabase config from modal
  const handleSaveSupabaseConfig = async (url: string, anonKey: string) => {
    saveSupabaseConfig(url, anonKey);
    const nextCfg: SupabaseConfig = { url, anonKey, source: 'localStorage' };
    setSupabaseConfig(nextCfg);
    const client = createDynamicSupabaseClient(url, anonKey);
    setSupabaseClient(client);
    if (client) {
      await loadFromSupabase(client);
      pushToast('success', 'Supabase 연결 완료', '실시간 DB 및 Storage가 적용되었습니다.');
    }
  };

  // Reset to demo mode
  const handleResetToDemo = () => {
    clearSupabaseConfig();
    const envCfg = getActiveSupabaseConfig();
    setSupabaseConfig(envCfg);
    setSupabaseClient(null);
    setIsSupabaseConnected(false);
    setIsAuthenticated(false);
    setSupabaseProfile(null);
    setConnectionWarning(null);
    setDataError(null);
    setDepartments(DEMO_DEPARTMENTS);
    setCategories(DEMO_CATEGORIES);
    setExpenses(DEMO_EXPENSES);
    pushToast('info', '데모 모드로 전환됨', '목업 데이터로 3개 화면을 탐색할 수 있습니다.');
  };

  const handleSignOut = async () => {
    if (isSupabaseConnected && supabaseClient) {
      await supabaseClient.auth.signOut();
      setIsAuthenticated(false);
      setSupabaseProfile(null);
      pushToast('info', '로그아웃 완료', '계정에서 안전하게 로그아웃했습니다.');
    } else {
      setDemoRole((r) => (r === 'admin' ? 'employee' : 'admin'));
      pushToast(
        'info',
        '데모 계정 전환',
        `${demoRole === 'admin' ? 'employee (박지훈)' : 'admin (김서연)'} 계정으로 전환했습니다.`
      );
    }
  };

  const handleExpenseSaved = (newExpense: Expense, status: ExpenseStatus) => {
    setExpenses((prev) => [newExpense, ...prev]);
    if (status === 'pending') {
      const m = getSeoulYearMonth(newExpense.spent_at);
      if (AVAILABLE_MONTHS.includes(m)) setSelectedMonth(m);
    }
  };

  const handleApproveExpense = async (expense: Expense) => {
    if (isSupabaseConnected && supabaseClient) {
      if (!isAuthenticated) {
        setAuthModalOpen(true);
        return;
      }
      const res = await reviewExpenseInSupabase(supabaseClient, {
        expenseId: expense.id,
        status: 'approved',
        reviewerId: activeProfile.id,
      });
      if (res.error) {
        pushToast('error', '승인 처리 실패', res.error);
        return;
      }
    }

    const nowIso = new Date().toISOString();
    setExpenses((prev) =>
      prev.map((item) =>
        item.id === expense.id
          ? {
              ...item,
              status: 'approved',
              reject_reason: null,
              reviewed_by: activeProfile.id,
              reviewer_name: activeProfile.name,
              reviewed_at: nowIso,
              updated_at: nowIso,
            }
          : item
      )
    );
    setSelectedExpense((prev) =>
      prev && prev.id === expense.id
        ? {
            ...prev,
            status: 'approved',
            reject_reason: null,
            reviewed_by: activeProfile.id,
            reviewer_name: activeProfile.name,
            reviewed_at: nowIso,
          }
        : prev
    );
    pushToast('success', '승인 완료', `${expense.merchant_name} 정산 건을 승인했습니다.`);
  };

  const handleRejectExpense = async (expense: Expense, reason: string) => {
    if (isSupabaseConnected && supabaseClient) {
      if (!isAuthenticated) {
        setAuthModalOpen(true);
        return;
      }
      const res = await reviewExpenseInSupabase(supabaseClient, {
        expenseId: expense.id,
        status: 'rejected',
        reviewerId: activeProfile.id,
        rejectReason: reason,
      });
      if (res.error) {
        pushToast('error', '반려 처리 실패', res.error);
        return;
      }
    }

    const nowIso = new Date().toISOString();
    setExpenses((prev) =>
      prev.map((item) =>
        item.id === expense.id
          ? {
              ...item,
              status: 'rejected',
              reject_reason: reason,
              reviewed_by: activeProfile.id,
              reviewer_name: activeProfile.name,
              reviewed_at: nowIso,
              updated_at: nowIso,
            }
          : item
      )
    );
    setSelectedExpense((prev) =>
      prev && prev.id === expense.id
        ? {
            ...prev,
            status: 'rejected',
            reject_reason: reason,
            reviewed_by: activeProfile.id,
            reviewer_name: activeProfile.name,
            reviewed_at: nowIso,
          }
        : prev
    );
    pushToast('warning', '반려 확정', `${expense.merchant_name} 정산 건이 반려되었습니다.`);
  };

  const openDetail = (expense: Expense, startInRejectMode = false) => {
    setDrawerRejectMode(startInRejectMode);
    setSelectedExpense(expense);
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        activeScreen={activeScreen}
        onSelectScreen={setActiveScreen}
        profile={activeProfile}
        isSupabaseConnected={isSupabaseConnected}
        isAuthenticated={isAuthenticated}
        onOpenSupabaseModal={() => setSupabaseModalOpen(true)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onSignOut={() => void handleSignOut()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <Header
          activeScreen={activeScreen}
          selectedMonth={selectedMonth}
          availableMonths={AVAILABLE_MONTHS}
          onChangeMonth={setSelectedMonth}
          isSupabaseConnected={isSupabaseConnected}
          onOpenSupabaseModal={() => setSupabaseModalOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          pendingNotifications={pendingNotifications}
          onSelectExpense={(exp) => openDetail(exp)}
          onGoToList={() => setActiveScreen('list')}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-4">
          {/* Demo / Connection Fallback Warning Banner */}
          {connectionWarning && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-[12px] text-[#92400E] no-print">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#D97706]" />
                <span>{connectionWarning}</span>
              </div>
              <button
                type="button"
                onClick={() => setSupabaseModalOpen(true)}
                className="inline-flex items-center gap-1 font-semibold underline hover:text-[#78350F] whitespace-nowrap cursor-pointer"
              >
                <Database className="h-3.5 w-3.5" />
                <span>연결 설정 확인</span>
              </button>
            </div>
          )}

          {activeScreen === 'upload' && (
            <ReceiptUploadScreen
              profile={activeProfile}
              departments={departments}
              categories={categories}
              expenses={expenses}
              supabaseClient={supabaseClient}
              isSupabaseConnected={isSupabaseConnected}
              isAuthenticated={isAuthenticated}
              onOpenAuthModal={() => setAuthModalOpen(true)}
              onExpenseSaved={handleExpenseSaved}
              onNotify={pushToast}
              onNavigateToList={() => setActiveScreen('list')}
            />
          )}

          {activeScreen === 'list' && (
            <ExpenseListScreen
              expenses={expenses}
              departments={departments}
              categories={categories}
              selectedMonth={selectedMonth}
              isSupabaseConnected={isSupabaseConnected}
              effectiveRole={effectiveRole}
              onChangeDemoRole={setDemoRole}
              onOpenDetail={openDetail}
              onQuickApprove={handleApproveExpense}
              onGoToUpload={() => setActiveScreen('upload')}
              loading={dataLoading}
              loadError={dataError}
              onRetryLoad={() => {
                if (supabaseClient) void loadFromSupabase(supabaseClient);
              }}
            />
          )}

          {activeScreen === 'dashboard' && (
            <DashboardScreen
              expenses={expenses}
              departments={departments}
              categories={categories}
              selectedMonth={selectedMonth}
              isSupabaseConnected={isSupabaseConnected}
              onSelectExpense={(exp) => openDetail(exp)}
              onGoToList={() => setActiveScreen('list')}
              onRefresh={() => {
                if (supabaseClient) void loadFromSupabase(supabaseClient);
              }}
            />
          )}
        </main>
      </div>

      {/* Right Slide-Over Expense Detail Drawer */}
      <ExpenseDetailDrawer
        expense={selectedExpense}
        onClose={() => {
          setSelectedExpense(null);
          setDrawerRejectMode(false);
        }}
        effectiveRole={effectiveRole}
        supabaseClient={supabaseClient}
        isSupabaseConnected={isSupabaseConnected}
        onApprove={handleApproveExpense}
        onReject={handleRejectExpense}
        initialRejectMode={drawerRejectMode}
      />

      {/* Supabase Connection Settings Modal */}
      <SupabaseModal
        open={supabaseModalOpen}
        onClose={() => setSupabaseModalOpen(false)}
        activeConfig={supabaseConfig}
        isConnected={isSupabaseConnected}
        onSaveAndApply={handleSaveSupabaseConfig}
        onResetToDemo={handleResetToDemo}
      />

      {/* Supabase Auth Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        supabaseClient={supabaseClient}
        departments={departments}
        onAuthSuccess={async () => {
          if (supabaseClient) {
            await loadFromSupabase(supabaseClient);
            pushToast('success', '로그인 성공', '사용자 정보 및 지출 내역을 불러왔습니다.');
          }
        }}
      />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
