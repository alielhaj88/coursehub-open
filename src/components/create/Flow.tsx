"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";
import { postAi, type AiError } from "@/lib/ai/client";
import { GOALS, LEVELS, PRACTICE, SIZES, STYLES, GUEST_MAX_LESSONS, type AskedQuestion, type Brief, type Goal, type Level, type Practice, type Size, type Style, type Outline, type Ticket } from "@/lib/create/spec";
import { beginJob } from "@/lib/create/job";
import { StepTrack } from "./StepTrack";
import { Review } from "./Review";
import { Designing } from "./Designing";

/*
 * The question flow behind Library > Create a course. One question to a screen, each quick to answer:
 * topic, why, level, a few questions written for this topic by the AI, length and style, practice, final touches.
 * Then the planner drafts the outline, the learner reviews it (and can ask for changes), and the course is built.
 * Answers are kept on the device as they're given, so a reload or a detour doesn't lose them.
 */

const DRAFT_KEY = "coursehub:create-draft";

type Draft = {
  step: number;
  topic: string; goals: Goal[]; outcome: string; level: Level | null; known: string;
  asked: { key: string; questions: AskedQuestion[] } | null;
  picks: Record<string, number[]>; other: Record<string, string>;
  size: Size | null; style: Style; practice: Practice[];
  include: string; reward: string;
  plan: { outline: Outline; sig: string; tier: "claude" | "gemini" } | null;
};
const EMPTY: Draft = {
  step: 0, topic: "", goals: [], outcome: "", level: null, known: "", asked: null, picks: {}, other: {},
  size: null, style: "balanced", practice: ["checks", "examples", "cards"], include: "", reward: "", plan: null,
};

function load(): Draft {
  try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as Partial<Draft> | null; return d ? { ...EMPTY, ...d } : EMPTY; }
  catch { return EMPTY; }
}
export const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY); } catch { /* blocked */ } };

const STEPS = ["What to learn", "Why", "Your level", "The details", "Length and style", "Practice", "Final touches"] as const;
const TOPIC_IDEAS = ["Heat transfer for HVAC design", "Linear algebra for machine learning", "Python for data analysis", "How jet engines work", "Personal finance from scratch", "Music theory for guitarists"];
const PRACTICE_ICON: Record<Practice, IconName> = { checks: "quiz", examples: "steps", numeric: "practice", written: "note", cards: "cards", exercises: "exercise", code: "code" };

const askKey = (d: Draft) => JSON.stringify([d.topic.trim().toLowerCase(), d.level, [...d.goals].sort(), d.outcome.trim(), d.known.trim()]);

const ERRORS: Record<string, string> = {
  "daily-limit": "You’ve used today’s free planning allowance. It comes back tomorrow.",
  "course-limit": "You can create 2 courses a day for free. This plan stays saved here, so you can build it tomorrow.",
  "daily-limit-all": "The free AI allowance for everyone is used up for today. Try again tomorrow.",
  "rate-limited": "That’s a lot in a short time. Wait a minute, then try again.",
  busy: "The AI is busy right now. Try again in a minute.",
  refused: "The AI couldn’t plan a course on that topic. Try wording it differently.",
  "bad-outline": "This plan is out of date. Make a new one.",
};
const errText = (e: AiError) => (e.code && ERRORS[e.code]) || (e.status === 0 ? "Couldn’t reach CourseHub. Check your connection and try again." : e.status === 503 ? "Course creation isn’t set up on this copy of CourseHub yet." : "Something went wrong while planning. Try again.");

