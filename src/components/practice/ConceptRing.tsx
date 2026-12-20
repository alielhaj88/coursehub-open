import { band } from "@/lib/practice/mastery";

/**
 * A concept drawn as an orienteering control: the ring fills clockwise with mastery, in ink (never a colour ramp).
 * What has faded since the last practice shows as a dashed stretch after the fill. Mastered concepts are punched
 * (a filled centre dot). `focus` marks the concept you are on, in indigo.
 */
export function ConceptRing({ score, peak, size = 20, focus, punch }: { score: number | null; peak?: number | null; size?: number; focus?: boolean; punch?: boolean }) {
  const r = 7, c = 2 * Math.PI * r;
  const b = band(score);
  const fill = score === null ? 0 : Math.max(0.02, score / 100);
  const faded = score !== null && peak != null && peak > score ? (peak - score) / 100 : 0;
  return (
    <svg className={`cring b-${b}${focus ? " is-focus" : ""}${punch ? " is-punch" : ""}`} width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
      <circle className="cr-track" cx="9" cy="9" r={r} />
      {faded > 0 && <circle className="cr-faded" cx="9" cy="9" r={r} strokeDasharray={`0 ${fill * c} ${faded * c} ${c}`} transform="rotate(-90 9 9)" />}
      {fill > 0 && <circle className="cr-fill" cx="9" cy="9" r={r} strokeDasharray={`${fill * c} ${c}`} transform="rotate(-90 9 9)" />}
      {b === "mastered" && <circle className="cr-dot" cx="9" cy="9" r="2.4" />}
    </svg>
  );
}
