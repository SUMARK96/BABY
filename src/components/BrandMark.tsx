import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
}

/**
 * Balanced geometric champagne-gold crest featuring an overlapping
 * four-point star and delicate circular wax-seal halo — completely gender-neutral.
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-14 w-14 text-[#b8925a]", className)}
      aria-hidden="true"
    >
      <circle
        cx="40"
        cy="40"
        r="34"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeOpacity="0.45"
      />
      <circle
        cx="40"
        cy="40"
        r="28.5"
        stroke="currentColor"
        strokeWidth="0.7"
        strokeDasharray="2 3.5"
        strokeOpacity="0.65"
      />
      {/* Left powder-blue tiny dot */}
      <circle cx="20" cy="40" r="2" fill="#6b90b2" fillOpacity="0.75" />
      {/* Right muted-rose tiny dot */}
      <circle cx="60" cy="40" r="2" fill="#c98b91" fillOpacity="0.75" />
      {/* Center champagne star */}
      <path
        d="M40 19C40 31.2 46.8 39 54 40C46.8 41 40 48.8 40 61C40 48.8 33.2 41 26 40C33.2 39 40 31.2 40 19Z"
        stroke="currentColor"
        strokeWidth="1.25"
        fill="url(#brandGoldWash)"
      />
      <circle cx="40" cy="40" r="2.2" fill="#8c6a38" />
      <defs>
        <linearGradient
          id="brandGoldWash"
          x1="26"
          y1="19"
          x2="54"
          y2="61"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#d7be93" stopOpacity="0.45" />
          <stop offset="1" stopColor="#b8925a" stopOpacity="0.18" />
        </linearGradient>
      </defs>
    </svg>
  );
}
