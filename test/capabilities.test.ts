import { describe, expect, it } from "vitest";
import type { Mirror, RobotColor, Robots } from "../src/model/puzzle";
import { describeCapabilities, incompatibility, supports } from "../src/solvers/capabilities";
import { asCapabilities } from "../src/solvers/capabilities_manifest";
import { board } from "./helpers";

function withRobots(
  robots: Robots,
  target: { robot: "red" | null; cell: { x: number; y: number } } = { robot: "red", cell: { x: 5, y: 5 } },
) {
  return board({ width: 6, height: 6, robots, target });
}

function withMirror(mirror: Mirror) {
  return board({
    width: 6,
    height: 6,
    robots: { red: { x: 0, y: 0 } },
    target: { robot: "red", cell: { x: 5, y: 5 } },
    mirrors: [mirror],
  });
}

const four = withRobots({
  red: { x: 0, y: 0 },
  green: { x: 1, y: 0 },
  yellow: { x: 2, y: 0 },
  blue: { x: 3, y: 0 },
});
const fourWithBlack = withRobots({
  red: { x: 0, y: 0 },
  green: { x: 1, y: 0 },
  yellow: { x: 2, y: 0 },
  black: { x: 3, y: 0 },
});
const five = withRobots({
  red: { x: 0, y: 0 },
  green: { x: 1, y: 0 },
  yellow: { x: 2, y: 0 },
  blue: { x: 3, y: 0 },
  black: { x: 4, y: 0 },
});
const coloredMirror = withMirror({ cell: { x: 2, y: 2 }, lean: "left", robot: "red" });
const colorlessMirror = withMirror({ cell: { x: 2, y: 2 }, lean: "left", robot: null });
const anyTarget = withRobots({ red: { x: 0, y: 0 } }, { robot: null, cell: { x: 5, y: 5 } });

describe("capabilities", () => {
  it("accepts everything when nothing is declared", () => {
    expect(supports(undefined, five)).toBe(true);
    expect(supports({}, five)).toBe(true);
  });

  it("matches exact robot counts", () => {
    expect(supports({ robots: [4] }, four)).toBe(true);
    expect(supports({ robots: [4] }, five)).toBe(false);
    expect(supports({ robots: [4, 5] }, five)).toBe(true);
  });

  it("matches a robot count range", () => {
    expect(supports({ robots: { max: 4 } }, four)).toBe(true);
    expect(supports({ robots: { max: 4 } }, five)).toBe(false);
    expect(supports({ robots: { min: 5 } }, four)).toBe(false);
    expect(supports({ robots: { min: 4, max: 5 } }, five)).toBe(true);
  });

  it("rejects a robot colour the solver does not have", () => {
    const fourColors: RobotColor[] = ["red", "green", "yellow", "blue"];
    expect(supports({ colors: fourColors }, four)).toBe(true);
    expect(supports({ colors: fourColors }, fourWithBlack)).toBe(false);
    expect(incompatibility({ colors: fourColors }, fourWithBlack)).toContain("black");
  });

  it("distinguishes the kinds of mirror", () => {
    expect(supports({ mirrors: "none" }, four)).toBe(true);
    expect(supports({ mirrors: "none" }, coloredMirror)).toBe(false);
    expect(supports({ mirrors: "colorless" }, colorlessMirror)).toBe(true);
    expect(supports({ mirrors: "colorless" }, coloredMirror)).toBe(false);
    expect(supports({ mirrors: "colored" }, coloredMirror)).toBe(true);
    expect(supports({ mirrors: "colored" }, colorlessMirror)).toBe(false);
    expect(supports({ mirrors: "any" }, colorlessMirror)).toBe(true);
  });

  it("rejects a board larger than the declared maximum", () => {
    expect(supports({ maxSize: "4x4" }, four)).toBe(false);
    expect(supports({ maxSize: "6x6" }, four)).toBe(true);
    expect(incompatibility({ maxSize: "4x4" }, four)).toContain("6x6");
  });

  it("rejects an any-robot target only when the solver says so", () => {
    expect(supports({ anyTarget: false }, anyTarget)).toBe(false);
    expect(supports({}, anyTarget)).toBe(true);
  });

  it("explains which constraint a puzzle broke", () => {
    expect(incompatibility({ robots: [4] }, five)).toBe("5 robots, but this solver accepts 4 robots");
  });
});

describe("capability declarations", () => {
  it("reads every field", () => {
    const parsed = asCapabilities(
      {
        robots: { max: 4 },
        colors: ["red", "green", "yellow", "blue"],
        mirrors: false,
        maxSize: "16x16",
        anyTarget: false,
      },
      "capabilities",
    );
    expect(parsed).toEqual({
      robots: { max: 4 },
      colors: ["red", "green", "yellow", "blue"],
      mirrors: "none",
      maxSize: "16x16",
      anyTarget: false,
    });
  });

  it("takes a boolean mirror declaration for the simple cases", () => {
    expect(asCapabilities({ mirrors: true }, "c").mirrors).toBe("any");
    expect(asCapabilities({ mirrors: false }, "c").mirrors).toBe("none");
  });

  it("rejects a declaration it cannot act on", () => {
    expect(() => asCapabilities({ robots: [] }, "c")).toThrow(/at least one robot count/);
    expect(() => asCapabilities({ robots: { min: 5, max: 4 } }, "c")).toThrow(/greater than max/);
    expect(() => asCapabilities({ colors: ["purple"] }, "c")).toThrow(/robot colours/);
    expect(() => asCapabilities({ mirrors: "sometimes" }, "c")).toThrow(/colorless/);
    expect(() => asCapabilities({ maxSize: "16" }, "c")).toThrow(/such as "16x16"/);
    expect(() => asCapabilities({ sizes: ["16x16"] }, "c")).toThrow(/unknown capability/);
  });

  it("describes the constraints in words", () => {
    expect(describeCapabilities(undefined)).toBe("anything");
    expect(
      describeCapabilities({ robots: { max: 4 }, mirrors: "none", maxSize: "16x16", anyTarget: false }),
    ).toBe("at most 4 robots, no mirrors, boards up to 16x16, named target robot only");
    expect(describeCapabilities({ colors: ["red", "green", "yellow", "blue"] })).toBe(
      "only red, green, yellow and blue robots",
    );
  });
});
