export default function MoonPhase({ phase, size = 18 }: { phase: "full" | "new" | "waxing"; size?: number }) {
  const full = phase === "full";
  const waxing = phase === "waxing";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle
        cx="12" cy="12" r="10"
        fill={full ? "#F4F1E6" : "#1D2951"}
        stroke={phase === "new" ? "#FFC000" : "#1D2951"}
        strokeWidth="1.5"
      />
      {waxing && (
        <path
          d="M 12 2 A 10 10 0 0 1 12 22 A 4 10 0 0 1 12 2 Z"
          fill="#F4F1E6"
        />
      )}
      {full && (
        <>
          <circle cx="9" cy="9" r="1.6" fill="#D9D4C2" />
          <circle cx="15" cy="14" r="2.2" fill="#D9D4C2" />
          <circle cx="8.5" cy="15.5" r="1.1" fill="#D9D4C2" />
        </>
      )}
    </svg>
  );
}