export function AudioWaveform({
  active,
  volume,
  accent = "blue",
}: {
  active: boolean;
  volume: number;
  accent?: "blue" | "emerald";
}) {
  const bars = [0.4, 0.72, 1, 0.85, 0.58, 0.92, 0.65, 0.45, 0.8, 0.52, 0.68, 0.38];
  const activeColor = accent === "emerald" ? "bg-emerald-600" : "bg-blue-600";

  return (
    <div
      className="flex items-center justify-center gap-1.5 h-10"
      aria-label={active ? "Đang thu âm giọng nói" : "Trạng thái chờ thu âm"}
    >
      {bars.map((weight, idx) => {
        const dynamicHeight = active
          ? Math.max(22, Math.min(100, Math.round((0.25 + volume * 0.95 * weight) * 100)))
          : 20;
        return (
          <span
            key={idx}
            className={`w-1.5 rounded-full transition-all duration-100 ${
              active ? activeColor : "bg-slate-200"
            }`}
            style={{ height: `${dynamicHeight}%` }}
          />
        );
      })}
    </div>
  );
}