export function Flow({ signedIn }: { signedIn: boolean }) {
  // Flow mounts only on the client, after the job store has loaded, so the saved draft can be read straight away.
  const [d, setD] = useState<Draft>(load);
  const [asking, setAsking] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const head = useRef<HTMLHeadingElement>(null);
  const plan = useRef<AbortController | null>(null);

  useEffect(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* full or blocked */ } }, [d]);
  const put = (patch: Partial<Draft>) => setD(x => ({ ...x, ...patch }));

  const go = (step: number) => {
    setDir(step >= d.step ? 1 : -1); setError(null);
    put({ step });
    requestAnimationFrame(() => head.current?.focus({ preventScroll: true }));
    if (typeof window !== "undefined" && window.scrollY > 120) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* the tailored questions are fetched as soon as the basics are in, so they're usually ready on arrival */
  const fetchAsked = async (draft: Draft) => {
    const key = askKey(draft);
    if (draft.asked?.key === key || !draft.level) return;
    setAsking(true);
    const r = await postAi<{ questions: AskedQuestion[] }>("/api/create/ask", { topic: draft.topic.trim(), goals: draft.goals, outcome: draft.outcome.trim(), level: draft.level, known: draft.known.trim() });
    setAsking(false);
    const questions = r.ok ? r.data.questions : [];
    setD(x => {
      if (askKey(x) !== key) return x;
      const picks = { ...x.picks };
      for (const q of questions) if (!(q.id in picks)) picks[q.id] = q.suggested.slice(0, q.multi ? 6 : 1);
      return { ...x, asked: { key, questions }, picks };
    });
  };

  const brief = (x: Draft): Brief => ({
    topic: x.topic.trim(), outcome: x.outcome.trim(), goals: x.goals, level: x.level ?? "new", known: x.known.trim(),
    tailored: (x.asked?.questions ?? []).map(q => ({ question: q.prompt, answers: [...(x.picks[q.id] ?? []).map(i => q.options[i]?.label).filter((s): s is string => !!s), ...(x.other[q.id]?.trim() ? [x.other[q.id].trim()] : [])] })).slice(0, 4),
    size: x.size ?? "standard", style: x.style, practice: x.practice, include: x.include.trim(), reward: x.reward.trim(),
  });

  const makePlan = async (feedback?: string) => {
    setPlanning(true); setError(null);
    plan.current?.abort();
    const ctrl = new AbortController();
    plan.current = ctrl;
    const body = { brief: brief(d), ...(feedback && d.plan ? { revise: { outline: d.plan.outline, sig: d.plan.sig, feedback } } : {}) };
    const r = await postAi<{ outline: Outline; sig: string; tier: "claude" | "gemini" }>("/api/create/plan", body, ctrl.signal);
    if (ctrl.signal.aborted) return;
    setPlanning(false);
    if (r.ok) { put({ plan: r.data, step: STEPS.length }); window.scrollTo({ top: 0 }); }
    else setError(errText(r.error));
  };
  const stopPlanning = () => { plan.current?.abort(); setPlanning(false); };

  const build = async () => {
    if (!d.plan) return;
    setStarting(true); setError(null);
    const r = await postAi<{ ticket: Ticket; tsig: string }>("/api/create/start", { outline: d.plan.outline, sig: d.plan.sig });
    setStarting(false);
    if (!r.ok) { setError(errText(r.error)); return; }
    beginJob({ brief: brief(d), outline: d.plan.outline, ticket: r.data.ticket, tsig: r.data.tsig, tier: d.plan.tier });
    clearDraft();
  };

  if (planning) return <Designing topic={d.topic} revising={!!d.plan} onStop={stopPlanning} />;
  if (d.step >= STEPS.length && d.plan) {
    return <Review outline={d.plan.outline} tier={d.plan.tier} signedIn={signedIn} error={error} starting={starting}
      onBuild={() => void build()} onRevise={f => void makePlan(f)} onBack={() => go(STEPS.length - 1)}
      onRestart={() => { clearDraft(); setD({ ...EMPTY }); setError(null); }} />;
  }

  const step = Math.min(d.step, STEPS.length - 1);
  const next = () => {
    if (step === 2) void fetchAsked(d);
    if (step < STEPS.length - 1) go(step + 1); else void makePlan();
  };
  const canNext = [d.topic.trim().length >= 2, true, !!d.level, !asking || !!d.asked, !!d.size, true, true][step];
  const skip = step === 1 && !d.goals.length && !d.outcome.trim();
  const enter = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !(e.nativeEvent as unknown as { isComposing?: boolean }).isComposing && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); if (canNext) next(); }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (canNext) next(); }
  };

  return (
    <div className="ct-flow">
      <StepTrack count={STEPS.length} at={step} onGo={go} labels={[...STEPS]} />
      <section key={step} className={`ct-pane ${dir > 0 ? "fwd" : "back"}`} onKeyDown={enter} aria-labelledby="ct-q">
        {step === 0 && <>
          <Q head={head} title="What do you want to learn?" sub="A subject, a skill, or something you need for a project. Be as specific as you like." />
          <div className="ct-topic">
            <textarea className="textarea ct-big" rows={2} maxLength={200} autoFocus value={d.topic} placeholder="For example: heat transfer for HVAC design"
              aria-label="Topic" onChange={e => put({ topic: e.target.value.replace(/\n/g, " ") })}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (canNext) next(); } }} />
          </div>
          <div className="ct-ideas" aria-label="Ideas">
            {TOPIC_IDEAS.map(t => <button key={t} type="button" className="ct-idea" onClick={() => put({ topic: t })}>{t}</button>)}
          </div>
        </>}

        {step === 1 && <>
          <Q head={head} title="What’s it for?" sub="Pick any that fit. It shapes what the course puts first." />
          <div className="ct-grid two ct-goals" role="group" aria-label="Reasons">
            {(Object.keys(GOALS) as Goal[]).map(g => (
              <Choice key={g} multi on={d.goals.includes(g)} onClick={() => put({ goals: d.goals.includes(g) ? d.goals.filter(x => x !== g) : [...d.goals, g] })} label={GOALS[g]} />
            ))}
          </div>
          <Field label="What should you be able to do by the end?" hint="Optional">
            <textarea className="textarea" rows={2} maxLength={500} value={d.outcome} onChange={e => put({ outcome: e.target.value })} placeholder="For example: size the cooling for a small office on my own" />
          </Field>
        </>}

        {step === 2 && <>
          <Q head={head} title="How much do you know already?" sub="The course starts where you are, not before." />
          <div className="ct-grid two" role="radiogroup" aria-label="Level">
            {(Object.keys(LEVELS) as Level[]).map(l => (
              <Choice key={l} on={d.level === l} onClick={() => put({ level: l })} label={LEVELS[l].label} detail={LEVELS[l].detail} bars={(Object.keys(LEVELS) as Level[]).indexOf(l) + 1} />
            ))}
          </div>
          <Field label="Anything you already know well?" hint="Optional">
            <input className="input" maxLength={500} value={d.known} onChange={e => put({ known: e.target.value })} placeholder="For example: first law of thermodynamics, basic Python" />
          </Field>
        </>}

        {step === 3 && <Tailored d={d} asking={asking} head={head} put={put} retry={() => void fetchAsked({ ...d, asked: null })} />}

        {step === 4 && <>
          <Q head={head} title="How big a course?" sub="You can always make another one later." />
          <div className="ct-grid three" role="radiogroup" aria-label="Length">
            {(Object.keys(SIZES) as Size[]).map(s => {
              const [lo, hi] = SIZES[s].lessons, top = signedIn ? hi : Math.min(hi, GUEST_MAX_LESSONS);
              return <SizeCard key={s} size={s} on={d.size === s} onClick={() => put({ size: s })} lo={lo} hi={top} />;
            })}
          </div>
          <div className="ct-sub">
            <h3>How should it teach?</h3>
            <div className="ct-grid three" role="radiogroup" aria-label="Teaching style">
              {(Object.keys(STYLES) as Style[]).map(s => <Choice key={s} compact on={d.style === s} onClick={() => put({ style: s })} label={STYLES[s].label} detail={STYLES[s].detail} />)}
            </div>
          </div>
        </>}

        {step === 5 && <>
          <Q head={head} title="How do you like to practise?" sub="Pick what helps you learn. Every course ends each section with a check." />
          <div className="ct-grid two" role="group" aria-label="Practice">
            {(Object.keys(PRACTICE) as Practice[]).map(p => (
              <Choice key={p} multi icon={PRACTICE_ICON[p]} on={d.practice.includes(p)} label={PRACTICE[p].label} detail={PRACTICE[p].detail}
                onClick={() => put({ practice: d.practice.includes(p) ? d.practice.filter(x => x !== p) : [...d.practice, p] })} />
            ))}
          </div>
        </>}

        {step === 6 && <>
          <Q head={head} title="Final touches" sub="Both optional. Then CourseHub drafts your course plan for you to check." />
          <Field label="Anything to include or skip?">
            <textarea className="textarea" rows={3} maxLength={600} value={d.include} onChange={e => put({ include: e.target.value })} placeholder="For example: use SI units, skip the history, include psychrometric charts" />
          </Field>
          <Field label="Your reward for finishing" hint="Something real you’ll treat yourself to">
            <div className="ct-reward"><Icon name="gift" /><input className="input" maxLength={120} value={d.reward} onChange={e => put({ reward: e.target.value })} placeholder="For example: a new pair of running shoes" /></div>
          </Field>
        </>}

        {error && <p className="ct-err" role="alert"><Icon name="x" className="ic-sm" />{error}</p>}
        <div className="ct-actions">
          {step > 0 ? <button type="button" className="btn btn-ghost" onClick={() => go(step - 1)}><Icon name="left" />Back</button> : <Link className="btn btn-ghost" href="/library"><Icon name="left" />Library</Link>}
          <span className="ct-hint" aria-hidden="true">{step === 0 ? <><kbd>↵</kbd> to continue</> : <><kbd>⌘</kbd><kbd>↵</kbd> to continue</>}</span>
          <button type="button" className={skip ? "btn btn-lg" : "btn btn-lg btn-primary"} disabled={!canNext} onClick={next}>
            {step === STEPS.length - 1 ? <>Plan my course<Icon name="arrowRight" /></> : skip ? "Skip" : <>Continue<Icon name="arrowRight" /></>}
          </button>
        </div>
      </section>
    </div>
  );
}

