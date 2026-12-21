"use client";
import { useEffect, useState } from "react";

type OfficeMode = "simulation" | "workspace";
type Agent = { id: number; name: string; role: string; level: number };
type Mission = { id: number; title: string; description: string; coins: number; xp: number; done: boolean };
type ChatMessage = { id: number; from: "Director" | "Ты"; text: string };
type Game = { level: number; xp: number; coins: number; office: number; companyName: string; business: string; interviewDone: boolean; chat: ChatMessage[]; agents: Agent[]; missions: Mission[] };

const initial: Game = {
  level: 1, xp: 0, coins: 500, office: 1, companyName: "EPIC STAR LAB", business: "", interviewDone: false, chat: [{ id: 1, from: "Director", text: "Я AI Director твоей компании. Начнём с короткого интервью: чем будет заниматься наша компания? Например: AI-агентства, интернет-магазин, медиа или разработка." }],
  agents: [
    { id: 1, name: "Director", role: "AI Director", level: 1 },
    { id: 2, name: "Alex", role: "Operations Manager", level: 1 },
    { id: 3, name: "Mira", role: "Marketing Manager", level: 1 },
    { id: 4, name: "Byte", role: "AI Worker", level: 1 },
  ],
  missions: [
    { id: 1, title: "Сформировать миссию компании", description: "Определить ценность, которую создаёт наша AI-команда.", coins: 120, xp: 40, done: false },
    { id: 2, title: "Организовать первый отдел", description: "Распределить роли и ответственность.", coins: 160, xp: 55, done: false },
    { id: 3, title: "Запустить тестовый процесс", description: "Провести задачу от Director до Worker.", coins: 220, xp: 75, done: false },
  ],
};

