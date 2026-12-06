// Layout adapted from PersonaMail's AppShell.
import { Link, NavLink, Outlet } from 'react-router-dom';
import { HeartPulse, ShieldAlert, Route, Lock, BookCheck, Database, Info } from 'lucide-react';
import { useEngine } from '../lib/engine.jsx';

const NAV = [
  { to: '/', label: 'The story', icon: HeartPulse, end: true },
  { to: '/warnings', label: 'Warnings', icon: ShieldAlert },
  { to: '/trace', label: 'Trace', icon: Route },
  { to: '/gate', label: 'Gatekeeper', icon: Lock },
  { to: '/cases', label: 'Real cases', icon: BookCheck },
  { to: '/memory', label: 'Meko memory', icon: Database },
  { to: '/about', label: 'About & safety', icon: Info },
];

function navClass({ isActive }) {
  return [
    'group flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition-colors',
    isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-white/[0.04] hover:text-foreground',
  ].join(' ');
}

export default function AppShell() {
  const engine = useEngine();
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-[1560px] flex-col lg:flex-row">
        <aside className="sticky top-0 z-30 border-b border-border/60 bg-background/85 px-5 py-4 backdrop-blur-xl lg:h-screen lg:w-[258px] lg:shrink-0 lg:border-b-0 lg:border-r lg:px-7 lg:py-9">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 font-display text-lg leading-none text-primary">C</span>
            <span className="block">
              <span className="block font-display text-[21px] leading-none tracking-tight">CARRY</span>
              <span className="mt-1 block font-mono text-[8.5px] uppercase tracking-[0.3em] text-muted-foreground">memory that travels</span>
            </span>
          </Link>
          <nav className="mt-5 flex gap-1 overflow-x-auto pb-1 lg:mt-10 lg:flex-col lg:overflow-visible lg:pb-0">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={navClass}>
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="mt-8 hidden rounded-2xl border border-border/60 bg-card/40 p-4 lg:block">
            <p className="micro">Engine</p>
            <p className="mt-2 flex items-center gap-2 text-sm text-foreground">
              <span className={`h-1.5 w-1.5 rounded-full ${engine?.ready ? 'bg-mint' : 'animate-pulse-soft bg-primary'}`} />
              {engine?.ready ? `Ran live in your browser (${engine.ms} ms)` : 'Running…'}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              Synthetic patients only. Not a medical device. Built for ContextCon on Meko by YugabyteDB.
            </p>
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function Page({ eyebrow, title, intro, children, actions }) {
  return (
    <div className="px-5 py-8 lg:px-12 lg:py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-3xl">
          {eyebrow ? <p className="micro">{eyebrow}</p> : null}
          <h1 className="mt-3 font-display text-[42px] leading-[1.02] tracking-tight lg:text-[54px]">{title}</h1>
          {intro ? <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{intro}</p> : null}
        </div>
        {actions}
      </div>
      <div className="mt-10">{children}</div>
    </div>
  );
}
