import { Children, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { Icon } from "@/components/icons";
import { figures } from "./figures";
import { Lab } from "./Lab";
import { Commit } from "./Commit";
import { Video } from "./Video";
import { Stepper, Step } from "@/components/practice/Stepper";
import { Code } from "@/components/practice/Code";

export function Callout({ title = "Key result", children }: { title?: string; children: ReactNode }) {
  return (
    <div className="callout" role="note">
      <Icon name="flag" />
      <div><b>{title}</b><p>{children}</p></div>
    </div>
  );
}

/** A figure with a numbered caption. `name` picks a component from figures/, or pass children. */
export function Figure({ name, n, caption, children }: { name?: string; n?: number; caption?: ReactNode; children?: ReactNode }) {
  const F = name ? figures[name] : undefined;
  return (
    <figure className="fig">
      <div className="fig-plot">{F ? <F /> : children}</div>
      {caption && <figcaption>{n != null && <><b>Figure {n}.</b>{" "}</>}{caption}</figcaption>}
    </figure>
  );
}

/** A display-math block in the `.eq` frame. Children are LaTeX written as `$$ ... $$` in the MDX. */
export function Formula({ children }: { children: ReactNode }) {
  return <div className="eq" role="math">{children}</div>;
}

export function SourceCard({ title, by, href, host }: { title: string; by?: string; href: string; host?: string }) {
  return (
    <a className="src" href={href} target="_blank" rel="noopener noreferrer">
      <span className="src-ic"><Icon name="reading" /></span>
      <span><b>{title}</b>{by && <span>{by}</span>}</span>
      <span className="go">{host ?? new URL(href).host}<Icon name="external" className="ic-sm" /></span>
    </a>
  );
}

const text = (n: ReactNode): string => Children.toArray(n).map(c => (typeof c === "string" ? c : isValidElement(c) ? text((c.props as { children?: ReactNode }).children) : "")).join("");

/** A paragraph that opens with **Key result.** becomes the callout. */
function P(props: ComponentProps<"p">) {
  const kids = Children.toArray(props.children);
  const first = kids[0];
  if (isValidElement(first) && first.type === "strong" && /^key result\.?$/i.test(text((first as ReactElement<{ children?: ReactNode }>).props.children).trim())) {
    const rest = kids.slice(1);
    if (typeof rest[0] === "string") rest[0] = rest[0].replace(/^\s+/, "");
    return <Callout>{rest}</Callout>;
  }
  return <p {...props} />;
}

function A({ href = "", ...rest }: ComponentProps<"a">) {
  const ext = /^https?:/.test(href);
  return <a href={href} {...rest} {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})} />;
}

export const mdxComponents = { Callout, Figure, Formula, SourceCard, Lab, Commit, Video, Stepper, Step, Code, p: P, a: A };

/** Server-side MDX: GFM, math via KaTeX. Class names come from the lesson CSS. */
export function LessonMdx({ source }: { source: string }) {
  return (
    <MDXRemote
      source={source}
      components={mdxComponents}
      options={{ mdxOptions: { remarkPlugins: [remarkGfm, remarkMath], rehypePlugins: [rehypeKatex] } }}
    />
  );
}
