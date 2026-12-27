import React, { useState } from 'react';
import { ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import { User } from '../types/models';
import { LOGIN_HERO_IMAGE } from '../data/mockData';
import { OneupLogo } from '../components/ui/Primitives';
import { isFirebaseConfigured } from '../lib/firebase';
import { loginWithFirebase, loginWithGoogle } from '../services/authService';

interface Props {
  users: User[];
  onLogin: (user: User) => void;
}

export function LoginPage({ users, onLogin, initialError = '' }: Props & { initialError?: string }) {
  const [selectedUserId, setSelectedUserId] = useState(users[1]?.id ?? users[0].id);
  const [email, setEmail] = useState(
    isFirebaseConfigured ? '' : users[1]?.email ?? users[0].email
  );
  const [password, setPassword] = useState(isFirebaseConfigured ? '' : '••••••••');
  const [error, setError] = useState(initialError);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelectRole = (user: User) => {
    setSelectedUserId(user.id);
    setEmail(user.email);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('กรุณากรอกอีเมลองค์กรให้ถูกต้อง');
      return;
    }
    if (!password.trim()) {
      setError('กรุณากรอกรหัสผ่าน');
      return;
    }

    if (isFirebaseConfigured) {
      setIsSubmitting(true);
      setError('');
      try {
        const user = await loginWithFirebase(email, password);
        onLogin(user);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const matched = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) ??
      users.find((u) => u.id === selectedUserId) ??
      users[0];
    if (!matched.active) {
      setError('บัญชีผู้ใช้งานนี้ถูกระงับการใช้งาน กรุณาติดต่อ Administrator');
      return;
    }
    onLogin(matched);
  };

  const handleGoogleLogin = async () => {
    setError('');
    if (isFirebaseConfigured) {
      setIsSubmitting(true);
      try {
        const user = await loginWithGoogle();
        onLogin(user);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Prototype mode: sign in as the selected active role
    const matched =
      users.find((u) => u.id === selectedUserId && u.active) ??
      users.find((u) => u.active) ??
      users[0];
    onLogin(matched);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F7F6F2] text-[#141413]">
      {/* Architectural Editorial Split Image (Desktop) */}
      <div className="hidden lg:block lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-[#141413]">
        <img
          src={LOGIN_HERO_IMAGE}
          alt="สถาปัตยกรรมภายใน ONEUP"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141413]/80 via-[#141413]/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10 xl:p-14 text-white">
          <p className="text-xs tracking-wide text-[#E1DDD4] mb-3">
            ONEUP Company Limited · Internal Platform
          </p>
          <h2 className="font-[var(--font-display)] text-3xl xl:text-4xl font-semibold leading-tight max-w-xl text-balance">
            ศูนย์กลางควบคุม Shop Drawing เพื่อมาตรฐานงานก่อสร้างที่แม่นยำ
          </h2>
          <div className="mt-8 pt-6 border-t border-white/20 grid grid-cols-3 gap-6 max-w-lg text-xs">
            <div>
              <p className="text-[#E1DDD4]">การคำนวณกำหนดส่ง</p>
              <p className="font-medium mt-1">Day 0 − Lead Time</p>
            </div>
            <div>
              <p className="text-[#E1DDD4]">มาตรฐานวันที่</p>
              <p className="font-medium mt-1">ISO / แสดงผล พ.ศ.</p>
            </div>
            <div>
              <p className="text-[#E1DDD4]">อุปกรณ์ที่รองรับ</p>
              <p className="font-medium mt-1">มือถือ · แท็บเล็ต · เดสก์ท็อป</p>
            </div>
          </div>
        </div>
      </div>

      {/* Login Form Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-6 sm:px-10 md:px-14 py-8 md:py-12 bg-white">
        <div className="flex items-center justify-between">
          <OneupLogo className="h-12 sm:h-14" />
          <span className="text-[11px] text-[#6E6C62] font-mono">
            {isFirebaseConfigured ? 'Firebase Auth' : 'Phase 1 UI'}
          </span>
        </div>

        <div className="w-full max-w-md mx-auto my-10">
          <p className="text-xs text-[#6E6C62] mb-2">Shop Drawing Management System</p>
          <h1 className="font-[var(--font-display)] text-2xl md:text-3xl font-semibold tracking-tight text-[#141413]">
            เข้าสู่ระบบพื้นที่ทำงาน
          </h1>
          <p className="text-sm text-[#57554E] mt-2 leading-relaxed">
            ใช้บัญชีองค์กรของคุณเพื่อเข้าถึงทะเบียนแบบ รายการอนุมัติ และกำหนดการโครงการ
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#141413] mb-1.5">
                อีเมลองค์กร
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                placeholder="name@oneup.co.th"
                className="w-full h-11 px-3.5 text-sm bg-[#F7F6F2] hairline rounded-sm text-[#141413] focus:bg-white focus:border-[#141413] transition-colors"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[#141413] mb-1.5">
                รหัสผ่าน
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                className="w-full h-11 px-3.5 text-sm bg-[#F7F6F2] hairline rounded-sm text-[#141413] focus:bg-white focus:border-[#141413] transition-colors"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 text-xs text-[#9B3028]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 bg-[#141413] hover:bg-[#262623] disabled:opacity-60 text-white text-sm font-medium rounded-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  กำลังเข้าสู่ระบบ...
                </>
              ) : (
                <>
                  เข้าสู่ระบบ
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="relative my-2 flex items-center justify-center">
              <div className="w-full border-t border-[#E1DDD4]" />
              <span className="bg-white px-3 text-[11px] text-[#6E6C62] whitespace-nowrap">
                หรือเข้าสู่ระบบด้วยบัญชีองค์กร
              </span>
              <div className="w-full border-t border-[#E1DDD4]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSubmitting}
              className="w-full h-11 bg-white hover:bg-[#F7F6F2] disabled:opacity-60 text-[#141413] text-sm font-medium hairline rounded-sm inline-flex items-center justify-center gap-2.5 transition-colors"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              เข้าสู่ระบบด้วย Google
            </button>
          </form>

          {!isFirebaseConfigured && (
            <div className="mt-8 pt-6 hairline-t">
              <p className="text-xs font-medium text-[#6E6C62] mb-3">
                เลือกบทบาทเพื่อทดสอบต้นแบบ Phase 1 (ข้อมูลจำลองชั่วคราว)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {users.filter((u) => u.active).slice(0, 4).map((user) => {
                  const selected = selectedUserId === user.id;
                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => handleSelectRole(user)}
                      className={`text-left px-3 py-2.5 rounded-sm hairline transition-colors ${
                        selected
                          ? 'bg-[#EFECE5] border-[#141413]'
                          : 'bg-white hover:bg-[#F7F6F2]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#141413] truncate">{user.role}</p>
                      <p className="text-[11px] text-[#6E6C62] truncate mt-0.5">{user.nameTh}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <p className="text-[11px] text-[#6E6C62] leading-relaxed">
          {isFirebaseConfigured
            ? '© 2569 ONEUP Company Limited · เชื่อมต่อ Firebase Authentication แล้ว'
            : '© 2569 ONEUP Company Limited · โหมดต้นแบบ (ตั้งค่า VITE_FIREBASE_* เพื่อเปิดใช้ Firebase)'}
        </p>
      </div>
    </div>
  );
}
