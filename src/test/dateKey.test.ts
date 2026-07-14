import { describe, expect, it } from "vitest";
import { localDayKey } from "../lib/dateKey";

describe("localDayKey (casino daily reset)", () => {
  it("formats as YYYY-MM-DD in local time", () => {
    const d = new Date(2026, 6, 14, 23, 59); // 14 Jul 2026 local
    expect(localDayKey(d)).toBe("2026-07-14");
  });

  it("pads single-digit months and days", () => {
    const d = new Date(2026, 0, 3, 12, 0); // 3 Jan 2026
    expect(localDayKey(d)).toBe("2026-01-03");
  });

  it("changes when the local day rolls over", () => {
    const before = new Date(2026, 6, 14, 23, 59, 59);
    const after = new Date(2026, 6, 15, 0, 0, 1);
    expect(localDayKey(before)).not.toBe(localDayKey(after));
    expect(localDayKey(after)).toBe("2026-07-15");
  });
});