function Q({ title, sub, head }: { title: string; sub?: string; head: React.RefObject<HTMLHeadingElement | null> }) {
  return <header className="ct-q"><h2 id="ct-q" ref={head} tabIndex={-1}>{title}</h2>{sub && <p>{sub}</p>}</header>;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="ct-field"><span className="ct-label">{label}{hint && <span className="ct-opt">{hint}</span>}</span>{children}</label>;
}

/** A selectable card: a radio (one of a set) or a checkbox (any of a set). */
function Choice({ on, onClick, label, detail, multi, icon, bars, compact }: { on: boolean; onClick: () => void; label: string; detail?: string; multi?: boolean; icon?: IconName; bars?: number; compact?: boolean }) {
  return (
    <button type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} className={`ct-choice${compact ? " compact" : ""}`} onClick={onClick}>
      {icon && <span className="ct-ic"><Icon name={icon} /></span>}
      {bars !== undefined && <span className="ct-bars" aria-hidden="true">{[1, 2, 3, 4].map(b => <i key={b} className={b <= bars ? "on" : ""} />)}</span>}
      <span className="ct-txt"><b>{label}</b>{detail && <span>{detail}</span>}</span>
      <span className={`ct-mark${multi ? " box" : ""}`} aria-hidden="true">{on && <Icon name="check" />}</span>
    </button>
  );
}

