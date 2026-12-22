"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Heart,
  Loader2,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { EVENT_CONFIG, REALTIME_CHANNELS } from "@/lib/constants";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { EventStateRow, GenderChoice, LiveStatsRow } from "@/lib/supabase/types";
import { cn, formatEventDate, formatEventTime, formatNumber } from "@/lib/utils";
import { AmbientBackdrop } from "./AmbientBackdrop";
import { BrandMark } from "./BrandMark";
import { CelebrationConfetti } from "./CelebrationConfetti";
import { EventCountdownPreview } from "./EventCountdownPreview";

export interface VoteReceipt {
  voterName: string;
  prediction: GenderChoice;
}

interface VotingExperienceProps {
  initialEventState: EventStateRow | null;
  initialStats: LiveStatsRow | null;
  initialReceipt: VoteReceipt | null;
}

export function VotingExperience({
  initialEventState,
  initialStats,
  initialReceipt,
}: VotingExperienceProps) {
  const [eventState, setEventState] = useState<EventStateRow | null>(
    initialEventState
  );
  const [stats, setStats] = useState<LiveStatsRow>(
    initialStats ?? {
      id: true,
      total_votes: 0,
      boy_votes: 0,
      girl_votes: 0,
      updated_at: "",
    }
  );
  const [receipt, setReceipt] = useState<VoteReceipt | null>(initialReceipt);

  const [voterName, setVoterName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [prediction, setPrediction] = useState<GenderChoice | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Realtime sync for event reveal state & live vote percentages (zero PII).
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const eventChannel = supabase
      .channel(REALTIME_CHANNELS.eventState)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_state" },
        (payload) => {
          if (payload.new) {
            setEventState(payload.new as EventStateRow);
          }
        }
      )
      .subscribe();

    const statsChannel = supabase
      .channel(REALTIME_CHANNELS.liveStats)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "live_stats" },
        (payload) => {
          if (payload.new) {
            setStats(payload.new as LiveStatsRow);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(eventChannel);
      void supabase.removeChannel(statsChannel);
    };
  }, []);

  const scheduledIso =
    eventState?.scheduled_reveal_at ?? EVENT_CONFIG.scheduledRevealIso;
  const timezone = eventState?.timezone ?? EVENT_CONFIG.timezone;
  const formattedDate = formatEventDate(scheduledIso, timezone);
  const formattedTime = formatEventTime(scheduledIso, timezone);

  const isRevealed =
    eventState?.status === "revealed" && eventState.revealed_gender !== null;
  const isVotingOpen = eventState ? eventState.is_voting_open && !isRevealed : true;

  const totalVotes = stats.total_votes;
  const boyPct =
    totalVotes > 0 ? Math.round((stats.boy_votes / totalVotes) * 100) : 0;
  const girlPct = totalVotes > 0 ? 100 - boyPct : 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (voterName.trim().length < 2) {
      setErrorMessage("يرجى كتابة اسمك (حرفان على الأقل).");
      return;
    }
    if (whatsapp.trim().length < 7) {
      setErrorMessage("يرجى كتابة رقم واتساب صحيح.");
      return;
    }
    if (!prediction) {
      setErrorMessage("يرجى اختيار توقّعك: ولد أم بنت؟");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voterName: voterName.trim(),
          whatsapp: whatsapp.trim(),
          prediction,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        receipt?: VoteReceipt;
        stats?: { total_votes: number; boy_votes: number; girl_votes: number };
      };

      if (!response.ok || !payload.receipt) {
        setErrorMessage(payload.error ?? "تعذّر تسجيل التصويت، يرجى المحاولة مجدداً.");
        return;
      }

      setReceipt(payload.receipt);
      if (payload.stats) {
        setStats((prev) => ({
          ...prev,
          ...payload.stats,
        }));
      }
    } catch {
      setErrorMessage("حدث خطأ في الاتصال، يرجى التحقق من الإنترنت والمحاولة مرة أخرى.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div dir="rtl" className="font-body-ar relative min-h-dvh">
      <AmbientBackdrop />
      {isRevealed && eventState?.revealed_gender && (
        <CelebrationConfetti gender={eventState.revealed_gender} />
      )}

      {/* Minimal Header */}
      <header className="relative z-20 mx-auto flex w-full max-w-3xl items-center justify-between px-4 pt-5 sm:px-6 sm:pt-7">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-[#b8925a]" aria-hidden="true" />
          <span className="font-display-ar text-xl font-bold text-[#2c2621]">
            سرّنا الصغير
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#b8925a]/25 bg-[#fffdf9]/85 px-3.5 py-1.5 text-[11px] font-medium text-[#7c6649] backdrop-blur-md">
          <CalendarDays className="h-3.5 w-3.5 text-[#b8925a]" aria-hidden="true" />
          <span>25 ديسمبر · 9:00 م</span>
        </span>
      </header>

      <main className="relative z-20 mx-auto w-full max-w-xl px-4 pb-14 pt-7 sm:px-6 sm:pt-10">
        {isRevealed && eventState?.revealed_gender ? (
          /* ---------------- REVEALED CELEBRATION CARD ---------------- */
          <section
            className={cn(
              "animate-fade-up relative overflow-hidden rounded-[2rem] border px-6 py-11 text-center shadow-[0_24px_60px_-24px_rgba(44,38,33,0.22)] backdrop-blur-md sm:px-10 sm:py-14",
              eventState.revealed_gender === "boy"
                ? "border-[#6b90b2]/35 bg-gradient-to-b from-[#f3f8fc]/95 via-[#fffdf9]/92 to-[#e7f0f8]/92"
                : "border-[#c98b91]/35 bg-gradient-to-b from-[#fdf3f4]/95 via-[#fffdf9]/92 to-[#f8e7ea]/92"
            )}
          >
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-xs font-semibold",
                eventState.revealed_gender === "boy"
                  ? "bg-[#6b90b2]/15 text-[#3e6180]"
                  : "bg-[#c98b91]/18 text-[#965359]"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              تم الكشف عن سرّنا الصغير
            </span>

            <h1
              className={cn(
                "font-display-ar mt-6 text-5xl font-bold leading-[1.25] sm:text-6xl",
                eventState.revealed_gender === "boy"
                  ? "text-[#365c7e]"
                  : "text-[#9c4f57]"
              )}
            >
              {eventState.revealed_gender === "boy"
                ? "مولودنا ولد!"
                : "مولودتنا بنت!"}
            </h1>

            {eventState.revealed_name_ar && (
              <p className="font-display-ar mt-3 text-2xl font-bold text-[#2c2621]">
                {eventState.revealed_name_ar}
              </p>
            )}

            <p className="mt-4 text-sm leading-8 text-[#5d5147] sm:text-base">
              الحمد لله الذي بنعمته تتم الصالحات. شكراً من القلب لكل من شاركنا
              الفرحة وتوقّعاته الجميلة!
            </p>

            {receipt && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#fffdf9]/90 px-4 py-2 text-xs font-medium text-[#4a4037] shadow-sm">
                <CheckCircle2 className="h-4 w-4 text-[#b8925a]" aria-hidden="true" />
                <span>
                  {receipt.prediction === eventState.revealed_gender
                    ? `أحسنت يا ${receipt.voterName}! توقّعك كان صحيحاً`
                    : `شكراً لمشاركتك يا ${receipt.voterName}! كانت مفاجأة جميلة`}
                </span>
              </div>
            )}

            <div className="gold-divider mx-auto my-7 h-px w-44" />

            <LiveStatsBlock
              totalVotes={totalVotes}
              boyVotes={stats.boy_votes}
              girlVotes={stats.girl_votes}
              boyPct={boyPct}
              girlPct={girlPct}
              title="نتائج توقّعات العائلة"
            />
          </section>
        ) : (
          /* ---------------- SIMPLE VOTING EXPERIENCE ---------------- */
          <>
            <section className="pearl-card animate-fade-up relative overflow-hidden rounded-[2rem] px-5 py-9 sm:px-9 sm:py-11">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-[1.5rem] border border-[#b8925a]/16 sm:inset-4"
              />

              <div className="relative z-10">
                {/* Compact Header inside Invitation */}
                <div className="flex flex-col items-center text-center">
                  <BrandMark className="h-14 w-14 sm:h-16 sm:w-16" />

                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#b8925a]/25 bg-[#fffdf9]/90 px-3.5 py-1 text-xs font-medium text-[#8c6a38]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    شارك توقّعك
                  </span>

                  <h1 className="gold-foil-text font-display-ar mt-2 text-4xl font-bold leading-[1.3] sm:text-5xl">
                    سرّنا الصغير
                  </h1>

                  <p className="mt-2 max-w-md text-sm leading-7 text-[#6b5f55]">
                    اكتب اسمك ورقم واتسابك وتوقّعك، وسنرسل لحظة الكشف لجميع
                    المصوّتين معاً في رسالة واتساب يوم{" "}
                    <span className="font-semibold text-[#2c2621]">
                      {formattedDate}
                    </span>{" "}
                    الساعة{" "}
                    <span className="font-semibold text-[#2c2621]">
                      {formattedTime}
                    </span>{" "}
                    بتوقيت دبي.
                  </p>
                </div>

                <div className="gold-divider mx-auto my-6 h-px w-40" />

                {receipt ? (
                  /* --- AFTER VOTING: CONFIRMATION + LIVE PERCENTAGES --- */
                  <div className="space-y-6">
                    <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/75 px-5 py-5 text-center">
                      <CheckCircle2
                        className="mx-auto h-9 w-9 text-emerald-700"
                        aria-hidden="true"
                      />
                      <h2 className="mt-2.5 text-lg font-bold text-[#2c2621]">
                        تم تسجيل تصويتك بنجاح، يا {receipt.voterName}!
                      </h2>
                      <p className="mt-1.5 text-sm leading-7 text-[#4d5c55]">
                        توقّعك:{" "}
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-3 py-0.5 font-semibold",
                            receipt.prediction === "boy"
                              ? "bg-[#eaf1f7] text-[#3e6180]"
                              : "bg-[#f8ebed] text-[#965359]"
                          )}
                        >
                          {receipt.prediction === "boy" ? "ولد" : "بنت"}
                        </span>
                      </p>
                      <p className="mt-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#3c6252]">
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        ستصلك رسالة الكشف على واتساب عند الساعة 9:00 مساءً يوم 25 ديسمبر
                      </p>
                    </div>

                    <LiveStatsBlock
                      totalVotes={totalVotes}
                      boyVotes={stats.boy_votes}
                      girlVotes={stats.girl_votes}
                      boyPct={boyPct}
                      girlPct={girlPct}
                      title="نسب تصويت العائلة الآن (مباشر)"
                    />
                  </div>
                ) : !isVotingOpen ? (
                  /* --- VOTING CLOSED --- */
                  <div className="rounded-2xl border border-[#b8925a]/25 bg-[#fffdf9]/80 px-5 py-7 text-center">
                    <LockKeyhole
                      className="mx-auto h-7 w-7 text-[#8c6a38]"
                      aria-hidden="true"
                    />
                    <h2 className="mt-3 text-base font-semibold text-[#2c2621]">
                      تم إغلاق التصويت مؤقتاً
                    </h2>
                    <p className="mt-1.5 text-sm leading-7 text-[#6b5f55]">
                      ترقّبوا لحظة الكشف وإرسال النتيجة عبر واتساب في الموعد
                      المحدد.
                    </p>
                  </div>
                ) : (
                  /* --- SIMPLE VOTING FORM --- */
                  <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                    <div>
                      <label
                        htmlFor="voter-name"
                        className="mb-1.5 block text-sm font-semibold text-[#2c2621]"
                      >
                        الاسم
                      </label>
                      <input
                        id="voter-name"
                        name="voterName"
                        type="text"
                        required
                        autoComplete="name"
                        maxLength={50}
                        value={voterName}
                        onChange={(e) => setVoterName(e.target.value)}
                        placeholder="مثال: أم محمد / خالتي نورة"
                        className="w-full rounded-2xl border border-[#b8925a]/30 bg-[#fffdf9] px-4 py-3.5 text-sm text-[#2c2621] placeholder:text-[#a89a8e] transition-colors focus:border-[#b8925a] focus:outline-none focus:ring-2 focus:ring-[#b8925a]/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="voter-whatsapp"
                        className="mb-1.5 block text-sm font-semibold text-[#2c2621]"
                      >
                        رقم الواتساب
                      </label>
                      <input
                        id="voter-whatsapp"
                        name="whatsapp"
                        type="tel"
                        dir="ltr"
                        inputMode="tel"
                        required
                        autoComplete="tel"
                        maxLength={25}
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="+971 50 123 4567"
                        className="w-full rounded-2xl border border-[#b8925a]/30 bg-[#fffdf9] px-4 py-3.5 text-left text-sm text-[#2c2621] placeholder:text-[#a89a8e] transition-colors focus:border-[#b8925a] focus:outline-none focus:ring-2 focus:ring-[#b8925a]/20"
                      />
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] leading-5 text-[#7d7064]">
                        <ShieldCheck
                          className="h-3.5 w-3.5 shrink-0 text-[#b8925a]"
                          aria-hidden="true"
                        />
                        <span>
                          رقمك محفوظ بسرية تامة ولا يظهر لأي زائر آخر — فقط لإرسال
                          رسالة الكشف.
                        </span>
                      </p>
                    </div>

                    <fieldset>
                      <legend className="mb-2 block text-sm font-semibold text-[#2c2621]">
                        ما هو توقّعك؟
                      </legend>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setPrediction("boy")}
                          aria-pressed={prediction === "boy"}
                          className={cn(
                            "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-4 py-5 transition-all duration-200",
                            prediction === "boy"
                              ? "border-[#6b90b2] bg-[#eaf1f7] text-[#365c7e] shadow-[0_10px_24px_-14px_rgba(107,144,178,0.85)] ring-2 ring-[#6b90b2]/30"
                              : "border-[#b8925a]/25 bg-[#fffdf9] text-[#5c5046] hover:border-[#6b90b2]/60 hover:bg-[#f4f8fb]"
                          )}
                        >
                          <span
                            className="h-4 w-4 rounded-full bg-[#6b90b2]"
                            aria-hidden="true"
                          />
                          <span className="font-display-ar text-2xl font-bold">
                            ولد
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPrediction("girl")}
                          aria-pressed={prediction === "girl"}
                          className={cn(
                            "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-4 py-5 transition-all duration-200",
                            prediction === "girl"
                              ? "border-[#c98b91] bg-[#f8ebed] text-[#8f4c53] shadow-[0_10px_24px_-14px_rgba(201,139,145,0.85)] ring-2 ring-[#c98b91]/30"
                              : "border-[#b8925a]/25 bg-[#fffdf9] text-[#5c5046] hover:border-[#c98b91]/60 hover:bg-[#fcf4f5]"
                          )}
                        >
                          <span
                            className="h-4 w-4 rounded-full bg-[#c98b91]"
                            aria-hidden="true"
                          />
                          <span className="font-display-ar text-2xl font-bold">
                            بنت
                          </span>
                        </button>
                      </div>
                    </fieldset>

                    {errorMessage && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-xs font-medium text-rose-800 sm:text-sm"
                      >
                        {errorMessage}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2c2621] px-6 py-4 text-sm font-semibold text-[#fbf8f3] shadow-[0_14px_30px_-14px_rgba(44,38,33,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#3d342c] disabled:cursor-not-allowed disabled:opacity-65"
                    >
                      {submitting ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>جاري تسجيل التصويت...</span>
                        </>
                      ) : (
                        <span>تسجيل التصويت</span>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </section>

            {/* Compact Countdown to Dec 25, 9:00 PM Dubai */}
            <section
              className="pearl-card animate-fade-up mt-5 rounded-[1.75rem] px-5 py-6 sm:px-7"
              style={{ animationDelay: "120ms" }}
            >
              <EventCountdownPreview
                targetIso={scheduledIso}
                copy={{
                  heading: "العدّ التنازلي لموعد الكشف",
                  subheading: `الجمعة 25 ديسمبر · ${formattedTime} بتوقيت دبي`,
                  days: "يوم",
                  hours: "ساعة",
                  minutes: "دقيقة",
                  seconds: "ثانية",
                  momentArrivedTitle: "حان موعد الكشف!",
                  momentArrivedBody:
                    "بانتظار ضغطة المضيف لإرسال النتيجة إلى جميع المصوّتين عبر واتساب.",
                }}
              />
            </section>
          </>
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="relative z-20 mx-auto w-full max-w-xl px-4 pb-10 text-center sm:px-6">
        <div className="gold-divider mx-auto mb-5 h-px w-full max-w-xs" />
        <p className="inline-flex items-center justify-center gap-1.5 text-xs text-[#7d7064]">
          <Clock3 className="h-3.5 w-3.5 text-[#b8925a]" aria-hidden="true" />
          <span>يُفعَّل الكشف يدوياً من المضيف عند اكتمال الموعد</span>
        </p>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-[#96897e]">
          <Heart className="h-3 w-3 text-[#c98b91]" aria-hidden="true" />
          <span>صُمّم بكل حب لعائلتنا · سرّنا الصغير</span>
        </p>
        <div className="mt-3">
          <Link
            href="/admin/login"
            className="text-xs font-medium text-[#8c6a38] underline decoration-[#b8925a]/40 underline-offset-4 transition-colors hover:text-[#2c2621]"
          >
            دخول المضيف
          </Link>
        </div>
      </footer>
    </div>
  );
}

interface LiveStatsBlockProps {
  totalVotes: number;
  boyVotes: number;
  girlVotes: number;
  boyPct: number;
  girlPct: number;
  title: string;
}

function LiveStatsBlock({
  totalVotes,
  boyVotes,
  girlVotes,
  boyPct,
  girlPct,
  title,
}: LiveStatsBlockProps) {
  return (
    <div className="rounded-2xl border border-[#b8925a]/22 bg-[#fffdf9]/80 p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#2c2621]">
          <Users className="h-4 w-4 text-[#b8925a]" aria-hidden="true" />
          <span>{title}</span>
        </h3>
        <span className="rounded-full bg-[#f4ede2] px-3 py-0.5 text-xs font-medium text-[#7c6649] tabular-nums">
          {formatNumber(totalVotes)} مشارك
        </span>
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
          <span className="text-[#3e6180] tabular-nums">
            ولد: {formatNumber(boyPct)}% ({formatNumber(boyVotes)})
          </span>
          <span className="text-[#965359] tabular-nums">
            بنت: {formatNumber(girlPct)}% ({formatNumber(girlVotes)})
          </span>
        </div>

        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[#efe7dc]">
          <div
            className="h-full bg-[#6b90b2] transition-all duration-700 ease-out"
            style={{ width: `${boyPct}%` }}
          />
          <div
            className="h-full bg-[#c98b91] transition-all duration-700 ease-out"
            style={{ width: `${girlPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
