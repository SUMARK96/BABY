"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  LockKeyhole,
  LogOut,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  EventSecretRow,
  EventStateRow,
  GenderChoice,
  VoteRow,
} from "@/lib/supabase/types";
import { cn, formatNumber } from "@/lib/utils";
import { AmbientBackdrop } from "./AmbientBackdrop";

interface AdminDashboardProps {
  adminEmail: string;
  initialEventState: EventStateRow;
  initialSecret: EventSecretRow | null;
  initialVotes: VoteRow[];
  whatsappConfigured: boolean;
  whatsappProviderLabel: string;
  whatsappConnectionState?: "authorized" | "notAuthorized" | "unknown";
  siteUrl: string;
}

function buildDefaultMessage(
  gender: GenderChoice | null,
  babyNameAr: string,
  siteUrl: string
): string {
  if (!gender) {
    return `سرّنا الصغير ✨\n\nسيتم الإعلان عن جنس المولود يوم الجمعة 25 ديسمبر الساعة 9:00 مساءً بتوقيت دبي.\n${siteUrl}`;
  }
  const headline = gender === "boy" ? "مولودنا ولد 💙" : "مولودتنا بنت 💗";
  const nameLine = babyNameAr.trim()
    ? `\nبإذن الله نسمّيه${gender === "girl" ? "ا" : ""}: ${babyNameAr.trim()}`
    : "";
  return [
    "سرّنا الصغير ✨",
    "",
    `الحمد لله الذي بنعمته تتم الصالحات... ${headline}${nameLine}`,
    "",
    "شكراً لمشاركتكم معنا التوقّعات واللحظة الجميلة.",
    `شاهدوا لحظة الكشف كاملة هنا:\n${siteUrl}`,
  ].join("\n");
}

