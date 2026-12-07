"use client";
import { Icon } from "@/components/icons";
import { Player, watchUrl } from "./Player";

const ID = /^[A-Za-z0-9_-]{11}$/;

/** A YouTube video inside a lesson's MDX: <Video id="0rzQhSXVq60" title="Chiller Basics" by="The Engineering Mindset" />. */
export function Video({ id, title, by, start }: { id: string; title: string; by: string; start?: number }) {
  if (!ID.test(id)) return null; // never render a malformed id
  return (
    <figure className="vid-inline">
      <Player id={id} title={title} by={by} start={start} />
      <figcaption>
        <span><b>{title}</b><span>{by}</span></span>
        <a href={watchUrl(id, start)} target="_blank" rel="noopener noreferrer">Open on YouTube<Icon name="external" className="ic-sm" /></a>
      </figcaption>
    </figure>
  );
}
