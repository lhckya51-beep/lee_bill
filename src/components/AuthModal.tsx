import React, { useState } from 'react';
import { AlertCircle, Loader2, Lock, Mail, User, X } from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import { Department } from '../types/expense';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  supabaseClient: SupabaseClient | null;
  departments: Department[];
  onAuthSuccess: () => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  supabaseClient,
  departments,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseClient) {
      setError('먼저 Supabase 연결 설정을 완료해 주세요.');
      return;
    }

    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const { error: signInError } = await supabaseClient.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(`로그인 실패: ${signInError.message}`);
          return;
        }
        await onAuthSuccess();
        onClose();
      } else {
        if (!name.trim()) {
          setError('이름을 입력해 주세요.');
          return;
        }
        const { data, error: signUpError } = await supabaseClient.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              name: name.trim(),
              department_id: departmentId || departments[0]?.id || '',
            },
          },
        });
        if (signUpError) {
          setError(`회원가입 실패: ${signUpError.message}`);
          return;
        }
        if (data.session) {
          await onAuthSuccess();
          onClose();
        } else {
          setInfoMessage(
            '회원가입이 접수되었습니다. 이메일 인증 링크를 확인한 뒤 로그인해 주세요.'
          );
          setMode('login');
        }
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : '인증 처리 중 오류가 발생했습니다.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white shadow-xl animate-fade-in-scale overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h2 className="text-[17px] font-bold text-[#0F172A]">
              {mode === 'login' ? 'Supabase 로그인' : '회원가입'}
            </h2>
            <p className="text-[12px] text-[#64748B] mt-0.5">
              법인카드 정산 시스템 계정으로 접속합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 cursor-pointer"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F5F9] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-md py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#64748B] hover:text-[#334155]'
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`rounded-md py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#64748B] hover:text-[#334155]'
              }`}
            >
              회원가입
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                  이름 *
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="홍길동"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
                  소속 부서 *
                </label>
                <select
                  value={departmentId || departments[0]?.id || ''}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
              이메일 *
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.co.kr"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#334155] mb-1.5">
              비밀번호 *
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6자 이상 입력"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12px] text-[#B91C1C]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2.5 text-[12px] text-[#1D4ED8]">
              {infoMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{mode === 'login' ? '로그인' : '계정 생성하기'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
