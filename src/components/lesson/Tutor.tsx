"use client";
import { localPayload } from "@/lib/private/device";
import { STATUS_MARK } from "@/lib/tutor/course";
import { turnsToSend } from "@/lib/tutor/prompt";
import { QUOTE_ASKS, questionRoom, splitQuote, withQuote, type QuoteAction } from "@/lib/tutor/quote";
import "@/styles/screens/tutor.css";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type AnchorHTMLAttributes, type CSSProperties, type RefObject, type FormEvent, type KeyboardEvent, type Ref } from "react";
import { Icon } from "@/components/icons";
import { MathText } from "@/components/MathText";
import { supabase } from "@/lib/sync/supabase";
import { useSyncStatus } from "@/lib/sync/engine";
import Link from "next/link";
import { useCourses } from "@/components/providers";
import { courseConcepts } from "@/lib/practice/items";
import { courseStore, useApp, useHydrated } from "@/lib/store/hooks";
import { AskSelection } from "./AskSelection";

/*
 * The lesson tutor: a round button at the bottom right that opens a chat about the current lesson.
 * Everyone gets it: signed-in people on the allow list are answered by Claude ("premium"), everyone else by
 * the free guest tutor (Gemini, with daily limits). The browser sends the question and, if there is one,
 * the person's session; /api/tutor holds the API keys, loads the lesson text and streams the answer back
 * as plain text.
 *
 * Text selected in the lesson can be taken here too (AskSelection): it goes above the question as a quote.
 */

type Tier = "premium" | "guest";

type Msg = { role: "user" | "assistant"; content: string };
type Render = typeof import("@/lib/import/render");

const SUGGEST = ["Summarize this lesson in a few points", "Explain the hardest idea more simply", "Quiz me on this lesson"];
const ERRORS: Record<number, string> = {
  400: "The tutor couldn’t read that question. Try asking again, or start a new chat.",
  401: "Your session has ended. Sign in again from Settings to keep asking.",
  403: "The tutor isn’t turned on for this account.",
  404: "The tutor couldn’t find this lesson’s text.",
  429: "That’s a lot of questions in a short time. Wait a few minutes, then try again.",
  503: "The tutor isn’t set up yet.",
};
const LIMITS: Record<string, string> = {
  "daily-limit": "You’ve used your free questions for today. They come back tomorrow.",
  "daily-limit-all": "The free tutor has reached its limit for today. Try again tomorrow.",
  busy: "The tutor is busy right now. Try again in a minute.",
};
const errorText = (status: number, code?: string) => (status === 429 && code && LIMITS[code]) || ERRORS[status]
  // the server answered with an error of its own: the connection is fine
  || (status >= 500 ? "The tutor ran into a problem on its side. Try again in a moment." : null)
  || (typeof navigator !== "undefined" && !navigator.onLine
    ? "You’re offline. Connect to ask the tutor."
    : "Couldn’t reach the tutor. Check your connection and try again.");

async function accessToken(): Promise<string | null> {
  const db = supabase();
  if (!db) return null;
  const { data } = await db.auth.getSession();
  return data.session?.access_token ?? null;
}

/*
 * Whether the tutor answers this person, and which one. The server is asked once per account (or once for
 * guests) per page load, and a yes is remembered on this device so the button shows at once next time,
 * while the server is asked again.
 */
const REMEMBER = "coursehub:tutor";
function remembered(who: string): Tier | null {
  try {
    const v = JSON.parse(localStorage.getItem(REMEMBER) ?? "null");
    return v?.email === who ? (v.tier === "guest" ? "guest" : "premium") : null;
  } catch { return null; }
}
function remember(who: string, tier: Tier | false) {
  try { if (tier) localStorage.setItem(REMEMBER, JSON.stringify({ email: who, tier })); else localStorage.removeItem(REMEMBER); } catch { /* storage full or blocked */ }
}

/** The tier once the server answers, false when there is no tutor for this person, null when it couldn't be reached (asked again next time). */
const probes = new Map<string, Promise<Tier | false | null>>();
function probe(who: string): Promise<Tier | false | null> {
  let p = probes.get(who);
  if (!p) {
    p = (async () => {
      const token = await accessToken();
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ probe: true }),
      });
      if (res.status === 204) return res.headers.get("X-Tutor-Tier") === "guest" ? "guest" : "premium";
      if (res.status === 401 || res.status === 403 || res.status === 503) return false;
      probes.delete(who);
      return null;
    })().catch(() => { probes.delete(who); return null; });
    probes.set(who, p);
  }
  return p;
}

