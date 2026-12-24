import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { getMe, login, register, type Me } from "./api";
import { useDuel } from "./useDuel";
import "./styles.css";

const SIGNS: Record<string, string> = { ADDITION: "+", SUBTRACTION: "−", MULTIPLICATION: "×", DIVISION: "÷" };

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

function Avatar({ name, live }: { name: string; live?: boolean }) {
  return <span className={live ? "avatar live" : "avatar"}>{name.slice(0, 2).toUpperCase()}</span>;
}

function Duel({ duel, myName }: { duel: ReturnType<typeof useDuel>; myName: string }) {
  const [answer, setAnswer] = useState("");
  const [seconds, setSeconds] = useState(60);
  const q = duel.question!;

  useEffect(() => setAnswer(""), [q.id, duel.wrong]);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => Math.max(s - 1, 0)), 1000);
    return () => clearInterval(id);
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    duel.submit(answer);
  }

  return (
    <main className="duel">
      <header>
        <div className="player"><Avatar name={myName} /><span>{myName}<b>{duel.mine}</b></span></div>
        <time>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</time>
        <div className="player right"><Avatar name="Rival" /><span>Rival<b>{duel.theirs}</b></span></div>
      </header>
      <div className="problem">
        <span>{q.opration1}</span>
        <span><small>{SIGNS[q.sign]}</small> {q.opration2}</span>
      </div>
      <form onSubmit={submit}>
        <label htmlFor="answer">{duel.wrong && !answer ? "Not quite, try again" : "Type your answer"}</label>
        <input id="answer" autoFocus autoComplete="off" inputMode="decimal" value={answer}
          onChange={(e) => setAnswer(e.target.value.replace(/[^0-9.-]/g, ""))} />
        <div className="actions">
          <button type="button" onClick={() => setAnswer((a) => (a.startsWith("-") ? a.slice(1) : "-" + a))}>±</button>
          <button className="primary" disabled={duel.pending}>Enter</button>
        </div>
      </form>
    </main>
  );
}

function Game({ token, me, onLogout }: { token: string; me: Me; onLogout: () => void }) {
  const duel = useDuel(token, me.id);
  if (duel.phase === "playing" && duel.question) return <Duel duel={duel} myName={me.username} />;

  const wins = (me.gameMembers ?? []).filter((g) => g.Status === "won").length;
  const rivals = duel.online.filter((u) => u.id !== me.id);

  return (
    <main>
      <header>
        <div className="people">
          <figure><Avatar name={me.username} /><figcaption>You</figcaption></figure>
          {rivals.map((u) => (
            <figure key={u.id}><Avatar name={u.name} live /><figcaption>{u.name}</figcaption></figure>
          ))}
        </div>
        <button onClick={onLogout}>Log out</button>
      </header>

      <section className="card">
        <h2>Win goal</h2>
        <p>Reach 7 duel wins</p>
        <div className="goal">
          <progress value={Math.min(wins, 7)} max={7} />
          <b>{Math.min(wins, 7)}/7</b>
        </div>
      </section>

      {duel.phase === "over" && (
        <section className="card" role="status">
          <h2>{duel.result}</h2>
          <p>You solved {duel.mine}, your rival {duel.theirs}.</p>
        </section>
      )}

      {duel.phase === "searching" ? (
        <section className="card" role="status">
          <h2>Finding a rival…</h2>
          <p>The duel starts when someone joins.</p>
          <button onClick={duel.leave}>Cancel</button>
        </section>
      ) : (
        
        <button className="card mode" onClick={duel.play} disabled={!duel.connected}>
          <span className="tag">Math</span>
          <strong>1v1 Math<br />Duel</strong>
          <span className="sub">{duel.challenge ? "A player is waiting. Join now" : "Race a live opponent"}</span>
        </button>

        
      )}
      {!duel.connected && <button onClick={duel.leave}>Disconnected. Reconnect</button>}
      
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