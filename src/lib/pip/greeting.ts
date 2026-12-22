import type { CourseView } from "@/lib/domain/derive";
import { dayKey, plural } from "@/lib/domain/format";
import { streaks } from "@/lib/domain/streak";

/**
 * Pip's greeting: one short, always-kind message about where the learner is, picked from their progress.
 * Pure, so every situation is tested (greeting.test.ts). The pop-up (components/pip) only renders it.
 *
 * Copy rules (DESIGN.md and PRODUCT.md): no durations, no emoji, no talk of what was missed. A broken
 * streak is never named as broken: Pip talks about the best run and the next lesson instead.
 */

/** Pip's face and pose for the message. */
export type Mood = "wave" | "cheer" | "happy" | "warm" | "proud";

export type Situation =
  | "no-courses" | "first-run" | "all-done" | "done-today" | "on-streak" | "back-soon" | "back-later";

export type Greeting = {
  situation: Situation;
  mood: Mood;
  title: string;
  body: string;
  action: { label: string; href: string };
};

export type GreetCourse = { view: CourseView; lastAt?: string; reward?: string; certified?: boolean };

export type GreetInput = {
  /** the profile name ("Alex Rivera"); empty when none is set */
  name: string;
  now: Date;
  /** the courses on show (archived ones left out) */
  courses: GreetCourse[];
  /** every completion's date, archived courses included (the streak counts days, not courses) */
  activity: Date[];
  /** review items due today for a course */
  reviewsDue?: (courseId: string) => number;
  /** using the app without an account: the first hello says a course can be made on anything */
  visitor?: boolean;
};

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/** "Heat Transfer Crash Course: From Conduction to Heat Exchangers" reads as "Heat Transfer Crash Course". */
export const shortTitle = (title: string) => title.split(":")[0].trim();

const quote = (s: string) => `“${s}”`;

/** Whole local days between two dates (calendar days, so 23:50 and 00:10 are one day apart). */
export function daysBetween(a: Date, b: Date) {
  const noon = (d: Date) => new Date(`${dayKey(d)}T12:00:00`).getTime();
  return Math.round((noon(b) - noon(a)) / 86_400_000);
}

/** A stable pick for the day: the same words all day, different words on different days. */
export function pickFor<T>(options: readonly T[], seed: string): T {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return options[(h >>> 0) % options.length];
}

/** The course to talk about: the most recently studied unfinished one, else the first unfinished, else null. */
function focusCourse(courses: GreetCourse[]): GreetCourse | null {
  const open = courses.filter(c => !c.view.complete);
  let best: GreetCourse | null = null;
  for (const c of open) if (c.lastAt && (!best?.lastAt || c.lastAt > best.lastAt)) best = c;
  return best ?? open[0] ?? null;
}

/**
 * One extra line about something close at hand: the finish, halfway or the end of a section, else review
 * items waiting. Only when it is near (three lessons or fewer), so it reads as a nudge and never as a list.
 */
export function nearLine(c: GreetCourse, reviews: number): string | null {
  const v = c.view;
  if (v.toFinish > 0 && v.toFinish <= 3) {
    const reward = c.reward?.trim();
    return v.toFinish === 1
      ? `It’s the last lesson before the finish${reward ? ` and your reward: ${reward}` : ""}.`
      : `Just ${v.toFinish} lessons to the finish${reward ? ` and your reward: ${reward}` : ""}.`;
  }
  const toHalf = Math.max(0, Math.ceil(v.total / 2) - v.done);
  if (toHalf > 0 && toHalf <= 2) return toHalf === 1 ? "One more lesson and you’re halfway." : "Two more lessons and you’re halfway.";
  const sec = v.currentSection;
  if (sec && v.toNextControl > 0 && v.toNextControl <= 2 && sec.index < v.sections.length - 1) {
    return v.toNextControl === 1
      ? `One more lesson finishes section ${sec.index + 1}.`
      : `Two more lessons finish section ${sec.index + 1}.`;
  }
  if (reviews > 0) return `${reviews} review ${plural(reviews, "item is", "items are")} waiting too.`;
  return null;
}

const lessonHref = (v: CourseView) => (v.next ? `/courses/${v.meta.id}/${v.next.id}` : `/courses/${v.meta.id}`);
const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" ");