export default function SimsOfficePage() {
  const [mode, setMode] = useState<OfficeMode>("simulation");
  const [game, setGame] = useState<Game>(initial);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("Добро пожаловать. Первое задание ждёт выполнения.");
  useEffect(() => {
    try { const raw = localStorage.getItem("sims-office-save-v1"); if (raw) { const saved = JSON.parse(raw) as Partial<Game>; setGame({ ...initial, ...saved, companyName: saved.companyName || initial.companyName, business: saved.business || "", interviewDone: saved.interviewDone ?? false, chat: saved.chat || initial.chat, agents: saved.agents || initial.agents, missions: saved.missions || initial.missions }); } } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem("sims-office-save-v1", JSON.stringify(game)); }, [game, ready]);

  const complete = (id: number) => {
    const mission = game.missions.find((item) => item.id === id);
    if (!mission || mission.done) return;
    const xp = game.xp + mission.xp;
    setGame((current) => ({
      ...current, xp, level: Math.floor(xp / 250) + 1, coins: current.coins + mission.coins,
      agents: current.agents.map((agent, index) => index === 0 ? { ...agent, level: Math.floor((xp) / 150) + 1 } : agent),
      missions: current.missions.map((item) => item.id === id ? { ...item, done: true } : item),
    }));
    setNotice("Миссия выполнена: +" + mission.coins + " Office Coins и +" + mission.xp + " XP.");
  };
  const hire = () => {
    const cost = 300 + game.agents.length * 100;
    if (game.coins < cost) { setNotice("Для найма нужно " + cost + " Office Coins."); return; }
    const names = ["Nova", "Pixel", "Echo", "Rex", "Luna", "Orbit"];
    const name = names[(game.agents.length - 4) % names.length] || "Agent";
    setGame((current) => ({ ...current, coins: current.coins - cost, agents: [...current.agents, { id: Date.now(), name, role: "AI Worker", level: 1 }] }));
    setNotice(name + " присоединился к команде.");
  };
  const upgrade = () => {
    const cost = game.office * 350;
    if (game.coins < cost) { setNotice("Для улучшения офиса нужно " + cost + " Office Coins."); return; }
    setGame((current) => ({ ...current, coins: current.coins - cost, office: current.office + 1 }));
    setNotice("Офис улучшен. Потенциал команды вырос.");
  };
  const sendToDirector = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const reply = !game.interviewDone
      ? "Принято. Зафиксировал направление: «" + text + "». Следующий шаг — сформулировать главную цель на ближайшие 30 дней. Что должно измениться благодаря нашей компании?"
      : "Принято. Добавляю это в план компании как предложение для обсуждения. В этой версии я работаю в режиме симуляции: не запускаю внешние сервисы и не выдаю игровые решения за реальные действия.";
    setGame((current) => ({
      ...current,
      business: current.interviewDone ? current.business : text,
      interviewDone: true,
      chat: [...current.chat, { id: Date.now(), from: "Ты", text }, { id: Date.now() + 1, from: "Director", text: reply }],
    }));
    setNotice("Director обновил черновик бизнес-профиля.");
  };
  const [draft, setDraft] = useState("");
  const reset = () => { if (window.confirm("Сбросить игровой прогресс на этом устройстве?")) { setGame(initial); setNotice("Новая компания создана."); } };
  if (!ready) return <main className="min-h-screen bg-[#090b12] p-8 text-white">Загрузка офиса…</main>;

  const done = game.missions.filter((mission) => mission.done).length;
  const next = game.level * 250;
  const progress = Math.min(100, Math.round((game.xp / next) * 100));
  const stats = [["Уровень компании", String(game.level), game.xp + " XP"], ["Office Coins", game.coins.toLocaleString("ru-RU"), "Виртуальная валюта"], ["Команда", String(game.agents.length), "AI-персонажей"], ["Миссии", done + "/" + game.missions.length, "Выполнено"]];
  return <main className="min-h-screen bg-[#090b12] text-slate-100"><div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5"><div><p className="text-xs font-bold tracking-[0.3em] text-cyan-300">THE OFFICE WORKSPACE · PLAYABLE PROTOTYPE</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">SIMS <span className="text-cyan-300">OFFICE</span></h1><p className="mt-1 text-sm text-slate-400">Твоя первая AI-компания начинается здесь.</p></div><div className="flex flex-wrap gap-2"><button onClick={() => setMode("simulation")} aria-pressed={mode === "simulation"} className={"rounded-xl border px-4 py-2 text-xs font-bold " + (mode === "simulation" ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-200" : "border-white/10 text-slate-400")}>SIMULATION</button><button onClick={() => setMode("workspace")} aria-pressed={mode === "workspace"} className={"rounded-xl border px-4 py-2 text-xs font-bold " + (mode === "workspace" ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : "border-white/10 text-slate-400")}>WORKSPACE</button><button onClick={reset} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-400">Сбросить игру</button><a className="rounded-xl border border-cyan-300/30 px-3 py-2 text-xs text-cyan-200" href="http://127.0.0.1:18310/stream-studio.html" target="_blank" rel="noreferrer">Студия стримеров · локально</a></div></header>
    {mode === "simulation" ? <>
    <section className="mt-6 rounded-2xl border border-white/10 bg-gradient-to-r from-cyan-950/60 via-slate-900 to-indigo-950/50 p-5 sm:p-7"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-cyan-200/70">Моя компания</p><h2 className="mt-1 text-2xl font-bold">{game.companyName}</h2><p className="mt-1 text-sm text-slate-400">Уровень {game.level} · Офис {game.office}</p></div><div className="min-w-52 flex-1 sm:max-w-xs"><div className="mb-2 flex justify-between text-xs text-slate-400"><span>Прогресс компании</span><span>{progress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-black/40"><div className="h-full rounded-full bg-cyan-400" style={{ width: progress + "%" }} /></div><p className="mt-2 text-right text-xs text-slate-500">{game.xp} / {next} XP до следующего уровня</p></div></div></section>
    <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(([label, value, hint]) => <article key={label} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-slate-500">{hint}</p></article>)}</section>
    <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"><section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-cyan-300">Quest board</p><h3 className="mt-1 text-xl font-bold">Задания компании</h3><div className="mt-4 space-y-3">{game.missions.map((mission) => <article key={mission.id} className="rounded-xl border border-white/10 bg-black/20 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><h4 className="font-semibold">{mission.title}</h4><p className="mt-1 text-sm text-slate-400">{mission.description}</p><p className="mt-3 text-xs text-cyan-200">Награда: {mission.coins} Coins · {mission.xp} XP</p></div><button disabled={mission.done} onClick={() => complete(mission.id)} className="rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:bg-emerald-500/20 disabled:text-emerald-300">{mission.done ? "Выполнено ✓" : "Завершить"}</button></div></article>)}</div><div className="mt-4 rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-4 py-3 text-sm text-cyan-100">{notice}</div></section>
    <section className="space-y-5"><div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-cyan-300">Office floor</p><h3 className="mt-1 text-xl font-bold">Моя команда</h3><div className="mt-4 space-y-3">{game.agents.map((agent) => <div key={agent.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400/10 font-black text-cyan-200">{agent.name.slice(0, 1)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{agent.name} <span className="text-xs font-normal text-cyan-300">Lv.{agent.level}</span></p><p className="truncate text-xs text-slate-500">{agent.role}</p></div></div>)}</div><button onClick={hire} className="mt-4 w-full rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-4 py-3 text-sm font-semibold text-cyan-100">+ Нанять AI Worker · {300 + game.agents.length * 100} Coins</button></div>
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-indigo-300">Office development</p><h3 className="mt-1 text-xl font-bold">Развитие офиса</h3><p className="mt-2 text-sm text-slate-400">Улучшай рабочее пространство и открывай место для роста команды.</p><button onClick={upgrade} className="mt-4 w-full rounded-xl bg-indigo-400 px-4 py-3 text-sm font-bold text-slate-950">Улучшить офис · {game.office * 350} Coins</button></div></section></div>
    <section className="mt-5 rounded-2xl border border-cyan-400/20 bg-cyan-950/20 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-cyan-300">Director room</p><h3 className="mt-1 text-xl font-bold">Общий чат с AI Director</h3></div><span className="rounded-lg border border-amber-300/20 bg-amber-300/5 px-3 py-1 text-[11px] text-amber-200">ДЕМО-РЕЖИМ · ОТВЕТЫ СЦЕНАРНЫЕ</span></div>
      <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-xl bg-black/20 p-3">{game.chat.map((message) => <div key={message.id} className={message.from === "Ты" ? "ml-8 rounded-xl bg-indigo-400/10 p-3" : "mr-8 rounded-xl bg-cyan-400/10 p-3"}><p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">{message.from}</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-200">{message.text}</p></div>)}</div>
      <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); sendToDirector(draft); setDraft(""); }}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Напиши Director..." className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/50" /><button type="submit" className="rounded-xl bg-cyan-400 px-4 py-3 text-sm font-bold text-slate-950">Отправить</button></form>
      <p className="mt-2 text-xs text-slate-500">Профиль бизнеса: {game.business || "ещё не заполнен"}. Сейчас чат использует демонстрационные сценарии, не подключён к языковой модели.</p>
    </section>
    <footer className="mt-8 border-t border-white/10 pt-4 text-center text-xs text-slate-600">SIMS OFFICE MVP · Прогресс хранится локально в браузере · Все Coins и действия виртуальные · Director пока работает в демо-режиме</footer>
    </> : <section className="mt-6 space-y-5">
      <div className="rounded-2xl border border-emerald-400/20 bg-gradient-to-r from-emerald-950/50 to-slate-900 p-6"><p className="text-xs font-bold tracking-[0.25em] text-emerald-300">REAL BUSINESS ENVIRONMENT</p><h2 className="mt-2 text-2xl font-black">AI ECOSYSTEM WORKSPACE</h2><p className="mt-2 max-w-3xl text-sm text-slate-300">Рабочая панель для управления реальными AI-агентами, задачами, отделами и подключёнными сервисами. Здесь будут отображаться только подтверждённые данные из backend.</p><p className="mt-4 inline-flex rounded-lg border border-amber-300/20 bg-amber-300/5 px-3 py-2 text-xs text-amber-200">CONNECTION STATUS: NOT CONNECTED · SAFE PREVIEW</p></div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-emerald-300">Command center</p><h3 className="mt-2 text-lg font-bold">AI Director</h3><p className="mt-2 text-sm text-slate-400">Единая точка постановки целей, планирования и делегирования задач.</p><p className="mt-4 text-xs text-amber-200">Backend connection required</p></article>
        <article className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-emerald-300">Organization</p><h3 className="mt-2 text-lg font-bold">Отделы и агенты</h3><p className="mt-2 text-sm text-slate-400">Иерархия Owner → Director → Operator → Managers → Workers, статусы и ответственность.</p><p className="mt-4 text-xs text-amber-200">Live agent registry not connected</p></article>
        <article className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-emerald-300">Operations</p><h3 className="mt-2 text-lg font-bold">Задачи и процессы</h3><p className="mt-2 text-sm text-slate-400">Очереди задач, исполнение, результаты, ошибки и журнал действий.</p><p className="mt-4 text-xs text-amber-200">Task API not connected</p></article>
        <article className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-emerald-300">Integrations</p><h3 className="mt-2 text-lg font-bold">MCP / API Hub</h3><p className="mt-2 text-sm text-slate-400">Подключение инструментов с отдельными разрешениями для каждого агента.</p><p className="mt-4 text-xs text-amber-200">No tools exposed in this preview</p></article>
        <article className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-emerald-300">Communication</p><h3 className="mt-2 text-lg font-bold">Telegram Gateway</h3><p className="mt-2 text-sm text-slate-400">Общий командный чат, личные боты агентов и подтверждения действий.</p><p className="mt-4 text-xs text-amber-200">Telegram gateway not connected</p></article>
        <article className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-widest text-emerald-300">Governance</p><h3 className="mt-2 text-lg font-bold">Доступы и аудит</h3><p className="mt-2 text-sm text-slate-400">Роли, лимиты, подтверждение опасных операций и неизменяемая история действий.</p><p className="mt-4 text-xs text-amber-200">Permission engine required</p></article>
      </div>
      <div className="rounded-2xl border border-amber-300/20 bg-amber-300/5 p-5"><h3 className="font-bold text-amber-100">Безопасный режим подключения</h3><p className="mt-2 text-sm text-slate-300">Сейчас это каркас рабочего интерфейса. Он не запускает агентов, не отправляет сообщения, не вызывает MCP/API и не изменяет реальные бизнес-системы. Следующий этап — подключить существующий agent-backend через отдельный адаптер, проверить авторизацию и разрешения, затем включить реальные операции по одной.</p></div>
    </section>}
  </div></main>;
}
