import { useState } from 'react';
import { ChevronDown, Quote, FileText, MessageSquareQuote } from 'lucide-react';
import { LevelBadge, TypeTag } from './Level.jsx';

const BORDER = { stop: 'border-rose/45', check: 'border-primary/40', headsup: 'border-amber/40', clear: 'border-mint/40' };

export default function WarningCard({ w, open: openInit = false, compact = false }) {
  const [open, setOpen] = useState(openInit);
  return (
    <div className={`rounded-2xl border bg-card/60 ${BORDER[w.level]} ${w.level === 'stop' ? 'shadow-[0_0_0_1px_hsl(var(--rose)/0.15),0_12px_40px_-12px_hsl(var(--rose)/0.35)]' : ''}`}>
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <LevelBadge level={w.level} />
          <TypeTag type={w.type} />
        </div>
        <h3 className={`mt-3 font-display leading-tight ${compact ? 'text-xl' : 'text-[26px]'}`}>{w.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-foreground/80">{w.detail}</p>
        {w.suggestion ? (
          <p className="mt-3 rounded-xl border border-border/60 bg-white/[0.02] px-3.5 py-2.5 text-[13px] leading-relaxed text-foreground/85">
            <span className="micro mr-2">Agent flags · clinician decides</span>
            {w.suggestion}
          </p>
        ) : null}
        {w.priorReview?.length ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Reviewed before: {w.priorReview.map((r) => `${r.by} ${r.decision} on ${r.date} (${r.reason})`).join('; ')}
          </p>
        ) : null}
        <button onClick={() => setOpen(!open)} className="mt-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground">
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} /> Why? Trace {w.evidence.length} source{w.evidence.length === 1 ? '' : 's'}
        </button>
      </div>
      {open ? (
        <ol className="space-y-2 border-t border-border/60 px-5 py-4">
          {w.evidence.map((e, i) => (
            <li key={`${e.factId}-${i}`} className="flex gap-3 text-[13px] leading-relaxed">
              {e.verbatim ? <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-violet" /> : <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
              <div>
                <p className="text-foreground/90">{e.summary}</p>
                {e.verbatim ? (
                  <p className="mt-1 flex gap-1.5 italic text-violet/90">
                    <Quote className="h-3 w-3 shrink-0" /> {e.verbatim}
                  </p>
                ) : null}
                <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/80">
                  memory {e.factId} · {e.source?.facility || e.source?.kind} · {e.date}
                </p>
              </div>
            </li>
          ))}
          <li className="pt-1 font-mono text-[10px] text-muted-foreground/70">rule: {w.rule}{w.knowledge?.length ? ` · knowledge: ${w.knowledge.join(', ')}` : ''}</li>
        </ol>
      ) : null}
    </div>
  );
}
