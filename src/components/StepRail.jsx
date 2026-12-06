import { Check } from 'lucide-react';

export default function StepRail({ steps = [], compact = false }) {
  if (!steps.length) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2">
      {steps.map((step, i) => (
        <span key={`${step.label}-${i}`} className="flex items-center gap-2">
          <span
            title={step.detail || undefined}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono uppercase tracking-[0.14em] ${
              compact ? 'text-[8.5px]' : 'text-[9px]'
            } ${
              step.status === 'done'
                ? 'border-mint/25 bg-mint/10 text-mint'
                : step.status === 'live'
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border/60 text-muted-foreground/70'
            }`}
          >
            {step.status === 'done' ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : null}
            {step.status === 'live' ? <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary" /> : null}
            {step.label}
          </span>
          {i < steps.length - 1 ? <span className="h-px w-3 bg-border" /> : null}
        </span>
      ))}
    </div>
  );
}