export function AdminDashboard({
  adminEmail,
  initialEventState,
  initialSecret,
  initialVotes,
  whatsappConfigured,
  whatsappProviderLabel,
  whatsappConnectionState,
  siteUrl,
}: AdminDashboardProps) {
  const router = useRouter();
  const [testPhone, setTestPhone] = useState("+971524259123");
  const [eventState, setEventState] = useState<EventStateRow>(initialEventState);
  const [actualGender, setActualGender] = useState<GenderChoice | null>(
    initialSecret?.actual_gender ?? null
  );
  const [babyNameAr, setBabyNameAr] = useState(
    initialSecret?.baby_name_ar ?? ""
  );
  const [votes, setVotes] = useState<VoteRow[]>(initialVotes);
  const [customMessage, setCustomMessage] = useState(() =>
    buildDefaultMessage(
      initialSecret?.actual_gender ?? null,
      initialSecret?.baby_name_ar ?? "",
      siteUrl
    )
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [confirmRevealOpen, setConfirmRevealOpen] = useState(false);

  const isRevealed = eventState.status === "revealed";

  const stats = useMemo(() => {
    const total = votes.length;
    const boy = votes.filter((v) => v.prediction === "boy").length;
    const girl = votes.filter((v) => v.prediction === "girl").length;
    const sent = votes.filter((v) => v.whatsapp_status === "sent").length;
    const failed = votes.filter((v) => v.whatsapp_status === "failed").length;
    const pending = votes.filter((v) => v.whatsapp_status === "pending").length;
    return { total, boy, girl, sent, failed, pending };
  }, [votes]);

  const filteredVotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return votes;
    return votes.filter(
      (v) =>
        v.voter_name.toLowerCase().includes(q) ||
        v.whatsapp_raw.toLowerCase().includes(q) ||
        v.whatsapp_normalized.includes(q)
    );
  }, [votes, searchQuery]);

  async function refreshVotes() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("votes")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) {
      setVotes(data as VoteRow[]);
    }
  }

  async function handleSaveSecret() {
    if (!actualGender) {
      setFeedback({ type: "error", text: "يرجى اختيار جنس المولود أولاً." });
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusyAction("save-secret");
    setFeedback(null);
    try {
      const { error } = await supabase
        .from("event_secrets")
        .update({
          actual_gender: actualGender,
          baby_name_ar: babyNameAr.trim() || null,
        })
        .eq("id", true);

      if (error) {
        setFeedback({ type: "error", text: "تعذّر حفظ البيانات السرية." });
        return;
      }

      setCustomMessage(buildDefaultMessage(actualGender, babyNameAr, siteUrl));
      setFeedback({
        type: "success",
        text: "تم حفظ جنس المولود بأمان تام (لن يظهر للزوار إلا عند ضغط زر الكشف).",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleToggleVoting() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusyAction("toggle-voting");
    setFeedback(null);
    try {
      const nextValue = !eventState.is_voting_open;
      const { data, error } = await supabase
        .from("event_state")
        .update({ is_voting_open: nextValue })
        .eq("id", true)
        .select("*")
        .single();

      if (error || !data) {
        setFeedback({ type: "error", text: "تعذّر تحديث حالة التصويت." });
        return;
      }

      setEventState(data as EventStateRow);
      setFeedback({
        type: "success",
        text: nextValue ? "تم فتح التصويت للعائلة." : "تم إغلاق التصويت مؤقتاً.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevealAndNotify(
    mode: "reveal_and_notify" | "notify_pending"
  ) {
    setConfirmRevealOpen(false);
    setBusyAction(mode);
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/reveal-and-notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, customMessage }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        eventState?: EventStateRow;
        whatsappSummary?: {
          configured: boolean;
          sent: number;
          failed: number;
          message: string;
        } | null;
      };

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: payload.error ?? "تعذّر تنفيذ الإجراء.",
        });
        return;
      }

      if (payload.eventState) {
        setEventState(payload.eventState);
      }
      await refreshVotes();

      if (payload.whatsappSummary) {
        setFeedback({
          type: payload.whatsappSummary.configured
            ? payload.whatsappSummary.failed > 0
              ? "info"
              : "success"
            : "info",
          text: payload.whatsappSummary.message,
        });
      } else {
        setFeedback({ type: "success", text: "تم تفعيل الكشف بنجاح." });
      }
    } catch {
      setFeedback({ type: "error", text: "حدث خطأ في الاتصال بالخادم." });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResetEvent() {
    const confirmed = window.confirm(
      "هل تريد إعادة الموقع إلى وضع الانتظار وإخفاء نتيجة الكشف؟"
    );
    if (!confirmed) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusyAction("reset");
    setFeedback(null);
    try {
      const { data, error } = await supabase.rpc("reset_event_to_waiting");
      if (error || !data) {
        setFeedback({ type: "error", text: "تعذّرت إعادة الضبط." });
        return;
      }
      setEventState(data as EventStateRow);
      setFeedback({
        type: "success",
        text: "تمت إعادة الموقع إلى وضع الانتظار وإخفاء النتيجة بنجاح.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteVote(voteId: string, name: string) {
    const confirmed = window.confirm(`هل تريد حذف تصويت "${name}"؟`);
    if (!confirmed) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusyAction(`delete-${voteId}`);
    try {
      const { error } = await supabase.from("votes").delete().eq("id", voteId);
      if (error) {
        setFeedback({ type: "error", text: "تعذّر حذف التصويت." });
        return;
      }
      setVotes((prev) => prev.filter((v) => v.id !== voteId));
      setFeedback({ type: "success", text: `تم حذف تصويت "${name}".` });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ type: "success", text: `تم نسخ ${label}.` });
    } catch {
      setFeedback({ type: "error", text: `تعذّر نسخ ${label}.` });
    }
  }

  async function handleSendTestWhatsApp() {
    if (!testPhone.trim()) {
      setFeedback({ type: "error", text: "يرجى إدخال رقم الاختبار." });
      return;
    }
    setBusyAction("test-whatsapp");
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/whatsapp-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: testPhone.trim() }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setFeedback({
          type: "error",
          text: payload.error ?? "فشل إرسال الرسالة التجريبية.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: payload.message ?? "تم إرسال الرسالة التجريبية بنجاح.",
      });
    } catch {
      setFeedback({ type: "error", text: "تعذّر الاتصال بالخادم للاختبار." });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSignOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div dir="rtl" className="font-body-ar relative min-h-dvh pb-16">
      <AmbientBackdrop />

      {/* Header */}
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6 sm:pt-7">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#b8925a]/25 bg-[#fffdf9]/85 px-3.5 py-2 text-xs font-medium text-[#5a4b3d] transition-colors hover:bg-[#f4ede2]"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>صفحة التصويت</span>
          </Link>
          <div>
            <h1 className="font-display-ar text-xl font-bold text-[#2c2621] sm:text-2xl">
              لوحة المضيف
            </h1>
            <p className="text-[11px] text-[#7d7064]" dir="ltr">
              {adminEmail}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshVotes()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#b8925a]/25 bg-[#fffdf9]/85 px-3.5 py-2 text-xs font-medium text-[#5a4b3d] hover:bg-[#f4ede2]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 hover:bg-rose-100"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>خروج</span>
          </button>
        </div>
      </header>

      <main className="mx-auto mt-6 w-full max-w-5xl space-y-6 px-4 sm:px-6">
        {/* Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={cn(
              "flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium",
              feedback.type === "success" &&
                "border-emerald-200 bg-emerald-50 text-emerald-900",
              feedback.type === "error" &&
                "border-rose-200 bg-rose-50 text-rose-900",
              feedback.type === "info" &&
                "border-amber-200 bg-amber-50 text-amber-900"
            )}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Stats Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: "إجمالي المصوّتين", value: stats.total, tone: "text-[#2c2621]" },
            { label: "توقّع ولد", value: stats.boy, tone: "text-[#3e6180]" },
            { label: "توقّع بنت", value: stats.girl, tone: "text-[#965359]" },
            { label: "تم الإرسال", value: stats.sent, tone: "text-emerald-700" },
            {
              label: "بانتظار / فشل",
              value: stats.pending + stats.failed,
              tone: stats.failed > 0 ? "text-rose-700" : "text-[#8c6a38]",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="pearl-card rounded-2xl px-4 py-4 text-center"
            >
              <p className={cn("text-2xl font-bold tabular-nums", item.tone)}>
                {formatNumber(item.value)}
              </p>
              <p className="mt-0.5 text-xs text-[#6b5f55]">{item.label}</p>
            </div>
          ))}
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Secret Baby Gender Card */}
          <section className="pearl-card rounded-[1.75rem] p-6">
            <div className="flex items-center gap-2">
              <LockKeyhole className="h-5 w-5 text-[#b8925a]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#2c2621]">
                إعداد الجنس السري
              </h2>
            </div>
            <p className="mt-1.5 text-xs leading-6 text-[#6b5f55]">
              يُحفظ هذا الخيار في مخزن معزول لا يراه أي زائر أو مشارك حتى تضغط
              زر الكشف.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActualGender("boy")}
                className={cn(
                  "cursor-pointer rounded-2xl border px-4 py-3.5 text-center font-display-ar text-xl font-bold transition-all",
                  actualGender === "boy"
                    ? "border-[#6b90b2] bg-[#eaf1f7] text-[#365c7e] ring-2 ring-[#6b90b2]/30"
                    : "border-[#b8925a]/25 bg-[#fffdf9] text-[#5c5046]"
                )}
              >
                ولد
              </button>
              <button
                type="button"
                onClick={() => setActualGender("girl")}
                className={cn(
                  "cursor-pointer rounded-2xl border px-4 py-3.5 text-center font-display-ar text-xl font-bold transition-all",
                  actualGender === "girl"
                    ? "border-[#c98b91] bg-[#f8ebed] text-[#8f4c53] ring-2 ring-[#c98b91]/30"
                    : "border-[#b8925a]/25 bg-[#fffdf9] text-[#5c5046]"
                )}
              >
                بنت
              </button>
            </div>

            <div className="mt-4">
              <label
                htmlFor="baby-name"
                className="mb-1.5 block text-xs font-semibold text-[#2c2621]"
              >
                اسم المولود (اختياري — يظهر فقط عند الكشف)
              </label>
              <input
                id="baby-name"
                type="text"
                maxLength={80}
                value={babyNameAr}
                onChange={(e) => setBabyNameAr(e.target.value)}
                placeholder="مثال: خالد / مريم"
                className="w-full rounded-2xl border border-[#b8925a]/30 bg-[#fffdf9] px-4 py-3 text-sm text-[#2c2621] placeholder:text-[#a89a8e] focus:border-[#b8925a] focus:outline-none focus:ring-2 focus:ring-[#b8925a]/20"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busyAction === "save-secret"}
                onClick={() => void handleSaveSecret()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#2c2621] px-5 py-2.5 text-xs font-semibold text-[#fbf8f3] hover:bg-[#3d342c] disabled:opacity-65"
              >
                {busyAction === "save-secret" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>حفظ السرّ بأمان</span>
              </button>

              {!isRevealed && (
                <button
                  type="button"
                  disabled={busyAction === "toggle-voting"}
                  onClick={() => void handleToggleVoting()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#b8925a]/35 bg-[#fffdf9] px-4 py-2.5 text-xs font-medium text-[#5a4b3d] hover:bg-[#f4ede2]"
                >
                  {eventState.is_voting_open ? "إغلاق التصويت" : "فتح التصويت"}
                </button>
              )}
            </div>
          </section>

          {/* Reveal & WhatsApp Broadcast Card */}
          <section className="pearl-card rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircle
                  className="h-5 w-5 text-[#b8925a]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold text-[#2c2621]">
                  الكشف وإرسال واتساب للجميع
                </h2>
              </div>

              <span
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-semibold",
                  whatsappConfigured &&
                    whatsappConnectionState !== "notAuthorized"
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border border-amber-200 bg-amber-50 text-amber-800"
                )}
              >
                {!whatsappConfigured
                  ? "بانتظار ربط Green-API"
                  : whatsappConnectionState === "authorized"
                    ? `${whatsappProviderLabel} · متصل`
                    : whatsappConnectionState === "notAuthorized"
                      ? "بانتظار مسح رمز QR"
                      : `${whatsappProviderLabel} · جاهز`}
              </span>
            </div>

            {!whatsappConfigured ? (
              <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-6 text-amber-900">
                لربط رقمك (+971524259123) بدون حساب Meta: أنشئ حساباً في{" "}
                <strong dir="ltr">green-api.com</strong>، امسح رمز QR من هاتفك، ثم
                أضف <strong dir="ltr">GREEN_API_INSTANCE_ID</strong> و{" "}
                <strong dir="ltr">GREEN_API_TOKEN</strong> في ملف{" "}
                <strong dir="ltr">.env.local</strong> وأعد تشغيل الخادم.
              </p>
            ) : whatsappConnectionState === "notAuthorized" ? (
              <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-6 text-amber-900">
                مفاتيح Green-API مضافة، لكن رقم الهاتف غير مرتبط بعد. افتح لوحة
                Green-API وامسح رمز QR من واتساب في هاتفك.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#b8925a]/20 bg-[#fffdf9]/80 p-3">
                <input
                  type="tel"
                  dir="ltr"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="+971524259123"
                  className="min-w-[160px] flex-1 rounded-xl border border-[#b8925a]/25 bg-white px-3 py-1.5 text-left text-xs text-[#2c2621] focus:border-[#b8925a] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleSendTestWhatsApp()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                >
                  {busyAction === "test-whatsapp" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>إرسال تجربة لرقمي</span>
                </button>
              </div>
            )}

            <div className="mt-4">
              <label
                htmlFor="reveal-msg"
                className="mb-1.5 block text-xs font-semibold text-[#2c2621]"
              >
                معاينة رسالة الكشف
              </label>
              <textarea
                id="reveal-msg"
                rows={5}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                className="w-full rounded-2xl border border-[#b8925a]/30 bg-[#fffdf9] px-4 py-3 text-xs leading-6 text-[#2c2621] focus:border-[#b8925a] focus:outline-none focus:ring-2 focus:ring-[#b8925a]/20"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              {!isRevealed ? (
                <button
                  type="button"
                  disabled={!actualGender || busyAction !== null}
                  onClick={() => setConfirmRevealOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-gradient-to-l from-[#8c6a38] to-[#b8925a] px-5 py-3 text-xs font-bold text-white shadow-md transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>كشف الجنس وإرسال واتساب للجميع</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleRevealAndNotify("notify_pending")}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#2c2621] px-5 py-2.5 text-xs font-semibold text-[#fbf8f3] hover:bg-[#3d342c] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إرسال للأرقام المعلّقة / الفاشلة</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleResetEvent()}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#b8925a]/35 bg-[#fffdf9] px-4 py-2.5 text-xs font-medium text-[#5a4b3d] hover:bg-[#f4ede2]"
                  >
                    إعادة للانتظار
                  </button>
                </>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#b8925a]/15 pt-4">
              <button
                type="button"
                onClick={() => void handleCopyText(customMessage, "نص الرسالة")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f4ede2] px-3 py-1.5 text-[11px] font-medium text-[#5a4b3d] hover:bg-[#e9decb]"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>نسخ الرسالة</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleCopyText(
                    votes.map((v) => `+${v.whatsapp_normalized}`).join("\n"),
                    "جميع الأرقام"
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f4ede2] px-3 py-1.5 text-[11px] font-medium text-[#5a4b3d] hover:bg-[#e9decb]"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>نسخ الأرقام</span>
              </button>
              <a
                href="/api/admin/votes/export"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#f4ede2] px-3 py-1.5 text-[11px] font-medium text-[#5a4b3d] hover:bg-[#e9decb]"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                <span>تحميل القائمة (CSV)</span>
              </a>
            </div>
          </section>
        </div>

        {/* Voters Table */}
        <section className="pearl-card rounded-[1.75rem] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#2c2621]">
              <Users className="h-5 w-5 text-[#b8925a]" aria-hidden="true" />
              <span>قائمة المصوّتين ({formatNumber(votes.length)})</span>
            </h2>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو الرقم..."
              className="w-full rounded-full border border-[#b8925a]/25 bg-[#fffdf9] px-4 py-2 text-xs text-[#2c2621] placeholder:text-[#a89a8e] focus:border-[#b8925a] focus:outline-none sm:w-64"
            />
          </div>

          {filteredVotes.length === 0 ? (
            <p className="mt-6 rounded-2xl border border-dashed border-[#b8925a]/25 bg-[#fffdf9]/60 px-4 py-8 text-center text-sm text-[#6b5f55]">
              لا توجد تصويتات مسجّلة حتى الآن.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-start text-sm">
                <thead>
                  <tr className="border-b border-[#b8925a]/20 text-xs font-semibold text-[#7c6649]">
                    <th className="py-3 text-start">الاسم</th>
                    <th className="py-3 text-start">رقم الواتساب</th>
                    <th className="py-3 text-start">التوقّع</th>
                    <th className="py-3 text-start">حالة الإرسال</th>
                    <th className="py-3 text-end">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#b8925a]/10">
                  {filteredVotes.map((vote) => (
                    <tr key={vote.id} className="hover:bg-[#fffdf9]/70">
                      <td className="py-3 font-medium text-[#2c2621]">
                        {vote.voter_name}
                      </td>
                      <td className="py-3 text-xs text-[#5a4b3d]" dir="ltr">
                        +{vote.whatsapp_normalized}
                      </td>
                      <td className="py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            vote.prediction === "boy"
                              ? "bg-[#eaf1f7] text-[#3e6180]"
                              : "bg-[#f8ebed] text-[#965359]"
                          )}
                        >
                          {vote.prediction === "boy" ? "ولد" : "بنت"}
                        </span>
                      </td>
                      <td className="py-3">
                        <span
                          title={vote.whatsapp_error ?? undefined}
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
                            vote.whatsapp_status === "sent" &&
                              "bg-emerald-50 text-emerald-800",
                            vote.whatsapp_status === "failed" &&
                              "bg-rose-50 text-rose-800",
                            vote.whatsapp_status === "pending" &&
                              "bg-[#f4ede2] text-[#7c6649]"
                          )}
                        >
                          {vote.whatsapp_status === "sent"
                            ? "تم الإرسال"
                            : vote.whatsapp_status === "failed"
                              ? "فشل الإرسال"
                              : "قيد الانتظار"}
                        </span>
                      </td>
                      <td className="py-3 text-end">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={`https://wa.me/${vote.whatsapp_normalized}?text=${encodeURIComponent(customMessage)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3 w-3" aria-hidden="true" />
                            <span>واتساب</span>
                          </a>
                          <button
                            type="button"
                            disabled={busyAction === `delete-${vote.id}`}
                            onClick={() =>
                              void handleDeleteVote(vote.id, vote.voter_name)
                            }
                            aria-label={`حذف تصويت ${vote.voter_name}`}
                            className="cursor-pointer rounded-full p-1.5 text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Confirm Reveal Modal */}
      {confirmRevealOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
        >
          <div className="pearl-card w-full max-w-md rounded-[2rem] p-6 text-center sm:p-8">
            <ShieldAlert
              className="mx-auto h-10 w-10 text-[#b8925a]"
              aria-hidden="true"
            />
            <h3 className="font-display-ar mt-3 text-2xl font-bold text-[#2c2621]">
              تأكيد كشف الجنس والإرسال
            </h3>
            <p className="mt-2 text-sm leading-7 text-[#5d5147]">
              سيظهر جنس المولود (
              <span className="font-bold text-[#2c2621]">
                {actualGender === "boy" ? "ولد" : "بنت"}
              </span>
              ) فوراً على الموقع لجميع الزوار
              {whatsappConfigured
                ? `، وسيتم إرسال رسالة واتساب في نفس الوقت إلى ${formatNumber(
                    stats.pending + stats.failed
                  )} مشارك.`
                : "."}
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => void handleRevealAndNotify("reveal_and_notify")}
                className="flex-1 cursor-pointer rounded-full bg-[#2c2621] px-5 py-3 text-sm font-semibold text-[#fbf8f3] hover:bg-[#3d342c]"
              >
                نعم، اكشف وأرسل الآن
              </button>
              <button
                type="button"
                onClick={() => setConfirmRevealOpen(false)}
                className="cursor-pointer rounded-full border border-[#b8925a]/35 bg-[#fffdf9] px-5 py-3 text-sm font-medium text-[#5a4b3d] hover:bg-[#f4ede2]"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
