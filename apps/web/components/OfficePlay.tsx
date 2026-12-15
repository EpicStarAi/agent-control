"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { initTelegram } from "@/lib/telegram";
import { OBJECTIVES, SECTORS, STARTER_MISSION, type OfficePlayState } from "@/lib/officePlay";

const PATH = "/api/office/play";
const ERRORS: Record<string, string> = {
  login_required: "Откройте игру кнопкой Mini App в Telegram и войдите.",
  telegram_player_required: "Игровой профиль отделён от рабочего. Войдите через Telegram.",
  temporarily_unavailable: "Не удалось загрузить игру. Попробуйте ещё раз.",
  invalid_company: "Введите название от 2 до 48 символов и выберите отрасль.",
  invalid_objective: "Выберите цель из списка.",
  company_required: "Сначала создайте компанию.",
  disabled: "Игровой сервер ещё не открыт.",
};
const button = "rounded-xl bg-violet-400 px-4 py-3 font-bold text-slate-950 disabled:opacity-50";
const field = "w-full rounded-lg border border-white/20 bg-slate-950 p-3 text-white";

async function playableState(options?: RequestInit): Promise<OfficePlayState & { awarded?: boolean }> {
  const r = await fetch(PATH, { cache: "no-store", ...options });
  const data = await r.json();
  if (!r.ok) throw new Error(typeof data.error === "string" ? data.error : "temporarily_unavailable");
  return data;
}

export default function OfficePlay({ leaderboardOnly = false }: { leaderboardOnly?: boolean }) {
  const [game, setGame] = useState<OfficePlayState | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [hasTelegram, setHasTelegram] = useState(false);
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    setBusy(true);
    setError("");
    try { setGame(await playableState()); }
    catch (e) { setError(e instanceof Error ? e.message : "temporarily_unavailable"); }
    finally { setBusy(false); }
  }, []);

  useEffect(() => {
    setHasTelegram(Boolean(initTelegram()?.initData));
    void refresh();
  }, [refresh]);

  async function signIn() {
    const initData = initTelegram()?.initData;
    if (!initData) { setError("login_required"); return; }
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/auth/telegram", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ initData }),
      });
      if (r.status === 401) {
        setError("telegram_expired");
        return;
      }
      if (!r.ok) throw new Error("temporarily_unavailable");
      setGame(await playableState());
    } catch { setError("temporarily_unavailable"); }
    finally { setBusy(false); }
  }

  async function act(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = await playableState({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, action }) });
      setGame(next);
      setMessage(action === "create_company" ? "Компания создана." :
        next.awarded ? `Миссия выполнена: +${next.mission.reward} XP.` : "Награда за эту миссию уже получена.");
    } catch (e) { setError(e instanceof Error ? e.message : "temporarily_unavailable"); }
    finally { setBusy(false); }
  }

  return <section className="space-y-5">
    {error && <p role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
      {error === "telegram_expired" ? "Сессия запуска Telegram устарела. Закройте Mini App и откройте его снова." : ERRORS[error] ?? ERRORS.temporarily_unavailable}
    </p>}
    {message && <p role="status" className="font-bold text-emerald-300">{message}</p>}
    {!game && busy && <p role="status" className="text-slate-400">Загружаем игровой профиль…</p>}
    {!game && !busy && error !== "disabled" && <div className="flex flex-wrap gap-3">
      {hasTelegram && (error === "login_required" || error === "telegram_player_required") &&
        <button className={button} onClick={() => void signIn()}>Войти через Telegram</button>}
      <button className="rounded-xl border border-white/20 px-4 py-3" onClick={() => void refresh()}>Обновить</button>
      <Link className="rounded-xl border border-white/20 px-4 py-3" href="/sims-office">Открыть локальное демо</Link>
    </div>}
    {game && <>
      {!leaderboardOnly && <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#131622] p-5">
          <h2 className="mb-4 text-xl font-black">1. Компания</h2>
          {game.company ? <><p className="text-lg font-bold">{game.company.name}</p><p className="text-slate-400">{SECTORS[game.company.sector]} · {game.xp} XP</p></> :
            <form className="space-y-3" onSubmit={(e) => void act(e, "create_company")}>
              <label className="block">Публичное название в игровом рейтинге
                <input className={field} name="name" minLength={2} maxLength={48} required placeholder="Название компании" />
              </label>
              <label className="block">Отрасль
                <select className={field} name="sector" defaultValue="" required><option value="" disabled>Выбрать</option>
                  {Object.entries(SECTORS).map(([k,v]) => <option value={k} key={k}>{v}</option>)}</select>
              </label>
              <button className={button} disabled={busy}>Создать компанию</button>
            </form>}
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#131622] p-5">
          <h2 className="mb-3 text-xl font-black">2. {STARTER_MISSION.title}</h2>
          <p className="mb-4 text-slate-400">Выберите первую цель для компании. Награда: {game.mission.reward} XP.</p>
          {game.mission.claimed && game.mission.objective ? <p className="font-bold text-emerald-300">Выполнено: {OBJECTIVES[game.mission.objective]}</p> :
            game.company ? <form className="space-y-3" onSubmit={(e) => void act(e, "complete_starter")}>
              <label className="block">Первая цель
                <select className={field} name="objective" defaultValue="" required><option value="" disabled>Выбрать</option>
                  {Object.entries(OBJECTIVES).map(([k,v]) => <option value={k} key={k}>{v}</option>)}</select>
              </label>
              <button className={button} disabled={busy}>Подтвердить цель</button>
            </form> : <p className="text-slate-400">Сначала создайте компанию.</p>}
        </div>
      </div>}
      <div className="rounded-2xl border border-white/10 bg-[#131622] p-5">
        <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-black">{leaderboardOnly ? "Рейтинг компаний" : "3. Рейтинг компаний"}</h2>
          <button className="rounded-lg border border-white/20 px-3 py-2 text-sm" disabled={busy} onClick={() => void refresh()}>Обновить</button></div>
        {game.leaderboard.length === 0 ? <p className="mt-4 text-slate-400">Пока никто не завершил стартовую миссию.</p> :
          <ul className="mt-4 divide-y divide-white/10">{game.leaderboard.map((row) =>
            <li className="flex items-center justify-between gap-3 py-3" key={row.position}>
              <span className="min-w-0 break-words">#{row.position} · {row.company}{row.mine && <strong className="ml-2 text-violet-300">(вы)</strong>}</span>
              <strong className="whitespace-nowrap">{row.xp} XP</strong>
            </li>)}</ul>}
        <p className="mt-3 text-xs text-slate-400">В рейтинге только компании с подтверждённым сервером прогрессом. XP не имеют денежной стоимости.</p>
      </div>
    </>}
  </section>;
}
