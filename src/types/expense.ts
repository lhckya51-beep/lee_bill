export type UserRole = 'employee' | 'admin';

export type ExpenseStatus = 'draft' | 'pending' | 'approved' | 'rejected';

export type ActiveScreen = 'upload' | 'list' | 'dashboard';

export interface Department {
  id: string;
  name: string;
  monthly_budget: number;
}

export interface Category {
  id: string;
  name: string;
  color_hex: string;
  sort_order: number;
}

export interface Profile {
  id: string;
  email: string;
  name: string;
  department_id: string;
  role: UserRole;
  department?: Department | null;
}

export interface Expense {
  id: string;
  user_id: string;
  department_id: string;
  category_id: string;
  spent_at: string; // ISO string or YYYY-MM-DD HH:mm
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
  reject_reason: string | null;
  ai_confidence: number | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined display helpers (from Supabase or demo dataset)
  user_name?: string;
  user_email?: string;
  department_name?: string;
  category_name?: string;
  category_color?: string;
  reviewer_name?: string;
  demo_receipt_url?: string;
}

export interface OcrResult {
  readable: boolean;
  merchant_name: string;
  business_number: string;
  spent_at: string;
  supply_amount: number;
  vat_amount: number;
  total_amount: number;
  category_name: string;
  memo: string;
  confidence: number;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'localStorage' | 'none';
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export interface MonthlyHistoryPoint {
  monthKey: string; // YYYY-MM
  label: string; // 7월
  amount: number;
  budget: number;
}