/** A length option, with a little course map whose number of sections matches the size (the start triangle is the first). */
function SizeCard({ size, on, onClick, lo, hi }: { size: Size; on: boolean; onClick: () => void; lo: number; hi: number }) {
  const n = SIZES[size].sections[1];
  const pts = useMemo(() => Array.from({ length: n - 1 }, (_, i) => {
    const t = (i + 1) / n;
    return { x: 14 + t * 172, y: 30 + Math.sin(t * Math.PI * (size === "full" ? 2.2 : 1.4)) * (size === "crash" ? 12 : 16) };
  }), [n, size]);
  const path = [{ x: 8, y: 30 }, ...pts, { x: 192, y: 30 }];
  return (
    <button type="button" role="radio" aria-checked={on} className="ct-size" onClick={onClick}>
      <svg viewBox="0 0 200 60" aria-hidden="true" className="ct-size-map">
        <polyline points={path.map(p => `${p.x},${p.y}`).join(" ")} />
        <path className="st" d="M8 24.5 13 33h-10z" />
        {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="4.6" />)}
        <circle className="fin" cx="192" cy="30" r="5.5" /><circle className="fin" cx="192" cy="30" r="3.2" />
      </svg>
      <span className="ct-txt"><b>{SIZES[size].label}</b><span>{hi - lo <= 2 ? <>About <span className="num">{hi}</span></> : <><span className="num">{lo}</span> to <span className="num">{hi}</span></>} lessons</span><span className="ct-blurb">{SIZES[size].blurb}</span></span>
      <span className="ct-mark" aria-hidden="true">{on && <Icon name="check" />}</span>
    </button>
  );
}

