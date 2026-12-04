import { describe, expect, it } from "vitest";
import { assertSameCourse } from "../lib/course-scope";

describe("Strict Course Scoping Isolation", () => {
  it("allows access when user active track matches resource track", () => {
    expect(() => assertSameCourse(1, 1)).not.toThrow();
    expect(() => assertSameCourse(2, 2)).not.toThrow();
    expect(() => assertSameCourse(3, 3)).not.toThrow();
  });

  it("blocks cross-course access (e.g. B.Com user requesting B.Sc. world or subject)", () => {
    expect(() => assertSameCourse(1, 2)).toThrowError(/Cross-course access blocked/i);
    expect(() => assertSameCourse(2, 3)).toThrowError(/Cross-course access blocked/i);
    expect(() => assertSameCourse(null, 1)).toThrowError(/Cross-course access blocked/i);
  });
});