function useAvailable(): Tier | null {
  const email = useSyncStatus(s => s.email);
  const who = email ?? "guest";
  const [answer, setAnswer] = useState<{ who: string; tier: Tier | false } | null>(null);
  useEffect(() => {
    let on = true;
    void probe(who).then(tier => {
      if (tier === null) return;
      remember(who, tier);
      if (on) setAnswer({ who, tier });
    });
    return () => { on = false; };
  }, [who]);
  return (answer?.who === who ? answer.tier : remembered(who)) || null;
}

let renderer: Promise<Render> | null = null;
const loadRenderer = () => (renderer ??= import("@/lib/import/render").catch(e => { renderer = null; throw e; }));

function Ext(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} target="_blank" rel="noopener noreferrer" />;
}

function Reply({ text, md }: { text: string; md: Render | null }) {
  const node = useMemo(() => {
    if (!md) return null;
    try { return md.renderMarkdown(text, { a: Ext } as never); } catch { return null; }
  }, [text, md]);
  return node ? <div className="tutor-md">{node}</div> : <div className="tutor-md tutor-plain">{text}</div>;
}

/** A question as asked, with the lesson text it is about above it. */
function Question({ text }: { text: string }) {
  const { quote, question } = useMemo(() => splitQuote(text), [text]);
  return (
    <div className="tutor-msg user">
      <div className="tutor-q">{quote && <blockquote className="tutor-quote"><MathText text={quote} /></blockquote>}<p>{question}</p></div>
    </div>
  );
}

/** Keeps the sheet above the iPhone keyboard: the visual viewport's height and the keyboard's. */
function useKeyboardInset(on: boolean) {
  const [inset, setInset] = useState<{ h: number; kb: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!on || !vv) return;
    const update = () => setInset({ h: vv.height, kb: Math.max(0, window.innerHeight - vv.height - vv.offsetTop) });
    update();
    vv.addEventListener("resize", update); vv.addEventListener("scroll", update);
    return () => { vv.removeEventListener("resize", update); vv.removeEventListener("scroll", update); setInset(null); };
  }, [on]);
  return inset;
}

type Props = {
  courseId: string; lessonId: string; lessonTitle: string; open: boolean; onOpen: () => void; onClose: () => void;
  /** a saved chat to show (from search); otherwise the lesson's latest */
  chatKey?: string;
};

/** The saved chat to open with: the one asked for if it belongs to this lesson, else the lesson's most recent. */
function startingChat(courseId: string, lessonId: string, want?: string): { key?: string; messages: Msg[] } {
  const chats = Object.entries(courseStore.getState().records.chat)
    .filter(([, c]) => c.courseId === courseId && c.lessonId === lessonId && !c.deleted && c.messages.length);
  const hit = (want && chats.find(([k]) => k === want)) || chats.sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt))[0];
  return hit ? { key: hit[0], messages: hit[1].messages } : { messages: [] };
}

/** Lets the selection toolbar hand its text to the chat. */
type ChatHandle = { take: (quote: string, action: QuoteAction) => void };

/** The round button, and the chat it opens. Each lesson keeps its chats; the newest one opens again next time. */
export function Tutor(props: Props) {
  const tier = useAvailable();
  // the remembered answer lives on this device, so the first render has to match the server's: no tutor yet
  const hydrated = useHydrated();
  const fab = useRef<HTMLButtonElement>(null);
  const chat = useRef<ChatHandle>(null);
  if (!tier || !hydrated) return null;
  const { open, onOpen, onClose } = props;
  return (
    <>
      <button ref={fab} type="button" className="tutor-fab" onClick={open ? onClose : onOpen} aria-expanded={open} aria-controls="tutor"
        aria-label={open ? "Close the lesson tutor" : "Ask about this lesson"} title={open ? "Close" : "Ask about this lesson"}>
        <Icon name={open ? "x" : "bot"} />
      </button>
      <Chat key={`${props.lessonId}:${props.chatKey ?? ""}`} {...props} fab={fab} tier={tier} ref={chat} />
      <AskSelection onPick={(quote, action) => { onOpen(); chat.current?.take(quote, action); }} />
    </>
  );
}

