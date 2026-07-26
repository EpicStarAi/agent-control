import { useState, useEffect } from "react";
import { useLocation } from "wouter";

// Referral gate for EPICGRAM Web Client. Same logic as epicgram/apps/web/app/gate/page.tsx
// but adapted for the Vite/Wouter client. Auth calls go through /api/auth/* (api-server).

const ERRORS: Record<string, string> = {
  invalid:             "Неверный код",
  revoked:             "Код отозван",
  expired:             "Код истёк",
  exhausted:           "Код исчерпан",
  rate_limited:        "Слишком много попыток — подождите",
  network:             "Сеть недоступна",
  service_unavailable: "База данных недоступна — попробуйте позже",
};

export interface SessionInfo {
  authenticated: boolean;
  user?:      { id: string; displayName: string; role: string };
  workspace?: { id: string; title: string };
}

/** Fetch current session from the api-server. Resolves even if auth is not configured. */
export async function fetchSession(): Promise<SessionInfo> {
  try {
    const r = await fetch("/api/auth/session", { credentials: "include" });
    return (await r.json()) as SessionInfo;
  } catch {
    return { authenticated: false };
  }
}

const wrap: React.CSSProperties = {
  minHeight: "100vh", display: "grid", placeItems: "center",
  background: "radial-gradient(120% 120% at 50% 30%, #0a1226, #05070f 60%, #020308)",
  color: "#eaf6ff", fontFamily: "Segoe UI, system-ui, Arial, sans-serif", padding: 24,
};
const card: React.CSSProperties = {
  width: "min(94vw, 420px)",
  background: "linear-gradient(180deg, rgba(15,23,48,.95), rgba(8,12,26,.97))",
  border: "1px solid rgba(255,255,255,.08)",
  borderRadius: 22, padding: "34px 30px",
  boxShadow: "0 30px 80px rgba(0,0,0,.6), 0 0 0 1px rgba(168,85,247,.08)",
  textAlign: "center",
};
const inp: React.CSSProperties = {
  width: "100%", marginTop: 8,
  background: "#070b17", border: "1px solid rgba(255,255,255,.08)",
  borderRadius: 12, padding: "14px 16px",
  color: "#fff", fontSize: 16, letterSpacing: ".12em",
  outline: "none", textAlign: "center",
};
const btn: React.CSSProperties = {
  marginTop: 18, width: "100%", border: "none", borderRadius: 12,
  padding: 15, fontWeight: 800, fontSize: 16, color: "#04121a",
  cursor: "pointer",
  background: "linear-gradient(92deg, #22e3ff, #7b5cff 60%, #ff2bd6)",
};
const btnDisabled: React.CSSProperties = { ...btn, opacity: .5, cursor: "not-allowed" };
const tag = (color: string): React.CSSProperties => ({
  display: "inline-block", fontSize: 11, letterSpacing: ".18em", textTransform: "uppercase",
  color, border: `1px solid ${color}55`, borderRadius: 999,
  padding: "5px 12px", background: "rgba(10,15,30,.6)",
});

export default function Gate() {
  const [, navigate] = useLocation();
  const [code, setCode]   = useState("");
  const [busy, setBusy]   = useState(false);
  const [err,  setErr]    = useState("");
  const [sess, setSess]   = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  // Check existing session on mount — redirect to /client immediately if already authed.
  useEffect(() => {
    fetchSession().then(s => {
      if (s.authenticated) { navigate("/client"); return; }
      setSess(s);
      setLoading(false);
    });
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/auth/referral-login", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      }).then(x => x.json()) as { ok: boolean; reason?: string };

      if (r.ok) {
        navigate("/client");
        return;
      }
      setErr(ERRORS[r.reason ?? ""] || "Ошибка");
    } catch {
      setErr(ERRORS["network"]!);
    } finally {
      setBusy(false);
    }
  }

  async function doLogout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
    setSess({ authenticated: false }); setCode(""); setErr("");
  }

  if (loading) {
    return (
      <div style={wrap}>
        <div style={{ color: "#9fc0da", fontSize: 14 }}>Проверка сессии…</div>
      </div>
    );
  }

  if (sess?.authenticated) {
    return (
      <div style={wrap}>
        <div style={card}>
          <div style={tag("#39ff14")}>● Private Workspace</div>
          <h2 style={{ margin: "16px 0 4px", fontSize: 22 }}>Доступ открыт</h2>
          <div style={{ color: "#9fc0da", fontSize: 14 }}>
            {sess.user?.displayName} · {sess.user?.role}
            <br />{sess.workspace?.title}
          </div>
          <button
            style={{ ...btn, marginTop: 18 }}
            onClick={() => navigate("/client")}
          >
            Войти в клиент →
          </button>
          <div style={{ marginTop: 10, display: "flex", justifyContent: "center" }}>
            <button
              style={{
                background: "transparent", color: "#8aa",
                border: "1px solid rgba(255,255,255,.12)",
                borderRadius: 10, padding: "8px 12px", fontSize: 12, cursor: "pointer",
              }}
              onClick={doLogout}
            >
              Выйти
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <form style={card} onSubmit={submit}>
        <div style={{ fontWeight: 900, fontSize: 30, letterSpacing: "-.01em" }}>
          EPIC<span style={{ filter: "drop-shadow(0 0 14px #ff2bd6)" }}>💀</span>GRAM
        </div>
        <div style={{ marginTop: 12 }}>
          <span style={tag("#22e3ff")}>Access Gate</span>
        </div>
        <h2 style={{ margin: "16px 0 4px", fontSize: 20 }}>Закрытый доступ</h2>
        <p style={{ color: "#9fc0da", fontSize: 13, lineHeight: 1.5, margin: 0 }}>
          Введите referral-код для входа в рабочую область.
        </p>
        <input
          style={inp}
          value={code}
          onChange={e => setCode(e.target.value)}
          placeholder="REFERRAL CODE"
          autoFocus
          autoComplete="off"
        />
        {err && (
          <div style={{ color: "#ff6b8b", fontSize: 13, marginTop: 10 }}>{err}</div>
        )}
        <button style={busy ? btnDisabled : btn} disabled={busy} type="submit">
          {busy ? "Проверяю…" : "Войти"}
        </button>
        <div style={{ marginTop: 16 }}>
          <a
            href="https://epicstarai.github.io/agent-control/"
            style={{ color: "#6f93b0", fontSize: 12 }}
            target="_blank" rel="noreferrer"
          >
            → Открыть PUBLIC DEMO (без входа)
          </a>
        </div>
      </form>
    </div>
  );
}
