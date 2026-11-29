import {describe,it,expect} from "vitest";
import {istNewsDay} from "@/lib/news-date";
describe("Indian news publication dates",()=>{
  it("changes day at midnight IST, not midnight UTC",()=>{
    expect(istNewsDay("2026-11-27T18:29:59Z")).toBe("2026-11-27");
    expect(istNewsDay("2026-11-27T18:30:00Z")).toBe("2026-11-28");
    expect(istNewsDay("2026-11-28T23:59:59+05:30")).toBe("2026-11-28");
  });
  it("ignores missing or invalid publication dates",()=>{expect(istNewsDay("")).toBe("");expect(istNewsDay("invalid")).toBe("");});
});
