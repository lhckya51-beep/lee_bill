import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  Category,
  Department,
  Expense,
  ExpenseStatus,
  Profile,
  SupabaseConfig,
} from '../types/expense';

const STORAGE_KEY = 'smart_expence_supabase_config';
const RECEIPT_BUCKET = 'receipts';

export interface StoredSupabaseConfig {
  url: string;
  anonKey: string;
}

export function getEnvSupabaseConfig(): StoredSupabaseConfig {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const anonKey =
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
  return { url, anonKey };
}

export function getStoredSupabaseConfig(): StoredSupabaseConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { url: '', anonKey: '' };
    const parsed = JSON.parse(raw) as Partial<StoredSupabaseConfig>;
    return {
      url: typeof parsed.url === 'string' ? parsed.url.trim() : '',
      anonKey: typeof parsed.anonKey === 'string' ? parsed.anonKey.trim() : '',
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

export function getActiveSupabaseConfig(): SupabaseConfig {
  const env = getEnvSupabaseConfig();
  if (env.url && env.anonKey) {
    return { url: env.url, anonKey: env.anonKey, source: 'env' };
  }
  const stored = getStoredSupabaseConfig();
  if (stored.url && stored.anonKey) {
    return { url: stored.url, anonKey: stored.anonKey, source: 'localStorage' };
  }
  return { url: '', anonKey: '', source: 'none' };
}

export function saveSupabaseConfig(url: string, anonKey: string): void {
  const payload: StoredSupabaseConfig = {
    url: url.trim().replace(/\/+$/, ''),
    anonKey: anonKey.trim(),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export function clearSupabaseConfig(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}

export function isValidSupabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createDynamicSupabaseClient(
  url: string,
  anonKey: string
): SupabaseClient | null {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey || !isValidSupabaseUrl(cleanUrl)) {
    return null;
  }
  try {
    return createClient(cleanUrl, cleanKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  } catch {
    return null;
  }
}

export interface ConnectionTestResult {
  ok: boolean;
  message: string;
  departmentCount?: number;
}

/**
 * Tests Supabase connectivity by selecting from the `departments` table.
 */
export async function testSupabaseConnection(
  url: string,
  anonKey: string
): Promise<ConnectionTestResult> {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();

  if (!cleanUrl || !cleanKey) {
    return { ok: false, message: 'Project URL과 Anon Key를 모두 입력해 주세요.' };
  }
  if (!isValidSupabaseUrl(cleanUrl)) {
    return {
      ok: false,
      message: '올바른 Project URL 형식(https://...supabase.co)을 입력해 주세요.',
    };
  }

  const client = createDynamicSupabaseClient(cleanUrl, cleanKey);
  if (!client) {
    return { ok: false, message: 'Supabase 클라이언트 생성에 실패했습니다.' };
  }

  try {
    const { data, error } = await client
      .from('departments')
      .select('id, name, monthly_budget')
      .limit(10);

    if (error) {
      return {
        ok: false,
        message: `departments 테이블 조회 실패: ${error.message}`,
      };
    }

    const count = data?.length ?? 0;
    return {
      ok: true,
      departmentCount: count,
      message: `연결 성공! departments 테이블에서 ${count}개 부서를 확인했습니다.`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '네트워크 오류가 발생했습니다.';
    return {
      ok: false,
      message: `연결 테스트 실패: ${msg}`,
    };
  }
}

export async function fetchReferenceData(client: SupabaseClient): Promise<{
  departments: Department[];
  categories: Category[];
  error: string | null;
}> {
  const [deptRes, catRes] = await Promise.all([
    client.from('departments').select('id, name, monthly_budget').order('name'),
    client
      .from('categories')
      .select('id, name, color_hex, sort_order')
      .order('sort_order', { ascending: true }),
  ]);

  if (deptRes.error) {
    return {
      departments: [],
      categories: [],
      error: `부서 정보 조회 실패: ${deptRes.error.message}`,
    };
  }
  if (catRes.error) {
    return {
      departments: (deptRes.data as Department[]) || [],
      categories: [],
      error: `카테고리 정보 조회 실패: ${catRes.error.message}`,
    };
  }

  return {
    departments: (deptRes.data as Department[]) || [],
    categories: (catRes.data as Category[]) || [],
    error: null,
  };
}

export async function fetchUserProfile(
  client: SupabaseClient,
  user: User,
  departments: Department[]
): Promise<{ profile: Profile | null; error: string | null }> {
  const { data, error } = await client
    .from('profiles')
    .select('id, email, name, department_id, role')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    return { profile: null, error: `프로필 조회 실패: ${error.message}` };
  }

  if (data) {
    const dept = departments.find((d) => d.id === data.department_id) || null;
    return {
      profile: {
        id: data.id,
        email: data.email || user.email || '',
        name: data.name || (user.user_metadata?.name as string) || '사용자',
        department_id: data.department_id || departments[0]?.id || '',
        role: data.role === 'admin' ? 'admin' : 'employee',
        department: dept,
      },
      error: null,
    };
  }

  // Fallback from auth user_metadata if profile trigger has not inserted yet
  const metaDeptId =
    (user.user_metadata?.department_id as string) || departments[0]?.id || '';
  const dept = departments.find((d) => d.id === metaDeptId) || null;
  return {
    profile: {
      id: user.id,
      email: user.email || '',
      name:
        (user.user_metadata?.name as string) ||
        user.email?.split('@')[0] ||
        '임직원',
      department_id: metaDeptId,
      role: 'employee',
      department: dept,
    },
    error: null,
  };
}

interface RawExpenseRow {
  id: string;
  user_id: string;
  department_id: string;
  category_id: string;
  spent_at: string;
  merchant_name: string;
  business_number: string | null;
  supply_amount: number;
  vat_amount: number;
  total_amount: number;
  receipt_path: string | null;
  receipt_file_name: string | null;
  receipt_file_size: number | null;
  memo: string | null;
  status: ExpenseStatus;
  reject_reason: string | null;
  ai_confidence: number | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function fetchExpensesFromSupabase(
  client: SupabaseClient,
  departments: Department[],
  categories: Category[]
): Promise<{ expenses: Expense[]; error: string | null }> {
  const { data: rows, error } = await client
    .from('expenses')
    .select(
      'id, user_id, department_id, category_id, spent_at, merchant_name, business_number, supply_amount, vat_amount, total_amount, receipt_path, receipt_file_name, receipt_file_size, memo, status, reject_reason, ai_confidence, reviewed_by, reviewed_at, created_at, updated_at'
    )
    .order('spent_at', { ascending: false })
    .limit(500);

  if (error) {
    return {
      expenses: [],
      error: `지출 내역 조회 실패: ${error.message}`,
    };
  }

  const expenseRows = (rows as RawExpenseRow[]) || [];
  const profileIds = Array.from(
    new Set(
      expenseRows
        .flatMap((r) => [r.user_id, r.reviewed_by])
        .filter((v): v is string => Boolean(v))
    )
  );

  const profileMap = new Map<string, { name: string; email: string }>();
  if (profileIds.length > 0) {
    const { data: profs } = await client
      .from('profiles')
      .select('id, name, email')
      .in('id', profileIds);
    for (const p of profs || []) {
      profileMap.set(p.id, { name: p.name || p.email || '사용자', email: p.email || '' });
    }
  }

  const deptMap = new Map(departments.map((d) => [d.id, d]));
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const expenses: Expense[] = expenseRows.map((row) => {
    const submitter = profileMap.get(row.user_id);
    const reviewer = row.reviewed_by ? profileMap.get(row.reviewed_by) : undefined;
    const dept = deptMap.get(row.department_id);
    const cat = catMap.get(row.category_id);
    return {
      ...row,
      business_number: row.business_number || '',
      memo: row.memo || '',
      supply_amount: Math.round(Number(row.supply_amount) || 0),
      vat_amount: Math.round(Number(row.vat_amount) || 0),
      total_amount: Math.round(Number(row.total_amount) || 0),
      user_name: submitter?.name || '임직원',
      user_email: submitter?.email || '',
      department_name: dept?.name || '',
      category_name: cat?.name || '기타',
      category_color: cat?.color_hex || '#64748B',
      reviewer_name: reviewer?.name,
    };
  });

  return { expenses, error: null };
}

export async function uploadReceiptToStorage(
  client: SupabaseClient,
  userId: string,
  file: File
): Promise<{ path: string | null; error: string | null }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${userId}/${Date.now()}_${safeName}`;
  const { error } = await client.storage
    .from(RECEIPT_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    return {
      path: null,
      error: `영수증 Storage 업로드 실패: ${error.message}`,
    };
  }
  return { path: filePath, error: null };
}

export async function getReceiptSignedUrl(
  client: SupabaseClient,
  receiptPath: string
): Promise<{ url: string | null; error: string | null }> {
  const { data, error } = await client.storage
    .from(RECEIPT_BUCKET)
    .createSignedUrl(receiptPath, 3600);

  if (error) {
    return {
      url: null,
      error: `영수증 서명 URL 발급 실패: ${error.message}`,
    };
  }
  return { url: data?.signedUrl || null, error: null };
}

export async function insertExpenseToSupabase(
  client: SupabaseClient,
  payload: {
    user_id: string;
    department_id: string;
    category_id: string;
    spent_at: string;
    merchant_name: string;
    business_number: string;
    supply_amount: number;
    vat_amount: number;
    total_amount: number;
    receipt_path: string | null;
    receipt_file_name: string | null;
    receipt_file_size: number | null;
    memo: string;
    status: ExpenseStatus;
    ai_confidence: number | null;
  }
): Promise<{ data: RawExpenseRow | null; error: string | null }> {
  const { data, error } = await client
    .from('expenses')
    .insert({
      ...payload,
      supply_amount: Math.round(payload.supply_amount),
      vat_amount: Math.round(payload.vat_amount),
      total_amount: Math.round(payload.supply_amount + payload.vat_amount),
    })
    .select()
    .single();

  if (error) {
    return {
      data: null,
      error: `지출 내역 저장 실패: ${error.message}`,
    };
  }
  return { data: data as RawExpenseRow, error: null };
}

export async function reviewExpenseInSupabase(
  client: SupabaseClient,
  params: {
    expenseId: string;
    status: 'approved' | 'rejected';
    reviewerId: string;
    rejectReason?: string | null;
  }
): Promise<{ error: string | null }> {
  const { error } = await client
    .from('expenses')
    .update({
      status: params.status,
      reviewed_by: params.reviewerId,
      reviewed_at: new Date().toISOString(),
      reject_reason: params.status === 'rejected' ? params.rejectReason || null : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.expenseId);

  if (error) {
    return { error: `정산 상태 변경 실패: ${error.message}` };
  }
  return { error: null };
}

export async function checkDuplicateExpensesInSupabase(
  client: SupabaseClient,
  params: {
    merchantName: string;
    totalAmount: number;
    dateYmd: string; // YYYY-MM-DD in Asia/Seoul
  }
): Promise<boolean> {
  try {
    const startIso = `${params.dateYmd}T00:00:00+09:00`;
    const endIso = `${params.dateYmd}T23:59:59+09:00`;
    const { data, error } = await client
      .from('expenses')
      .select('id')
      .eq('merchant_name', params.merchantName.trim())
      .eq('total_amount', Math.round(params.totalAmount))
      .gte('spent_at', startIso)
      .lte('spent_at', endIso)
      .limit(1);
    if (error) return false;
    return Boolean(data && data.length > 0);
  } catch {
    return false;
  }
}
