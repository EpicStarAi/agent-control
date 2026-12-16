"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Save = { level?: number; xp?: number; coins?: number; companyName?: string; agents?: unknown[]; missions?: { done?: boolean }[] };

export default function OfficeLobbyPage() {
  const [save, setSave] = useState<Save>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("sims-office-save-v1");
      if (raw) setSave(JSON.parse(raw) as Save);
    } catch { /* ignore invalid local demo save */ }
    setLoaded(true);
  }, []);

  const level = save.level ?? 1;
  const xp = save.xp ?? 0;
  const coins = save.coins ?? 500;
  const company = save.companyName ?? "МОЯ ПЕРВАЯ КОМПАНИЯ";
  const agents = save.agents?.length ?? 4;
  const missions = save.missions ?? [];
  const completed = missions.filter((m) => m.done).length;

  const tiles = [
    { title: "МИССИИ", subtitle: "Серверные задания и награды", href: "/office-play", icon: "▤", accent: "text-cyan-300" },
    { title: "МОЯ КОМАНДА", subtitle: "AI-сотрудники и отделы", href: "/sims-office", icon: "◈", accent: "text-violet-300" },
    { title: "РЕЙТИНГ", subtitle: "Игроки и компании", href: "/leaderboard", icon: "♛", accent: "text-amber-300" },
    { title: "ПРОФИЛЬ", subtitle: "Статистика онлайн-игрока", href: "/office-play", icon: "◎", accent: "text-emerald-300" },
  ];

  return <main className="min-h-screen overflow-hidden bg-[#08090d] text-white">
    <div className="pointer-events-none fixed inset-0 opacity-40" style={{ background: "radial-gradient(ellipse at 50% 18%, rgba(89,58,180,.28), transparent 48%), radial-gradient(ellipse at 85% 70%, rgba(0,170,190,.12), transparent 38%)" }} />
    <div className="relative mx-auto max-w-7xl px-4 py-5 sm:px-7">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <Link href="/lobby" className="text-xl font-black tracking-[.16em]">THE <span className="text-violet-300">☠</span> OFFICE</Link>
        <div className="flex items-center gap-3 text-xs text-slate-400"><span className="rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-1.5 text-violet-200">СЕЗОН 01 · ОСНОВАНИЕ</span><span>RU</span></div>
      </header>

      <section className="relative mt-6 overflow-hidden rounded-[2rem] border border-white/10 bg-[#11131c]">
        <div className="absolute inset-0" style={{ background: "linear-gradient(110deg,rgba(9,10,16,.98) 5%,rgba(13,14,26,.82) 52%,rgba(42,24,72,.4)), radial-gradient(circle at 78% 35%,rgba(133,82,255,.36),transparent 38%)" }} />
        <div className="absolute -right-10 bottom-0 top-0 hidden w-[48%] items-end justify-center md:flex">
          <div className="mb-0 flex h-[90%] w-[70%] items-center justify-center rounded-t-[48%] border border-violet-200/20 bg-gradient-to-b from-violet-300/10 via-slate-900/70 to-black/90 text-[9rem] shadow-[0_0_100px_rgba(124,58,237,.22)]">☠</div>
        </div>
        <div className="relative max-w-2xl p-6 sm:p-10">
          <p className="text-[10px] font-bold tracking-[.35em] text-violet-300">ТВОЯ БИЗНЕС-ИМПЕРИЯ НАЧИНАЕТСЯ ЗДЕСЬ</p>
          <h1 className="mt-4 text-4xl font-black leading-[.98] sm:text-6xl">ТВОЙ ОФИС.<br/><span className="text-violet-300">ТВОИ ПРАВИЛА.</span></h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-slate-300">Создавай компанию, нанимай AI-команду, выполняй миссии и поднимайся в рейтинге предпринимателей.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/office-play" className="rounded-xl bg-violet-400 px-6 py-3 text-sm font-black tracking-wide text-black shadow-[0_8px_35px_rgba(139,92,246,.28)]">ИГРАТЬ ONLINE ↗</Link>
            <Link href="/sims-office" className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold">ЛОКАЛЬНОЕ ДЕМО</Link>
          </div>
        </div>
      </section>

      <p className="mt-5 text-xs font-bold text-slate-400">ЛОКАЛЬНОЕ ДЕМО · отдельное сохранение, не влияет на рейтинг</p><section className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["УРОВЕНЬ", loaded ? String(level) : "—", "Игрок"],
          ["ОПЫТ", loaded ? xp.toLocaleString("ru-RU") + " XP" : "—", "Прогресс"],
          ["OFFICE COINS", loaded ? coins.toLocaleString("ru-RU") : "—", "Виртуальный баланс"],
          ["КОМАНДА", loaded ? String(agents) : "—", "AI-персонажи"],
        ].map(([label, value, hint]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[.045] p-4"><p className="text-[10px] tracking-[.18em] text-slate-500">{label}</p><p className="mt-2 text-2xl font-black">{value}</p><p className="mt-1 text-xs text-slate-500">{hint}</p></div>)}
      </section>

      <section className="mt-8">
        <div className="mb-4 flex items-end justify-between"><div><p className="text-[10px] font-bold tracking-[.3em] text-violet-300">ТВОЯ ШТАБ-КВАРТИРА</p><h2 className="mt-1 text-2xl font-black">ИГРОВОЕ ЛОББИ</h2></div><span className="text-xs text-slate-500">{completed} миссий выполнено</span></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((tile) => <Link key={tile.title} href={tile.href} className="group rounded-2xl border border-white/10 bg-[#11131a] p-5 transition hover:-translate-y-1 hover:border-violet-300/40 hover:bg-[#171827]"><span className={"text-3xl " + tile.accent}>{tile.icon}</span><h3 className="mt-5 font-black tracking-wide">{tile.title}</h3><p className="mt-1 text-xs text-slate-500">{tile.subtitle}</p><p className="mt-5 text-xs font-bold text-violet-300 opacity-0 transition group-hover:opacity-100">ОТКРЫТЬ ↗</p></Link>)}
        </div>
      </section>

      <section className="mt-8 grid gap-3 md:grid-cols-[1.3fr_.7fr]">
        <div className="rounded-2xl border border-white/10 bg-[#11131a] p-5"><p className="text-[10px] tracking-[.25em] text-cyan-300">ТЕКУЩАЯ КОМПАНИЯ</p><h3 className="mt-2 text-xl font-black">{company}</h3><p className="mt-1 text-sm text-slate-400">Уровень {level} · Основатель</p><div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-violet-400" style={{ width: Math.min(100, Math.round((xp / (level * 250)) * 100)) + "%" }} /></div><p className="mt-2 text-right text-[11px] text-slate-500">{xp} / {level * 250} XP</p></div>
        <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-5"><p className="text-[10px] tracking-[.25em] text-amber-200">СЛЕДУЮЩАЯ ЦЕЛЬ</p><h3 className="mt-2 text-xl font-black">ПЕРВЫЕ ШАГИ</h3><p className="mt-1 text-sm text-slate-400">Заверши стартовые миссии и собери свою AI-команду.</p><Link href="/office-play" className="mt-5 inline-block text-xs font-bold text-amber-200">ПЕРЕЙТИ К МИССИЯМ →</Link></div>
      </section>
      <footer className="mt-10 border-t border-white/10 py-5 text-[10px] tracking-[.15em] text-slate-600">THE OFFICE · ИГРОВАЯ СИМУЛЯЦИЯ · ПРОГРЕСС ДЕМО-ВЕРСИИ ХРАНИТСЯ В ЭТОМ БРАУЗЕРЕ</footer>
    </div>
  </main>;
}
