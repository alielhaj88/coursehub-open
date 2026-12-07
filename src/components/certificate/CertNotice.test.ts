import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CertNotice } from "./CertNotice";
import { CERTIFICATE_DISCLAIMER } from "./describe";

describe("CertNotice", () => {
  it("says the certificate is unofficial and carries the full disclaimer", () => {
    const html = renderToStaticMarkup(createElement(CertNotice));
    expect(html).toContain("Unofficial certificate");
    expect(html).toContain("not an accredited or official qualification");
    expect(html).toContain("Full disclaimer");
    // the apostrophe-free start of the long text is present verbatim
    expect(html).toContain(CERTIFICATE_DISCLAIMER.slice(0, 80).replace(/&/g, "&amp;"));
  });
});
