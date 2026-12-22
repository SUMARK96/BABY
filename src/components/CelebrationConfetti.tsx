import type { GenderChoice } from "@/lib/supabase/types";

interface CelebrationConfettiProps {
  gender: GenderChoice;
}

const PIECES = [
  { left: "6%", delay: "0s", duration: "4.6s", size: "h-2.5 w-2.5", shape: "rounded-full" },
  { left: "14%", delay: "0.7s", duration: "5.2s", size: "h-3 w-1.5", shape: "rounded-sm" },
  { left: "22%", delay: "0.3s", duration: "4.9s", size: "h-2 w-2", shape: "rounded-full" },
  { left: "31%", delay: "1.1s", duration: "5.5s", size: "h-3.5 w-1.5", shape: "rounded-sm" },
  { left: "40%", delay: "0.2s", duration: "4.4s", size: "h-2.5 w-2.5", shape: "rounded-full" },
  { left: "49%", delay: "0.9s", duration: "5.1s", size: "h-3 w-1.5", shape: "rounded-sm" },
  { left: "58%", delay: "0.5s", duration: "4.7s", size: "h-2.5 w-2.5", shape: "rounded-full" },
  { left: "67%", delay: "1.4s", duration: "5.4s", size: "h-3 w-1.5", shape: "rounded-sm" },
  { left: "76%", delay: "0.1s", duration: "4.8s", size: "h-2 w-2", shape: "rounded-full" },
  { left: "84%", delay: "0.8s", duration: "5.3s", size: "h-3.5 w-1.5", shape: "rounded-sm" },
  { left: "92%", delay: "0.4s", duration: "4.5s", size: "h-2.5 w-2.5", shape: "rounded-full" },
  { left: "19%", delay: "1.8s", duration: "5.6s", size: "h-2 w-2", shape: "rounded-full" },
  { left: "52%", delay: "1.6s", duration: "5.0s", size: "h-2.5 w-2.5", shape: "rounded-full" },
  { left: "80%", delay: "2.0s", duration: "5.7s", size: "h-3 w-1.5", shape: "rounded-sm" },
];

export function CelebrationConfetti({ gender }: CelebrationConfettiProps) {
  const palette =
    gender === "boy"
      ? ["#6b90b2", "#8fb3d4", "#c8ddf0", "#b8925a", "#e4cfa9"]
      : ["#c98b91", "#dfa7ad", "#f4d6d9", "#b8925a", "#e4cfa9"];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {PIECES.map((piece, idx) => (
        <span
          key={idx}
          className={`animate-confetti-fall absolute -top-6 ${piece.size} ${piece.shape}`}
          style={{
            left: piece.left,
            backgroundColor: palette[idx % palette.length],
            animationDelay: piece.delay,
            animationDuration: piece.duration,
          }}
        />
      ))}
    </div>
  );
}
