const TONES = {
  amber: 'text-primary',
  mint: 'text-mint',
  violet: 'text-violet',
  rose: 'text-rose',
  default: 'text-foreground',
};

export default function StatTile({ label, value, hint, tone = 'default', detail }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-5 transition-colors hover:border-border">
      <div className="flex items-start justify-between gap-3">
        <span className="micro leading-relaxed">{label}</span>
        {detail ? <span className="font-mono text-[10px] text-muted-foreground/70">{detail}</span> : null}
      </div>
      <p className={`mt-7 font-display text-[40px] leading-none ${TONES[tone] || TONES.default}`}>{value}</p>
      <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  );
}