"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Loader2, LockKeyhole } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { AmbientBackdrop } from "./AmbientBackdrop";
import { BrandMark } from "./BrandMark";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage("الخدمة غير مهيّأة حالياً.");
      return;
    }

    if (!email.trim() || !password) {
      setErrorMessage("يرجى إدخال البريد الإلكتروني وكلمة المرور.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setErrorMessage("حدث خطأ أثناء تسجيل الدخول، يرجى المحاولة مجدداً.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div dir="rtl" className="font-body-ar relative flex min-h-dvh flex-col">
      <AmbientBackdrop />

      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 pt-5 sm:px-6 sm:pt-7">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6b5f55] transition-colors hover:text-[#2c2621]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة لصفحة التصويت</span>
        </Link>
        <span className="font-display-ar text-lg font-bold text-[#2c2621]">
          سرّنا الصغير
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-10 sm:px-6">
        <section className="pearl-card w-full rounded-[2rem] px-6 py-10 sm:px-9">
          <div className="flex flex-col items-center text-center">
            <BrandMark className="h-14 w-14" />
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#b8925a]/25 bg-[#fffdf9]/90 px-3.5 py-1 text-xs font-medium text-[#8c6a38]">
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
              منطقة خاصة بالمضيف
            </span>
            <h1 className="font-display-ar mt-3 text-3xl font-bold text-[#2c2621]">
              دخول المضيف
            </h1>
            <p className="mt-1.5 text-sm leading-7 text-[#6b5f55]">
              أدخل بيانات حسابك لإدارة التصويت وكشف جنس المولود وإرسال رسائل
              واتساب.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block text-sm font-semibold text-[#2c2621]"
              >
                البريد الإلكتروني
              </label>
              <input
                id="admin-email"
                type="email"
                dir="ltr"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-2xl border border-[#b8925a]/30 bg-[#fffdf9] px-4 py-3 text-left text-sm text-[#2c2621] placeholder:text-[#a89a8e] focus:border-[#b8925a] focus:outline-none focus:ring-2 focus:ring-[#b8925a]/20"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-sm font-semibold text-[#2c2621]"
              >
                كلمة المرور
              </label>
              <input
                id="admin-password"
                type="password"
                dir="ltr"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-[#b8925a]/30 bg-[#fffdf9] px-4 py-3 text-left text-sm text-[#2c2621] placeholder:text-[#a89a8e] focus:border-[#b8925a] focus:outline-none focus:ring-2 focus:ring-[#b8925a]/20"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-center text-xs font-medium text-rose-800"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2c2621] px-6 py-3.5 text-sm font-semibold text-[#fbf8f3] transition-colors hover:bg-[#3d342c] disabled:opacity-65"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>جاري الدخول...</span>
                </>
              ) : (
                <span>تسجيل الدخول</span>
              )}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
