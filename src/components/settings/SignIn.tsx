"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/lib/sync/supabase";
import { passwordSignInMessage, sendLinkMessage } from "@/lib/sync/authErrors";
import { writePasswordFlag } from "@/lib/sync/passwordFlag";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COOLDOWN = 30;

/** Email, then a magic link (/auth/callback), the default. The owner can use a password instead, which is the way
    into an installed app. There is no password sign-up: accounts only come from the link flow. */
export function SignIn() {
  const [mode, setMode] = useState<"link" | "password">("link");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null); // the address the link went to
  const [busy, setBusy] = useState<"send" | "password" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send(to: string) {
    const sb = supabase();
    if (!sb) return;
    setBusy("send"); setError(null);
    let e: Awaited<ReturnType<typeof sb.auth.signInWithOtp>>["error"] = null;
    try {
      ({ error: e } = await sb.auth.signInWithOtp({ email: to, options: { emailRedirectTo: `${location.origin}/auth/callback`, shouldCreateUser: true } }));
    } catch (x) { e = x as typeof e; }
    setBusy(null);
    if (e) { setError(sendLinkMessage(e)); return; }
    setSent(to); setWait(COOLDOWN);
  }

  const onEmail = (ev: FormEvent) => {
    ev.preventDefault();
    const v = email.trim();
    if (!EMAIL.test(v)) { setError("Enter a valid email address."); emailRef.current?.focus(); return; }
    void send(v);
  };

  async function signInWithPassword() {
    const sb = supabase();
    if (!sb) return;
    setBusy("password"); setError(null);
    const to = email.trim();
    let e: Awaited<ReturnType<typeof sb.auth.signInWithPassword>>["error"] = null;
    try { ({ error: e } = await sb.auth.signInWithPassword({ email: to, password })); } catch (x) { e = x as typeof e; }
    setBusy(null);
    if (e) { setError(passwordSignInMessage(e)); setPassword(""); return; }
    writePasswordFlag(to);
    // on success onAuthStateChange flips the panel to signed in
  }
  const onPassword = (ev: FormEvent) => {
    ev.preventDefault();
    if (!EMAIL.test(email.trim())) { setError("Enter a valid email address."); emailRef.current?.focus(); return; }
    if (!password) { setError("Enter your password."); return; }
    void signInWithPassword();
  };
  const switchMode = (m: "link" | "password") => { setMode(m); setError(null); setPassword(""); setShow(false); setSent(null); };

  if (mode === "password") {
    return (
      <form className="set-line set-signin" onSubmit={onPassword} noValidate>
        <div className="set-l">
          <label htmlFor="set-pw-email">Sign in with a password</label>
          <span className="set-help" id="set-pw-help">For the account you already signed in to with an email link.</span>
          {error && <span className="set-err" role="alert">{error}</span>}
          <span className="set-again">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => switchMode("link")}>Forgot password? Email me a link</button>
          </span>
        </div>
        <div className="set-c set-col">
          <input id="set-pw-email" ref={emailRef} className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false}
            placeholder="you@example.com" value={email} onChange={e => { setEmail(e.target.value); setError(null); }}
            aria-invalid={error ? true : undefined} aria-describedby="set-pw-help" />
          <span className="set-pw">
            <input id="set-pw" className="input" type={show ? "text" : "password"} autoComplete="current-password" placeholder="Password" aria-label="Password"
              value={password} onChange={e => { setPassword(e.target.value); setError(null); }} aria-invalid={error ? true : undefined} />
            <button type="button" className="btn btn-ghost btn-sm set-show" aria-pressed={show} onClick={() => setShow(v => !v)}>{show ? "Hide" : "Show"}</button>
          </span>
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>{busy === "password" ? "Signing in…" : "Sign in"}</button>
        </div>
      </form>
    );
  }

  if (!sent) {
    return (
      <form className="set-line set-signin" onSubmit={onEmail} noValidate>
        <div className="set-l">
          <label htmlFor="set-email">Sync across devices</label>
          <span className="set-help" id="set-signin-help">Signing in is optional. Without it, your progress stays on this device. The app&apos;s owner signs in with an emailed link, opened in this browser. In the installed app, use a password.</span>
          {error && <span className="set-err" role="alert">{error}</span>}
          <span className="set-again">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => switchMode("password")}>Use a password instead</button>
          </span>
        </div>
        <div className="set-c set-inline">
          <input id="set-email" ref={emailRef} className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false}
            placeholder="you@example.com" value={email} onChange={e => { setEmail(e.target.value); setError(null); }}
            aria-invalid={error ? true : undefined} aria-describedby="set-signin-help" />
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>{busy === "send" ? "Sending…" : "Email me a link"}</button>
        </div>
      </form>
    );
  }

  return (
    <div className="set-line set-signin">
      <div className="set-l">
        <b role="status">Check your email</b>
        <span className="set-help">Sent to <b className="set-to">{sent}</b>. Open the link in this browser.</span>
        {error && <span className="set-err" role="alert">{error}</span>}
        <span className="set-again">
          <button type="button" className="btn btn-ghost btn-sm" disabled={wait > 0 || busy !== null} onClick={() => void send(sent)}>
            {wait > 0 ? <>Send again in <span className="num">{wait}</span></> : "Send again"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSent(null); setError(null); }}>Use another email</button>
        </span>
      </div>
    </div>
  );
}