export function greet(input: GreetInput): Greeting {
  const { now, courses, activity } = input;
  const first = firstName(input.name);
  const hey = (word: string) => (first ? `${word}, ${first}` : word);
  const seed = dayKey(now);

  if (!courses.length) {
    return {
      situation: "no-courses", mood: "wave",
      title: first ? `Hi ${first}, I’m Pip.` : "Hi, I’m Pip.",
      body: "Your courses will show up here. Import one to get started, and I’ll keep you company along the way.",
      action: { label: "Import a course", href: "/import" },
    };
  }

  const focus = focusCourse(courses);
  if (!focus) {
    const lessons = courses.reduce((n, c) => n + c.view.total, 0);
    return {
      situation: "all-done", mood: "proud",
      title: `${hey(pickFor(["Look at that", "Hello again", "Welcome back"], seed))}.`,
      body: join(
        courses.length === 1
          ? `You finished ${quote(shortTitle(courses[0].view.meta.title))}, all ${lessons} lessons.`
          : `You finished every course here, ${lessons} lessons in all.`,
        "Your certificates are waiting on the trophy shelf.",
      ),
      action: { label: "See trophies", href: "/trophies" },
    };
  }

  const v = focus.view;
  const next = v.next!;
  const course = shortTitle(v.meta.title);
  const at = `lesson ${next.n}, ${quote(next.title)}`;
  const reviews = input.reviewsDue?.(v.meta.id) ?? 0;
  const near = nearLine(focus, reviews);

  const studiedEver = activity.length > 0;
  if (!studiedEver && input.visitor) {
    return {
      situation: "first-run", mood: "wave",
      title: first ? `Hi ${first}, I’m Pip.` : "Hi, I’m Pip.",
      body: `Tell me what you want to learn and you’ll get a course written for you. Or look around ${course} first.`,
      action: { label: "Create a course", href: "/create" },
    };
  }
  if (!studiedEver) {
    return {
      situation: "first-run", mood: "wave",
      title: first ? `Hi ${first}, I’m Pip.` : "Hi, I’m Pip.",
      body: pickFor([
        `${course} starts with ${quote(next.title)}. One lesson is all it takes to get going.`,
        `Your first lesson in ${course} is ready: ${quote(next.title)}. I’ll cheer you on from here.`,
      ], seed),
      action: { label: "Start course", href: lessonHref(v) },
    };
  }

  const s = streaks(activity, now);
  const last = activity.reduce((a, d) => (d > a ? d : a), activity[0]);
  const gap = daysBetween(last, now);
  const label = `Resume lesson ${next.n}`;

  if (s.studiedToday) {
    return {
      situation: "done-today", mood: "happy",
      title: `${hey(pickFor(["Nice work today", "Great going today", "You’re on a roll"], seed))}!`,
      body: join(
        s.current >= 2 ? `That’s ${s.current} days in a row.` : "Today’s lesson is done.",
        pickFor([`If you’ve got more in you, ${at} is next.`, `Up next whenever you like: ${at}.`], seed),
        near,
      ),
      action: { label: "Keep going", href: lessonHref(v) },
    };
  }

  if (gap === 1) {
    const n = s.current;
    return {
      situation: "on-streak", mood: n >= 3 ? "cheer" : "wave",
      title: `${hey("Welcome back")}!`,
      body: join(
        pickFor([`Let’s pick up where you left off, on ${at}.`, `Ready for ${at}? It’s right where you left it.`], seed),
        n >= 2
          ? pickFor([`You’ve been really consistent: ${n} days in a row. Keep going!`, `${n} days in a row so far. One lesson today makes it ${n + 1}.`], seed)
          : "One lesson today makes it two days in a row.",
        n >= 2 ? null : near,
      ),
      action: { label, href: lessonHref(v) },
    };
  }

  const progress = v.done > 0
    ? `You’re ${v.done} of ${v.total} lessons into ${course}.`
    : `${course} is ready for you.`;

  if (gap <= 6) {
    return {
      situation: "back-soon", mood: "warm",
      title: `${hey(pickFor(["Good to see you", "Welcome back", "Hey there"], seed))}!`,
      body: join(
        progress,
        `Let’s pick up at ${at}.`,
        s.best >= 3 ? `Your best run is ${s.best} days, and today can start a new one.` : near,
      ),
      action: { label, href: lessonHref(v) },
    };
  }

  return {
    situation: "back-later", mood: "warm",
    title: `${hey(pickFor(["Welcome back", "So good to see you", "Hello again"], seed))}!`,
    body: join(
      v.done > 0
        ? `Everything is right where you left it: ${v.pct}% of ${course}, with ${at} up next.`
        : `${course} is right where you left it, with ${at} up next.`,
      "One lesson is a great way back in.",
    ),
    action: { label, href: lessonHref(v) },
  };
}
