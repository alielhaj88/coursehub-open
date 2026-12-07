import { describe, expect, it } from "vitest";
import { bucket, clientIp, hit, ipKey } from "./guest";

describe("clientIp", () => {
  it("prefers x-real-ip, then the first x-forwarded-for entry", () => {
    expect(clientIp(new Headers({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-forwarded-for": " 5.6.7.8 , 10.0.0.1" }))).toBe("5.6.7.8");
    expect(clientIp(new Headers())).toBeNull();
  });
});

describe("ipKey", () => {
  it("leaves IPv4 alone and unwraps IPv4-mapped IPv6", () => {
    expect(ipKey("203.0.113.9")).toBe("203.0.113.9");
    expect(ipKey("::ffff:203.0.113.9")).toBe("203.0.113.9");
  });
  it("cuts IPv6 to the /64, however it is written", () => {
    const a = ipKey("2001:db8:abcd:12::1"), b = ipKey("2001:0DB8:abcd:0012:ffff:ffff:ffff:ffff");
    expect(a).toBe("2001:db8:abcd:12");
    expect(b).toBe(a);
    expect(ipKey("2001:db8::5")).toBe("2001:db8:0:0");
    expect(ipKey("::1")).toBe("0:0:0:0");
  });
});

describe("bucket", () => {
  it("is stable, depends on the secret, and doesn't contain the address", () => {
    expect(bucket("k1", "ip:1.2.3.4")).toBe(bucket("k1", "ip:1.2.3.4"));
    expect(bucket("k1", "ip:1.2.3.4")).not.toBe(bucket("k2", "ip:1.2.3.4"));
    expect(bucket("k1", "ip:1.2.3.4")).not.toContain("1.2.3.4");
    expect(bucket("k1", "total")).toHaveLength(32);
  });
});

describe("hit", () => {
  it("blocks past the maximum inside the window and frees up after it", () => {
    const m = new Map<string, number[]>();
    expect([0, 1, 2].map(i => hit(m, "a", 1000 + i, 60_000, 3))).toEqual([false, false, false]);
    expect(hit(m, "a", 1010, 60_000, 3)).toBe(true);
    expect(hit(m, "b", 1010, 60_000, 3)).toBe(false);
    expect(hit(m, "a", 1000 + 60_001, 60_000, 3)).toBe(false);
  });
});