function Tailored({ d, asking, head, put, retry }: { d: Draft; asking: boolean; head: React.RefObject<HTMLHeadingElement | null>; put: (p: Partial<Draft>) => void; retry: () => void }) {
  const qs = d.asked?.questions ?? [];
  const toggle = (q: AskedQuestion, i: number) => {
    const cur = d.picks[q.id] ?? [];
    put({ picks: { ...d.picks, [q.id]: q.multi ? (cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i]) : [i] } });
  };
  return <>
    <Q head={head} title="A few questions to shape your course" sub={`Written for ${shortTopic(d.topic)}. We picked suggested answers; change anything.`} />
    {asking && !qs.length ? (
      <div className="ct-asking" aria-busy="true" aria-label="Writing questions for your topic">
        {[0, 1].map(i => <div key={i} className="ct-sk"><div className="sk sk-line" style={{ width: "62%" }} /><div className="ct-sk-opts">{[0, 1, 2, 3].map(j => <div key={j} className="sk sk-chip" />)}</div></div>)}
        <p className="ct-hint-line"><span className="spin" />Thinking about {shortTopic(d.topic)}</p>
      </div>
    ) : !qs.length ? (
      <div className="ct-none">
        <p>No extra questions this time. Your answers so far are enough to plan a good course.</p>
        {d.asked && <button type="button" className="btn btn-sm btn-ghost" onClick={retry}><Icon name="refresh" />Try asking again</button>}
      </div>
    ) : (
      <div className="ct-asked">
        {qs.map(q => (
          <fieldset key={q.id} className="ct-qq">
            <legend><b>{q.prompt}</b>{q.help && <span>{q.help}</span>}<span className="ct-opt">{q.multi ? "Pick any" : "Pick one"}</span></legend>
            <div className="ct-pills" role={q.multi ? "group" : "radiogroup"} aria-label={q.prompt}>
              {q.options.map((o, i) => {
                const on = (d.picks[q.id] ?? []).includes(i);
                return (
                  <button key={i} type="button" role={q.multi ? "checkbox" : "radio"} aria-checked={on} className="ct-pill" onClick={() => toggle(q, i)} title={o.detail || undefined}>
                    {on && <Icon name="check" className="ic-sm" />}{o.label}
                  </button>
                );
              })}
            </div>
            <input className="input ct-other" maxLength={160} value={d.other[q.id] ?? ""} onChange={e => put({ other: { ...d.other, [q.id]: e.target.value } })} placeholder="Something else? Type it here" aria-label={`Other answer: ${q.prompt}`} />
          </fieldset>
        ))}
      </div>
    )}
  </>;
}

/** The topic as it reads inside a sentence: lower first letter unless it's an acronym, and not too long. */
export function shortTopic(t: string): string {
  // "How jet engines work, from the Brayton cycle to turbofans" reads as "how jet engines work"
  const s = t.trim().replace(/[.?!]+$/, "").split(/[,;:(]| - | – /)[0].trim();
  const cut = s.length > 48 ? `${s.slice(0, 46).replace(/\s+\S*$/, "")}…` : s;
  // "How jet engines work" reads as "how jet engines work" mid-sentence; "Python" and "HVAC" keep their capitals
  return /^(How|What|Why|When|Where|The|A|An|Intro|Introduction|Basics|Learning|Understanding|Getting|Building|Using|Advanced|Applied|Beginner|Fundamentals|Everything|My|Personal|Basic|Practical|Modern|Music|Linear|Heat|Data|Machine|Deep|Financial|Public|Creative|Digital|Organic|Calculus|Statistics|Probability|Thermodynamics|Fluid|Structural|Electrical|Mechanical|Control|Game|Web|Mobile|Cooking|Investing|Writing|Drawing|Photography|Classical|World|Human|Climate|Renewable|Project|Product|Graphic|Negotiation|Leadership|Marketing|Accounting|Economics|Physics|Chemistry|Biology|Astronomy|Philosophy|Psychology|Spreadsheet|Signal|Quantum|Computer|Network|Cloud|Small|Startup|Real|Home|Car|Bike|Guitar|Piano|Chess)\b/.test(cut) ? cut[0].toLowerCase() + cut.slice(1) : cut || "your topic";
}
