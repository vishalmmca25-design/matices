import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { getMe, login, register, type Me } from "./api";
import { useDuel } from "./useDuel";
import "./styles.css";

const TOTAL = 60;
const SIGNS: Record<string, string> = { ADDITION: "+", SUBTRACTION: "−", MULTIPLICATION: "×", DIVISION: "÷" };
const KEYS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "-", "0", "."];

function Auth({ onToken }: { onToken: (t: string) => void }) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email"));
    const password = String(data.get("password"));
    setBusy(true);
    setError("");
    try {
      if (isNew) await register(email, password);
      onToken(await login(email, password));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>7 × 8 = ?<small>Answer faster than your rival.</small></h1>
      <form onSubmit={submit}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{isNew ? "Create account" : "Log in"}</button>
        <button type="button" onClick={() => setIsNew(!isNew)}>
          {isNew ? "I already have an account" : "Create a new account"}
        </button>
      </form>
    </main>
  );
}

function Game({ token, me, onLogout }: { token: string; me: Me; onLogout: () => void }) {
  const duel = useDuel(token, me.id);
  const [answer, setAnswer] = useState("");
  const q = duel.question;

  useEffect(() => setAnswer(""), [q?.id, duel.wrong]);

  const press = (key: string) => setAnswer((a) => (a + key).slice(0, 8));
  const erase = () => setAnswer((a) => a.slice(0, -1));
  const enter = () => duel.submit(answer);

  useEffect(() => {
    if (duel.phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (KEYS.includes(e.key)) press(e.key);
      else if (e.key === "Backspace") erase();
      else if (e.key === "Enter") {
        e.preventDefault();
        enter();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (duel.phase === "playing" && q)
    return (
      <main>
        {[["You", duel.mine], ["Rival", duel.theirs]].map(([name, n]) => (
          <label className="track" key={name}>
            <span>{name}</span>
            <progress value={n} max={TOTAL} />
            <span>{n}/{TOTAL}</span>
          </label>
        ))}
        <h2>{q.opration1} {SIGNS[q.sign]} {q.opration2}</h2>
        <output key={duel.wrong} className={duel.wrong && !answer ? "shake" : ""}>{answer || "?"}</output>
        <p>{q.sign === "DIVISION" ? "Use 2 decimals if needed" : "\u00a0"}</p>
        <div className="pad">
          {KEYS.map((k) => <button key={k} onClick={() => press(k)}>{k}</button>)}
          <button onClick={erase} aria-label="Delete">⌫</button>
          <button className="primary wide" onClick={enter} disabled={duel.pending}>Enter</button>
        </div>
      </main>
    );

  const games = me.gameMembers ?? [];
  return (
    <main>
      <header>
        <b>{me.username}</b>
        <button onClick={onLogout}>Log out</button>
      </header>
      {duel.phase === "over" ? (
        <>
          <h1>{duel.result}<small>You solved {duel.mine}, your rival {duel.theirs}.</small></h1>
          <button className="primary" onClick={duel.play} disabled={!duel.connected}>Play again</button>
        </>
      ) : duel.phase === "searching" ? (
        <>
          <h1>Finding a rival<small>The duel starts when someone joins.</small></h1>
          <button onClick={duel.leave}>Cancel</button>
        </>
      ) : (
        <>
          <h1>{games.filter((g) => g.Status === "won").length} wins<small>from {games.length} games</small></h1>
          {duel.challenge && <p role="status">A player is waiting for a duel.</p>}
          <button className="primary" onClick={duel.play} disabled={!duel.connected}>
            {duel.challenge ? "Accept duel" : "Play"}
          </button>
          {!duel.connected && (
            <button onClick={duel.leave}>Disconnected. Reconnect</button>
          )}
        </>
      )}
      <h3>Online now</h3>
      <ul>{duel.online.map((u) => <li key={u.id}>{u.name}</li>)}</ul>
    </main>
  );
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") ?? "");
  const [me, setMe] = useState<Me | null>(null);

  function save(t: string) {
    if (t) localStorage.setItem("token", t);
    else localStorage.removeItem("token");
    setMe(null);
    setToken(t);
  }

  useEffect(() => {
    if (token) getMe(token).then(setMe).catch(() => save(""));
  }, [token]);

  if (!token) return <Auth onToken={save} />;
  if (!me) return <main><p>Loading your profile…</p></main>;
  return <Game token={token} me={me} onLogout={() => save("")} />;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
