"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Player = { displayName: string; alias: string | null; companyName: string | null; businessType: string | null; publicRank: boolean; xp: number; coins: number; level: number };
type Mission = { id: string; title: string; description: string; xp: number; coins: number; choices: [string, string][]; done: boolean; locked: boolean };
type Game = { player: Player; missions: Mission[] };
const sectors = [["fitness","Фитнес-центр"],["cafe","Кафе / ресторан"],["pub","Паб"],["dropshipping","Дропшиппинг"],["services","Услуги"],["other","Другой бизнес"]];
const messages: Record<string,string> = {
  invalid_or_expired_init_data: "Время входа истекло. Закрой Mini App и открой снова из Telegram.",
  launch_already_used: "Этот запуск уже использован. Закрой и заново открой Mini App.",
  telegram_auth_not_configured: "Telegram-бот ещё не настроен на сервере.",
  office_unavailable: "Игровой сервер временно недоступен. Попробуй позже.",
  invalid_profile: "Укажи псевдоним (2–32 символа), название компании (2–80) и отрасль.",
  mission_locked: "Сначала заверши предыдущую миссию.",
  try_again: "AI Director: пересмотри решение. Подумай о пользе для бизнеса и безопасности.",
  not_authenticated: "Сессия истекла. Войди снова из Telegram.",
  rate_limited: "Слишком много попыток входа. Попробуй через минуту."
};
const getInitData = () => (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData || "";
async function request(path: string, method = "GET", body?: unknown) {
  const response = await fetch("/api/office/" + path, { method, cache: "no-store", credentials: "same-origin",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  return response.json();
}
const button = "rounded-xl bg-violet-400 px-5 py-3 text-sm font-black text-black disabled:opacity-50";
const input = "w-full rounded-xl border border-white/15 bg-[#08090d] p-3 text-sm text-white";

export default function OfficePlayPage() {
  const [game,setGame] = useState<Game | null>(null);
  const [loaded,setLoaded] = useState(false);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState("");
  const [alias,setAlias] = useState("");
  const [companyName,setCompanyName] = useState("");
  const [businessType,setBusinessType] = useState("other");
  const [publicRank,setPublicRank] = useState(false);
  const [editing,setEditing] = useState(false);
  function apply(next: Game) {
    setGame(next); setAlias(next.player.alias || "");
    setCompanyName(next.player.companyName || "");
    setBusinessType(next.player.businessType || "other");
    setPublicRank(next.player.publicRank);
  }
  useEffect(() => {
    request("state").then(r => {
      if (r.ok) apply(r.state);
      else if (r.reason !== "not_authenticated") setStatus(messages[r.reason] || "Не удалось загрузить профиль.");
    }).catch(() => setStatus("Нет связи с игровым сервером.")).finally(() => setLoaded(true));
  }, []);
  async function login() {
    const data = getInitData();
    if (!data) { setStatus("Открой эту страницу из кнопки Mini App в Telegram. Для браузера доступна демо-симуляция."); return; }
    setBusy(true); setStatus("");
    try {
      const auth = await request("auth", "POST", { initData: data });
      if (!auth.ok) { setStatus(messages[auth.reason] || "Не удалось войти."); return; }
      const r = await request("state");
      if (r.ok) apply(r.state); else setStatus(messages[r.reason] || "Не удалось загрузить профиль.");
    } catch { setStatus("Нет связи с игровым сервером."); } finally { setBusy(false); }
  }
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setStatus("");
    try {
      const r = await request("state", "PATCH", { alias, companyName, businessType, publicRank });
      if (r.ok) { apply(r.state); setEditing(false); setStatus("Профиль сохранён."); }
      else setStatus(messages[r.reason] || "Не удалось сохранить профиль.");
    } catch { setStatus("Нет связи с игровым сервером."); } finally { setBusy(false); }
  }
  async function answer(missionId: string, choice: string) {
    setBusy(true); setStatus("");
    try {
      const r = await request("state", "POST", { missionId, choice });
      if (r.ok) { apply(r.state); setStatus(r.already ? "Миссия уже выполнена." : "Миссия пройдена. Награды зачислены!"); }
      else setStatus(messages[r.reason] || "Миссия не выполнена.");
    } catch { setStatus("Нет связи с игровым сервером."); } finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try {
      const r = await request("auth", "DELETE", {});
      if (r.ok) { setGame(null); setStatus("Ты вышел из аккаунта."); } else setStatus("Не удалось выйти. Повтори попытку.");
    } catch { setStatus("Нет связи с игровым сервером."); } finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-[#08090d] px-4 py-6 text-white sm:px-8">
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
        <Link href="/lobby" className="text-xl font-black tracking-widest">THE <span className="text-violet-300">☠</span> OFFICE</Link>
        <div className="flex items-center gap-4 text-xs text-slate-300"><Link href="/leaderboard">Рейтинг</Link><Link href="/sims-office">Демо-офис</Link>{game && <button disabled={busy} onClick={logout}>Выйти</button>}</div>
      </header>
      <section className="mt-6 rounded-3xl border border-violet-400/20 bg-gradient-to-br from-[#1c1731] via-[#11131a] to-[#0c1116] p-6 sm:p-9">
        <p className="text-xs font-bold tracking-widest text-violet-300">СИМУЛЯЦИЯ · СЕЗОН 01</p>
        <h1 className="mt-3 text-4xl font-black sm:text-5xl">{game ? "Твой первый бизнес" : "Начни свою империю"}</h1>
        <p className="mt-3 max-w-xl text-sm text-slate-300">{game ? "Пройди обучение с AI Director. Здесь только игровые решения — реальные сервисы не подключаются." : "Войди через Telegram, создай компанию и сохрани прогресс между устройствами."}</p>
        {!loaded && <p className="mt-5 text-sm text-slate-400">Проверяем сессию…</p>}
        {loaded && !game && <div className="mt-6 flex flex-wrap gap-3"><button onClick={login} disabled={busy} className={button}>{busy ? "Подключение…" : "Войти через Telegram"}</button><Link className="rounded-xl border border-white/20 px-5 py-3 text-sm" href="/sims-office">Играть в локальное демо</Link></div>}
      </section>
      {status && <p role="status" className="mt-4 rounded-xl border border-violet-300/20 bg-violet-300/10 p-4 text-sm text-violet-100">{status}</p>}
      {game && <>
        <section className="mt-5 grid grid-cols-3 gap-3">
          {[["Уровень",game.player.level],["XP",game.player.xp],["Office Coins",game.player.coins]].map(([k,v]) => <div key={k} className="rounded-2xl border border-white/10 bg-[#11131a] p-4"><p className="text-xs text-slate-400">{k}</p><p className="mt-2 text-2xl font-black">{v}</p></div>)}
        </section>
        {(!game.player.companyName || editing) ? <form onSubmit={save} className="mt-5 space-y-4 rounded-2xl border border-white/10 bg-[#11131a] p-5">
          <h2 className="text-xl font-black">AI DIRECTOR · Знакомство</h2>
          <p className="text-sm text-slate-400">Привет, {game.player.displayName}! Как назовём компанию и в какой сфере будем развиваться?</p>
          <label className="block text-sm">Игровой псевдоним<input className={input} value={alias} onChange={e=>setAlias(e.target.value)} minLength={2} maxLength={32} required /></label>
          <label className="block text-sm">Название компании<input className={input} value={companyName} onChange={e=>setCompanyName(e.target.value)} minLength={2} maxLength={80} required /></label>
          <label className="block text-sm">Сфера бизнеса<select className={input} value={businessType} onChange={e=>setBusinessType(e.target.value)}>{sectors.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
          <label className="flex items-center gap-3 text-sm text-slate-300"><input type="checkbox" checked={publicRank} onChange={e=>setPublicRank(e.target.checked)} />Показывать мой псевдоним и XP в рейтинге</label>
          <div className="flex gap-3"><button className={button} disabled={busy}>Сохранить</button>{editing && <button type="button" onClick={()=>{apply(game);setEditing(false);}} className="text-sm text-slate-400">Отмена</button>}</div>
        </form> : <section className="mt-5 flex items-center justify-between rounded-2xl border border-white/10 bg-[#11131a] p-5"><div><p className="text-xs text-violet-300">КОМПАНИЯ · {game.player.alias}</p><h2 className="mt-1 text-xl font-black">{game.player.companyName}</h2><p className="mt-2 text-xs text-slate-400">{sectors.find(([id])=>id===game.player.businessType)?.[1]} · {game.player.publicRank ? "В рейтинге" : "Рейтинг скрыт"}</p></div><button className="text-sm text-violet-300" disabled={busy} onClick={()=>setEditing(true)}>Изменить</button></section>}
        <section className="mt-6 space-y-3"><h2 className="text-2xl font-black">Миссии</h2>
          <p className="text-sm text-slate-400">Стартовый курс: выбирай решения, подходящие для безопасной цифровизации бизнеса.</p>
          {game.missions.map(m=><article key={m.id} className="rounded-2xl border border-white/10 bg-[#11131a] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-black">{m.title}</h3><span className="text-xs font-bold text-amber-200">+{m.xp} XP · +{m.coins} Coins</span></div>
            <p className="mt-2 text-sm text-slate-400">{m.description}</p>
            {m.done ? <p className="mt-3 text-sm text-emerald-300">✓ Выполнено</p> : m.locked ? <p className="mt-3 text-xs text-slate-500">Заблокировано · завершите предыдущий шаг</p> :
              <div className="mt-4 grid gap-2 sm:grid-cols-2">{m.choices.map(([id,label])=><button key={id} disabled={busy || editing} onClick={()=>answer(m.id,id)} className="rounded-xl border border-violet-300/25 bg-violet-400/10 p-3 text-left text-sm hover:border-violet-300 disabled:opacity-50">{label}</button>)}</div>}
          </article>)}
        </section>
        <p className="mt-8 text-xs text-slate-500">Office Coins — виртуальные игровые очки без денежной стоимости. Локальное демо не влияет на серверный рейтинг.</p>
      </>}
    </div>
  </main>;
}
