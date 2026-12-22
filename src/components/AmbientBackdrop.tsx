export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Warm ivory base gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 0%, #fffdf9 0%, #fbf8f3 48%, #f3ebe0 100%)",
        }}
      />

      {/* Balanced soft powder-blue wash (neutral) */}
      <div
        className="animate-aura-breathe absolute -top-28 -start-28 h-[420px] w-[420px] rounded-full blur-3xl sm:h-[560px] sm:w-[560px]"
        style={{
          background:
            "radial-gradient(circle, rgba(169, 198, 222, 0.28) 0%, rgba(169, 198, 222, 0) 70%)",
        }}
      />

      {/* Balanced soft antique-blush wash (neutral) */}
      <div
        className="animate-aura-breathe absolute -top-20 -end-28 h-[420px] w-[420px] rounded-full blur-3xl sm:h-[560px] sm:w-[560px]"
        style={{
          animationDelay: "3s",
          background:
            "radial-gradient(circle, rgba(226, 182, 186, 0.27) 0%, rgba(226, 182, 186, 0) 70%)",
        }}
      />

      {/* Warm champagne center glow */}
      <div
        className="absolute bottom-0 start-1/2 h-[380px] w-[720px] -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
        style={{
          background:
            "radial-gradient(circle, rgba(215, 190, 147, 0.22) 0%, rgba(215, 190, 147, 0) 72%)",
        }}
      />

      {/* Delicate floating gold motes */}
      <span
        className="animate-float-slow absolute top-[18%] start-[12%] h-1.5 w-1.5 rounded-full bg-[#c6a16b]/55"
        style={{ animationDelay: "0s" }}
      />
      <span
        className="animate-float-slow absolute top-[28%] end-[16%] h-1 w-1 rounded-full bg-[#b8925a]/60"
        style={{ animationDelay: "1.8s" }}
      />
      <span
        className="animate-float-slow absolute top-[62%] start-[8%] h-1 w-1 rounded-full bg-[#c98b91]/45"
        style={{ animationDelay: "2.9s" }}
      />
      <span
        className="animate-float-slow absolute top-[56%] end-[10%] h-1.5 w-1.5 rounded-full bg-[#6b90b2]/40"
        style={{ animationDelay: "4.1s" }}
      />
      <span
        className="animate-float-slow absolute bottom-[18%] start-[26%] h-1 w-1 rounded-full bg-[#b8925a]/45"
        style={{ animationDelay: "5.2s" }}
      />
    </div>
  );
}
