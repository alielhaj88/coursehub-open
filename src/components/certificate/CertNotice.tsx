import { CERTIFICATE_DISCLAIMER } from "./describe";

/** A plain notice shown with every certificate, so nobody mistakes it for an official credential. */
export function CertNotice() {
  return (
    <aside className="cert-note" aria-label="Disclaimer">
      <p><strong>Unofficial certificate.</strong> A self-paced learning record from CourseHub. It is not an accredited or official qualification, and no university, institution or author of the course material has issued, reviewed or endorsed it.</p>
      <details>
        <summary>Full disclaimer</summary>
        <p>{CERTIFICATE_DISCLAIMER}</p>
      </details>
    </aside>
  );
}
