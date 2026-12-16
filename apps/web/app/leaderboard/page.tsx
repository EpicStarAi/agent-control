"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
type Entry = { rank: number; alias: string; xp: number; level: number };

export default function LeaderboardPage() {
  const [players,setPlayers] = useState<Entry[]>([]);
  const [status,setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [revision,setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/office/leaderboard", { cache: "no-store" }).then(r=>r.json()).then(r=>{
      if (!active) return;
      if (r.ok) { setPlayers(r.players); setStatus("ok"); } else setStatus("error");
    }).catch(()=>{ if(active) setStatus("error"); });
    return ()=>{ active=false; };
  }, [revision]);
  return <main className="min-h-screen bg-[#08090d] px-4 py-6 text-white sm:px-8">
    <div className="mx-auto max-w-5xl">
      <header className="flex items-center justify-between border-b border-white/10 pb-5"><Link href="/lobby" className="text-lg font-black tracking-[.16em]">THE <span className="text-violet-300">☠</span> OFFICE</Link><Link href="/lobby" className="text-xs text-slate-400">← В ЛОББИ</Link></header>
      <section className="mt-10 text-center"><p className="text-xs tracking-widest text-amber-300">СЕЗОН 01 · ОСНОВАНИЕ</p><h1 className="mt-3 text-4xl font-black sm:text-6xl">ТАБЛИЦА <span className="text-violet-300">ЛИДЕРОВ</span></h1><p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-400">Рейтинг по XP из серверных миссий. Здесь только участники, которые согласились показывать свой результат.</p></section>
      <div className="mt-6 flex justify-between gap-3"><span className="font-bold text-violet-300">ТОП-100 ИГРОКОВ</span><button onClick={()=>{setStatus("loading");setRevision(x=>x+1);}} className="text-sm text-slate-300">Обновить ↻</button></div>
      <section className="mt-3 overflow-hidden rounded-2xl border border-white/10 bg-[#11131a]">
        <div className="grid grid-cols-[44px_1fr_70px] gap-3 border-b border-white/10 px-4 py-4 text-xs text-slate-400"><span>Место</span><span>Игрок</span><span className="text-right">XP</span></div>
        {status==="loading" ? <p className="p-8 text-center text-slate-400">Загрузка…</p> : status==="error" ? <p role="alert" className="p-8 text-center text-amber-200">Сервер рейтинга пока недоступен.</p> : players.length===0 ? <div className="p-10 text-center"><p className="text-3xl">♛</p><h2 className="mt-3 text-xl font-bold">Пока нет участников</h2><p className="mt-2 text-sm text-slate-400">Создай компанию и разреши показывать свой псевдоним в рейтинге.</p></div> : players.map(p=><div key={p.rank} className="grid grid-cols-[44px_1fr_70px] items-center gap-3 border-b border-white/5 px-4 py-4"><span className={p.rank===1?"font-black text-amber-300":"text-slate-400"}>{p.rank===1?"♛ 1":p.rank}</span><div className="min-w-0"><p className="break-words font-bold">{p.alias}</p><p className="text-xs text-slate-500">Уровень {p.level}</p></div><span className="text-right font-black text-violet-200">{p.xp}</span></div>)}
      </section>
      <div className="mt-6 text-center"><Link className="inline-block rounded-xl bg-violet-400 px-6 py-3 text-sm font-black text-black" href="/office-play">Начать игру</Link></div>
    </div>
  </main>;
}
