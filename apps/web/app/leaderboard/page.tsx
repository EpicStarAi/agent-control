"use client";

import Link from "next/link";

export default function LeaderboardPage() {
  return <main className="min-h-screen bg-[#08090d] px-4 py-6 text-white sm:px-8">
    <div className="mx-auto max-w-6xl">
      <header className="flex items-center justify-between border-b border-white/10 pb-5">
        <Link href="/lobby" className="text-lg font-black tracking-[.16em]">THE <span className="text-violet-300">☠</span> OFFICE</Link>
        <Link href="/lobby" className="text-xs text-slate-400 hover:text-white">← В ЛОББИ</Link>
      </header>
      <section className="mt-10 text-center">
        <p className="text-[10px] font-bold tracking-[.4em] text-amber-300">СЕЗОН 01 · ОСНОВАНИЕ</p>
        <h1 className="mt-3 text-4xl font-black sm:text-6xl">ТАБЛИЦА <span className="text-violet-300">ЛИДЕРОВ</span></h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-400">Здесь будут соревноваться основатели и их компании. Позиции формируются по подтверждённому сервером игровому прогрессу.</p>
      </section>
      <div className="mt-10 grid gap-3 sm:grid-cols-3">
        {[["ИГРОКИ","XP · уровень игрока"],["КОМПАНИИ","Развитие · бизнес-миссии"],["НЕДЕЛЯ","Опыт за текущую неделю"]].map(([title,desc],i)=><div key={title} className={"rounded-2xl border p-5 " +(i===0?"border-violet-300/40 bg-violet-300/[.08]":"border-white/10 bg-white/[.035]")}><p className="font-black">{title}</p><p className="mt-1 text-xs text-slate-500">{desc}</p></div>)}
      </div>
      <section className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#11131a]">
        <div className="grid grid-cols-[55px_1fr_100px] gap-3 border-b border-white/10 px-5 py-4 text-[10px] tracking-[.2em] text-slate-500"><span>МЕСТО</span><span>ИГРОК / КОМПАНИЯ</span><span className="text-right">РЕЙТИНГ</span></div>
        <div className="px-5 py-20 text-center"><div className="text-5xl text-violet-300">♛</div><h2 className="mt-5 text-xl font-black">РЕЙТИНГ ПОКА ПУСТ</h2><p className="mx-auto mt-2 max-w-md text-sm text-slate-500">Стань одним из первых игроков. После запуска серверной регистрации здесь появятся реальные участники и подтверждённые результаты.</p><Link href="/sims-office" className="mt-6 inline-block rounded-xl bg-violet-400 px-6 py-3 text-xs font-black text-black">НАЧАТЬ ИГРУ</Link></div>
      </section>
      <p className="mt-5 text-center text-[10px] text-slate-600">РЕЙТИНГ НЕ СОДЕРЖИТ ТЕСТОВЫХ ИГРОКОВ И НЕ НАЗНАЧАЕТ МЕСТА ВРУЧНУЮ</p>
    </div>
  </main>;
}