function Chat({ courseId, lessonId, lessonTitle, open, onClose, fab, tier, chatKey, ref }: Props & { fab: RefObject<HTMLButtonElement | null>; tier: Tier; ref: Ref<ChatHandle> }) {
  const [start] = useState(() => startingChat(courseId, lessonId, chatKey));
  const [msgs, setMsgs] = useState<Msg[]>(start.messages);
  const saveChat = useApp(s => s.saveChat);
  /** this chat's saved key (none until its first answer), and what was saved last, so nothing is written twice */
  const saved = useRef({ key: start.key, json: JSON.stringify(start.messages) });
  const [input, setInput] = useState("");
  /** lesson text the next question is about */
  const [quote, setQuote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** What the tutor is reading from elsewhere in the course, while it reads. */
  const [reading, setReading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [md, setMd] = useState<Render | null>(null);
  const abort = useRef<AbortController | null>(null);
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const pinned = useRef(true);
  const inset = useKeyboardInset(open);

  useEffect(() => () => abort.current?.abort(), []);

  // Keep the chat once an answer is finished (not on every streamed piece), so it can be read again and searched.
  useEffect(() => {
    if (busy) return;
    const done = msgs.filter(m => m.content.trim());
    if (!done.some(m => m.role === "assistant")) return;
    const json = JSON.stringify(done);
    if (json === saved.current.json) return;
    saved.current = { key: saveChat({ key: saved.current.key, courseId, lessonId, messages: done }), json };
  }, [msgs, busy, saveChat, courseId, lessonId]);

  // A click or touch anywhere outside the chat (and its button, which toggles it) closes it.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Node && (panel.current?.contains(t) || fab.current?.contains(t))) return;
      onClose();
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open, onClose, fab]);
  useEffect(() => { if (open && !md) loadRenderer().then(setMd, () => {}); }, [open, md]);

  // Focus the question box on open (desktop only: on a phone it would throw the keyboard up at once).
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current && window.matchMedia("(min-width: 761px)").matches) field.current?.focus({ preventScroll: true });
    if (!open && wasOpen.current && body.current?.closest(".tutor")?.contains(document.activeElement)) fab.current?.focus();
    wasOpen.current = open;
  }, [open, fab]);

  // Follow the answer as it streams, unless the reader has scrolled up.
  useEffect(() => {
    const el = body.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [msgs, busy, error]);
  const onScroll = () => {
    const el = body.current;
    if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };

  // The question box grows with its text, up to a few lines.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input]);

  async function ask(history: Msg[], question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const sent: Msg[] = [...history.filter(m => m.content.trim()), { role: "user", content: q }];
    setMsgs([...sent, { role: "assistant", content: "" }]);
    setInput(""); setError(null); setBusy(true); setReading(null); pinned.current = true;
    const ctrl = new AbortController();
    abort.current = ctrl;
    const append = (chunk: string) => setMsgs(ms => {
      const last = ms.at(-1)!;
      return [...ms.slice(0, -1), { ...last, content: last.content + chunk }];
    });
    let got = false;
    try {
      const token = await accessToken();
      if (!token && tier === "premium") { setError(errorText(401)); return; }
      const res = await fetch("/api/tutor", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ courseId, lessonId, messages: turnsToSend(sent), local: localPayload(courseId, "all") }),
      });
      if (!res.ok || !res.body) {
        const code = res.status === 429 ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
        setError(errorText(res.status, code));
        return;
      }
      const reader = res.body.getReader(), dec = new TextDecoder();
      // status lines ("Reading section 1…") arrive between marks; everything else is the answer
      let pending = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        pending += dec.decode(value, { stream: true });
        let text = "";
        for (;;) {
          const a = pending.indexOf(STATUS_MARK);
          if (a < 0) { text += pending; pending = ""; break; }
          text += pending.slice(0, a);
          const b = pending.indexOf(STATUS_MARK, a + 1);
          if (b < 0) { pending = pending.slice(a); break; }
          try {
            const s = JSON.parse(pending.slice(a + 1, b)) as { reading?: unknown };
            if (typeof s.reading === "string") setReading(s.reading);
          } catch { /* not a status line */ }
          pending = pending.slice(b + 1);
        }
        if (text) { got = true; setReading(null); append(text); }
      }
    } catch {
      if (ctrl.signal.aborted) return;
      if (got) append("\n\n*The answer stopped early. Try asking again.*");
      else setError(errorText(0));
    } finally {
      if (abort.current === ctrl) abort.current = null;
      setBusy(false); setReading(null);
      // a failed question keeps its text but drops the empty answer
      setMsgs(ms => (ms.at(-1)?.role === "assistant" && !ms.at(-1)!.content ? ms.slice(0, -1) : ms));
    }
  }

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (busy || !input.trim()) return;
    void ask(msgs, withQuote(quote, input));
    setQuote(null);
  };
  useImperativeHandle(ref, () => ({
    take(text, action) {
      // one click asks at once; while an answer is still coming in, the question waits in the box instead
      if (action !== "ask" && !busy) { void ask(msgs, withQuote(text, QUOTE_ASKS[action])); return; }
      setQuote(text);
      const room = questionRoom(text);
      setInput(v => (action === "ask" ? v.slice(0, room) : QUOTE_ASKS[action]));
      if (open) field.current?.focus({ preventScroll: true });
    },
  }));
  const stop = () => abort.current?.abort();
  const retry = () => {
    const i = msgs.findLastIndex(m => m.role === "user");
    if (i >= 0) void ask(msgs.slice(0, i), msgs[i].content);
  };
  // a new chat; the old one stays saved
  const restart = () => { stop(); saved.current = { key: undefined, json: "[]" }; setMsgs([]); setError(null); setQuote(null); field.current?.focus({ preventScroll: true }); };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
  };

  const waiting = busy && !msgs.at(-1)?.content;
  const courses = useCourses();
  const teachHref = useMemo(() => {
    const meta = courses.find(c => c.id === courseId);
    if (!meta) return null;
    const own = meta.sections.flatMap(s => s.lessons).find(l => l.id === lessonId)?.concepts?.[0];
    const id = own ?? [...courseConcepts(meta).values()].find(c => c.lessonIds.includes(lessonId))?.id;
    return id ? `/practice?course=${courseId}&teach=${id}` : null;
  }, [courses, courseId, lessonId]);
  const style = inset ? ({ "--tutor-vh": `${inset.h}px`, "--tutor-kb": `${inset.kb}px` } as CSSProperties) : undefined;

  return (
      <section ref={panel} id="tutor" className="tutor" data-open={open || undefined} inert={!open} aria-label="Lesson tutor" style={style}>
        <header className="tutor-head">
          <div className="tutor-title">
            <h2>Ask about this lesson</h2>
            <p>{lessonTitle}</p>
          </div>
          {msgs.length > 0 && <button type="button" className="btn btn-ghost btn-icon" onClick={restart} aria-label="Start a new chat" title="Start a new chat"><Icon name="refresh" /></button>}
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close the lesson tutor"><Icon name="x" /></button>
        </header>
        <div className="tutor-body" ref={body} onScroll={onScroll} aria-live="polite" aria-busy={busy}>
          {msgs.length === 0 && !error ? (
            <div className="tutor-empty">
              <p>Ask anything about this lesson, or about any part of the course. Answers are based on the course’s own text.</p>
              <div className="tutor-sugg">
                {SUGGEST.map(s => <button key={s} type="button" className="tutor-chip" onClick={() => void ask([], s)}>{s}</button>)}
                {teachHref && <Link className="tutor-chip tutor-teach" href={teachHref} onClick={onClose}><Icon name="practice" />Teach me: questions that adapt as I answer</Link>}
              </div>
            </div>
          ) : msgs.map((m, i) => m.role === "user"
            ? <Question key={i} text={m.content} />
            : m.content ? <div key={i} className="tutor-msg bot"><Reply text={m.content} md={md} /></div> : null)}
          {busy && (waiting || reading) && (
            <div className="tutor-wait" role="status" aria-label={reading ? undefined : "Thinking"}>
              <i /><i /><i />{reading && <span>{reading}…</span>}
            </div>
          )}
          {error && (
            <div className="tutor-err" role="alert">
              <p>{error}</p>
              {msgs.at(-1)?.role === "user" && <button type="button" className="btn btn-sm" onClick={retry}>Try again</button>}
            </div>
          )}
        </div>
        {quote && (
          <div className="tutor-quoting">
            <blockquote className="tutor-quote" aria-label="Selected lesson text"><MathText text={quote} /></blockquote>
            <button type="button" className="btn btn-ghost btn-icon" onClick={() => { setQuote(null); field.current?.focus({ preventScroll: true }); }} aria-label="Remove the selected text" title="Remove"><Icon name="x" /></button>
          </div>
        )}
        <form className="tutor-compose" onSubmit={submit}>
          <textarea ref={field} className="textarea" rows={1} value={input} maxLength={questionRoom(quote)} placeholder={quote ? "Ask about this text…" : "Ask a question…"}
            onChange={e => setInput(e.target.value)} onKeyDown={onKey} aria-label="Your question" enterKeyHint="send" />
          {busy
            ? <button type="button" className="btn btn-icon tutor-send" onClick={stop} aria-label="Stop the answer" title="Stop"><Icon name="stop" /></button>
            : <button type="submit" className="btn btn-primary btn-icon tutor-send" disabled={!input.trim()} aria-label="Send" title="Send"><Icon name="send" /></button>}
        </form>
        <p className="tutor-foot">{tier === "guest"
          ? "Powered by Google Gemini. Google may use your questions to improve its products. AI can make mistakes. Double-check important details."
          : "Answers can be wrong. Check them against the lesson."}</p>
      </section>
  );
}
