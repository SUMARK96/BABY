"use client";

import { useEffect, useMemo, useState } from "react";
import { formatNumber } from "@/lib/utils";

interface CountdownCopy {
  heading: string;
  subheading: string;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  momentArrivedTitle: string;
  momentArrivedBody: string;
}

interface EventCountdownPreviewProps {
  targetIso: string;
  copy: CountdownCopy;
}

interface TimeParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  arrived: boolean;
}

function computeRemaining(targetMs: number, nowMs: number): TimeParts {
  const diff = Math.max(0, targetMs - nowMs);
  if (diff === 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, arrived: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, arrived: false };
}

/**
 * Display-only countdown to the planned event time (Dec 25, 2026 9:00 PM Asia/Dubai).
 * Does NOT trigger the actual reveal — reveal activation remains strictly manual
 * and server-authoritative via the administrator dashboard.
 */
export function EventCountdownPreview({
  targetIso,
  copy,
}: EventCountdownPreviewProps) {
  const targetMs = useMemo(() => new Date(targetIso).getTime(), [targetIso]);
  const [remaining, setRemaining] = useState<TimeParts | null>(null);

  useEffect(() => {
    const update = () => setRemaining(computeRemaining(targetMs, Date.now()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [targetMs]);

  const units = [
    { key: "days", value: remaining?.days ?? null, label: copy.days },
    { key: "hours", value: remaining?.hours ?? null, label: copy.hours },
    { key: "minutes", value: remaining?.minutes ?? null, label: copy.minutes },
    { key: "seconds", value: remaining?.seconds ?? null, label: copy.seconds },
  ];

  if (remaining?.arrived) {
    return (
      <div className="rounded-2xl border border-[#b8925a]/30 bg-[#fffdf9]/75 px-6 py-5 text-center">
        <p className="text-base font-semibold text-[#2c2621]">
          {copy.momentArrivedTitle}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-[#6b5f55]">
          {copy.momentArrivedBody}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-sm font-semibold text-[#8c6a38]">{copy.heading}</p>
        <p className="mt-1.5 text-xs text-[#6b5f55] sm:text-sm">
          {copy.subheading}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-2.5 sm:gap-4" aria-live="off">
        {units.map((unit) => (
          <div
            key={unit.key}
            className="flex flex-col items-center rounded-2xl border border-[#b8925a]/22 bg-[#fffdf9]/85 px-2 py-3.5 shadow-[0_8px_24px_-16px_rgba(44,38,33,0.22)] sm:px-4 sm:py-5"
          >
            <span
              dir="ltr"
              className="text-2xl font-semibold text-[#2c2621] tabular-nums sm:text-4xl"
            >
              {unit.value === null
                ? "--"
                : formatNumber(unit.value).padStart(2, "0")}
            </span>
            <span className="mt-1 text-xs font-medium text-[#8c6a38]">
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
