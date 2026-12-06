const TONES = {
  amber: 'border-primary/35 bg-primary/10 text-primary',
  mint: 'border-mint/35 bg-mint/10 text-mint',
  violet: 'border-violet/35 bg-violet/10 text-violet',
  rose: 'border-rose/35 bg-rose/10 text-rose',
  muted: 'border-border bg-white/[0.03] text-muted-foreground',
};

export default function StatusPill({ tone = 'muted', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] font-mono text-[9px] uppercase tracking-[0.2em] ${TONES[tone] || TONES.muted} ${className}`}
    >
      {children}
    </span>
  );
}