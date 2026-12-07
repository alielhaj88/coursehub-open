import { describe, expect, it } from "vitest";
import { splitAfterSteps } from "./split";

describe("splitAfterSteps", () => {
  it("splits an exercise body at the marker line", () => {
    expect(splitAfterSteps("Given.\n\n{/* after-steps */}\n\nAnswer key.")).toEqual(["Given.", "Answer key."]);
  });
  it("leaves a body without the marker whole", () => {
    expect(splitAfterSteps("Given.")).toEqual(["Given.", ""]);
  });
});
