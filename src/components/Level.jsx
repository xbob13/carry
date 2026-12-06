import { OctagonX, TriangleAlert, Eye, ShieldCheck } from 'lucide-react';
import { LEVELS, WARNING_TYPES } from '../../core/facts.js';

const ICON = { stop: OctagonX, check: TriangleAlert, headsup: Eye, clear: ShieldCheck };

export function LevelBadge({ level, className = '' }) {
  const Icon = ICON[level];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] font-mono text-[9.5px] uppercase tracking-[0.18em] lvl-${level} ${className}`}>
      <Icon className="h-3 w-3" strokeWidth={2.2} />
      {LEVELS[level].label}
    </span>
  );
}

export function TypeTag({ type }) {
  return <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{WARNING_TYPES[type] || type}</span>;
}

export { LEVELS, WARNING_TYPES };
