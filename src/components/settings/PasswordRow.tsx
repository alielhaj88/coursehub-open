"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "@/components/shell/Toasts";
import { Collapse } from "@/components/motion/Collapse";
import { supabase } from "@/lib/sync/supabase";
import { setPasswordMessage } from "@/lib/sync/authErrors";
import { readPasswordFlag, writePasswordFlag } from "@/lib/sync/passwordFlag";

const MIN = 8;

/** The Password row of the Sync group (signed in only). Supabase doesn't say whether a password exists, so
    "Set" means this device saw one set or used. Otherwise the copy stays neutral: one may exist from another device. */
export function PasswordRow({ email }: { email: string }) {
  const [isSet, setIsSet] = useState(() => readPasswordFlag(email)); // Settings renders after hydration; keyed by email
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (open) field.current?.focus({ preventScroll: true }); }, [open]); // the form is still growing open

  const close = () => { setOpen(false); setPw(""); setShow(false); setError(null); opener.current?.focus(); };

  async function save(ev: FormEvent) {
    ev.preventDefault();
    if (pw.length < MIN) { setError("That password is too short."); field.current?.focus(); return; }
    const sb = supabase();
    if (!sb) return;
    setBusy(true); setError(null);
    let e: Awaited<ReturnType<typeof sb.auth.updateUser>>["error"] = null;
    try { ({ error: e } = await sb.auth.updateUser({ password: pw })); } catch (x) { e = x as typeof e; }
    setBusy(false);
    if (e) { setError(setPasswordMessage(e)); return; }
    writePasswordFlag(email); setIsSet(true);
    setOpen(false); setPw(""); setShow(false);
    toast({ title: "Password saved", sub: "You can now sign in with your email and password" });
    opener.current?.focus();
  }

  return (
    <>
      <div className="set-line">
        <div className="set-l">
          <b>Password</b>
          <span className="set-help">{isSet ? "Set. Sign in with your email and password, or with a code." : "Use your email and a password instead of waiting for a code."}</span>
        </div>
        <div className="set-c">
          <button ref={opener} type="button" className="btn" aria-expanded={open} aria-controls="set-pw-form" onClick={() => (open ? close() : setOpen(true))}>
            {isSet ? "Change password" : "Set a password"}
          </button>
        </div>
      </div>
      <Collapse open={open}>
        <form id="set-pw-form" className="set-block set-pwform" onSubmit={save} noValidate onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); close(); } }}>
          {/* lets a password manager file the new password under this account */}
          <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
          <label htmlFor="set-newpw">New password</label>
          <div className="set-inline">
            <span className="set-pw">
              <input id="set-newpw" ref={field} className="input" type={show ? "text" : "password"} autoComplete="new-password" minLength={MIN}
                placeholder={`At least ${MIN} characters`} value={pw} onChange={e => { setPw(e.target.value); setError(null); }}
                aria-invalid={error ? true : undefined} aria-describedby="set-newpw-help" />
              <button type="button" className="btn btn-ghost btn-sm set-show" aria-pressed={show} onClick={() => setShow(v => !v)}>{show ? "Hide" : "Show"}</button>
            </span>
            <button type="submit" className="btn btn-primary" disabled={busy || pw.length === 0}>{busy ? "Saving…" : "Save password"}</button>
            <button type="button" className="btn btn-ghost" onClick={close} disabled={busy}>Cancel</button>
          </div>
          <span className="set-help" id="set-newpw-help">Use at least <span className="num">{MIN}</span> characters. It replaces any password you set before.</span>
          {error && <span className="set-err" role="alert">{error}</span>}
        </form>
      </Collapse>
    </>
  );
}
