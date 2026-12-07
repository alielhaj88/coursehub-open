"use client";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { LessonShell } from "@/components/lesson/LessonShell";
import { LessonBody } from "@/components/lesson/LessonBody";
import { mdxComponents } from "@/components/lesson/Mdx";
import { LessonFallback } from "@/components/shell/RouteFallbacks";
import { usePrivate } from "@/lib/private/store";
import { splitAfterSteps } from "@/lib/content/split";
import { PrivateGate, Unavailable } from "./PrivateGate";

type Content = ComponentType<{ components?: typeof mdxComponents }>;

/** An imported lesson: plain Markdown, rendered without MDX so a file from anywhere can't run code. */
function MarkdownBody({ source }: { source: string }) {
  const [done, setDone] = useState<{ source: string; node: ReactNode } | null>(null);
  useEffect(() => {
    let on = true;
    import("@/lib/import/render")
      .then(m => { const node = m.renderMarkdown(source, { p: mdxComponents.p, a: mdxComponents.a } as never); if (on) setDone({ source, node }); })
      .catch(e => { console.warn("CourseHub: couldn't render the lesson.", e); if (on) setDone({ source, node: null }); });
    return () => { on = false; };
  }, [source]);
  if (!source) return null;
  if (!done || done.source !== source) return <p aria-busy="true">Loading…</p>;
  return done.node ?? <p role="alert">This lesson couldn’t be shown. Check your connection and reload.</p>;
}

/** Compiles a private lesson's MDX here. The source is trusted: only the database owner can write it. */
function Body({ source }: { source: string }) {
  const [done, setDone] = useState<{ source: string; Content: Content | null } | null>(null);
  useEffect(() => {
    let on = true;
    import("@mdx-js/mdx")
      .then(m => m.evaluate(source, { ...runtime, remarkPlugins: [remarkGfm, remarkMath], rehypePlugins: [rehypeKatex] }))
      .then(r => { if (on) setDone({ source, Content: r.default as Content }); })
      .catch(e => { console.warn("CourseHub: couldn't render the lesson.", e); if (on) setDone({ source, Content: null }); });
    return () => { on = false; };
  }, [source]);
  if (!source) return null;
  if (!done || done.source !== source) return <p aria-busy="true">Loading…</p>;
  return done.Content ? <done.Content components={mdxComponents} /> : <p role="alert">This lesson couldn’t be shown. Check your connection and reload.</p>;
}

export function PrivateLesson({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const body = usePrivate(s => s.items.find(i => i.meta.id === courseId)?.bodies[lessonId] ?? "");
  const imported = usePrivate(s => s.items.find(i => i.meta.id === courseId)?.imported === true);
  const Text = imported ? MarkdownBody : Body;
  return (
    <PrivateGate courseId={courseId} fallback={<LessonFallback />}>
      {meta => {
        const lesson = meta.sections.flatMap(s => s.lessons).find(l => l.id === lessonId);
        if (!lesson) return <Unavailable title="This lesson isn’t available." />;
        const [before, after] = lesson.type === "exercise" ? splitAfterSteps(body) : [body, ""];
        return (
          <LessonShell courseId={courseId} lessonId={lessonId}>
            <LessonBody key={lesson.id} lesson={lesson} after={after && <Text source={after} />}><Text source={before} /></LessonBody>
          </LessonShell>
        );
      }}
    </PrivateGate>
  );
}
