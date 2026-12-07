import { describe, expect, it } from "vitest";
import { CREDENTIAL_RE } from "@/lib/domain/credential";
import { certAction, parsePublicCertificate, publicCertificateRow, publicCourseMeta } from "@/lib/sync/merge";
import { createCourseStore } from "@/lib/store/store";
import { completeView } from "@/components/certificate/formats";
import type { CourseMeta } from "@/lib/content/schema";

const open = { id: "p", title: "P", subtitle: "sub", code: "PR", reward: { title: "r" },
  sections: [{ id: "s", title: "S", lessons: [{ id: "a", title: "Secret lesson", type: "reading", source: { name: "x" }, sectionId: "s" }] }] } as CourseMeta;
const secret: CourseMeta = { ...open, private: true };
const T = "2026-12-06T10:00:00.000Z";
const cert = { courseId: "p", credentialId: "CH-PR-ABCD2345-1206", recipientName: "Sam", completedAt: T, issuedAt: T, updatedAt: T };

describe("private certificates", () => {
  it("gives a private course a long random credential id, a public one the short id", () => {
    const make = (c: CourseMeta) => { const s = createCourseStore(); s.getState().complete(c, "a"); return s.getState().records.certificate.p.credentialId; };
    expect(make(secret)).toMatch(/^CH-PR-[0-9A-Z]{8}-\d{4}$/);
    expect(make(secret)).not.toBe(make(secret));
    expect(make(open)).toMatch(/^CH-PR-[0-9A-Z]{4}-\d{4}$/);
    expect(CREDENTIAL_RE.test(make(secret))).toBe(true);
    expect(CREDENTIAL_RE.test(make(open))).toBe(true);
    expect(CREDENTIAL_RE.test("CH-PR-ABCDE-1206")).toBe(false);
  });
  it("publishes a private certificate only while its link is on", () => {
    expect(certAction(cert, secret)).toBe("hold");
    expect(certAction({ ...cert, publicLink: true }, secret)).toBe("publish");
    expect(certAction({ ...cert, publicLink: false }, secret)).toBe("remove");
    expect(certAction({ ...cert, publicLink: false }, undefined)).toBe("remove");
    expect(certAction({ ...cert, publicLink: true }, undefined)).toBe("hold");
  });
  it("keeps publishing public ones as before", () => {
    expect(certAction(cert, open)).toBe("publish");
    expect(certAction({ ...cert, recipientName: " " }, open)).toBe("hold");
    expect(certAction({ ...cert, deleted: true }, open)).toBe("hold");
  });
  it("records the owner's choice and marks it for sync", () => {
    const s = createCourseStore();
    s.getState().complete(secret, "a");
    s.getState().markClean(s.getState().dirty.map(key => ({ key, updatedAt: s.getState().records.certificate.p.updatedAt })));
    s.getState().setPublicLink("p", true);
    expect(s.getState().records.certificate.p.publicLink).toBe(true);
    expect(s.getState().dirty).toContain("certificate|p");
  });
  it("sends enough to draw the sheet, and no lesson titles", () => {
    const row = publicCertificateRow({ ...cert, publicLink: true }, secret);
    expect(JSON.stringify(row)).not.toContain("Secret lesson");
    const parsed = parsePublicCertificate(row.data)!;
    const meta = publicCourseMeta(parsed)!;
    expect(meta.subtitle).toBe("sub");
    expect(completeView(meta).total).toBe(1);
  });
  it("draws no sheet from missing or absurd sizes", () => {
    const base = publicCertificateRow(cert, secret).data;
    expect(publicCourseMeta(parsePublicCertificate({ ...base, sectionSizes: undefined })!)).toBeNull();
    expect(publicCourseMeta(parsePublicCertificate({ ...base, sectionSizes: [1e9] })!)).toBeNull();
    expect(publicCourseMeta(parsePublicCertificate({ ...base, sectionSizes: [1, 1] })!)).toBeNull();
  });
});
