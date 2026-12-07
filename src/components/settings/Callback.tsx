"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoMark } from "@/components/logo";
import { supabase } from "@/lib/sync/supabase";
import "@/styles/screens/settings.css";

/** Magic-link landing: swaps the ?code= for a session, then returns to Settings. */
export function Callback() {
  const router = useRouter();
  const [failure, setError] = useState<string | null>(null);
  // Inlined at build time, so the server and the client agree.
  const configured = !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const error = configured ? failure : "Sync isn't set up in this build.";
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const sb = supabase();
    if (!sb) return; // shown above
    const q = new URLSearchParams(location.search);
    const code = q.get("code");
    const fail = q.get("error_description") ?? q.get("error");
    void (async () => {
      if (fail) { setError(fail); return; }
      // The client may already have exchanged the code on load; a session then means success.
      const have = await sb.auth.getSession();
      if (have.data.session) { router.replace("/settings"); return; }
      if (!code) { setError("This sign-in link is missing its code."); return; }
      const { error: e } = await sb.auth.exchangeCodeForSession(code);
      if (e) {
        const again = await sb.auth.getSession();
        if (again.data.session) { router.replace("/settings"); return; }
        setError(e.message.includes("code verifier") ? "Open the link in the same browser where you asked for it, or sign in with your password." : e.message);
        return;
      }
      router.replace("/settings");
    })();
  }, [router]);

  return (
    <main className="cb">
      <LogoMark size={28} />
      {error ? (
        <>
          <h1>Couldn&apos;t sign you in</h1>
          <p role="alert">{error}</p>
          <Link className="btn btn-primary" href="/settings">Back to Settings</Link>
        </>
      ) : (
        <>
          <h1>Signing you in…</h1>
          <p>One moment.</p>
        </>
      )}
    </main>
  );
}
