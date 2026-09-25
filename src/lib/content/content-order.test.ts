import { describe, expect, it } from "vitest";

import { moveId, positions } from "./content-order";

describe("moveId", () => {
  const ids = ["a", "b", "c"];

  it("moves an item one step", () => {
    expect(moveId(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveId(ids, "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("does nothing at the ends, or for an unknown id", () => {
    expect(moveId(ids, "a", "up")).toEqual(ids);
    expect(moveId(ids, "c", "down")).toEqual(ids);
    expect(moveId(ids, "zzz", "up")).toEqual(ids);
  });

  it("never loses or repeats an item, and leaves the original alone", () => {
    const moved = moveId(ids, "c", "up");
    expect([...moved].sort()).toEqual(["a", "b", "c"]);
    expect(ids).toEqual(["a", "b", "c"]);
  });
});

describe("positions", () => {
  it("numbers the order from zero", () => {
    expect(positions(["x", "y"])).toEqual([
      { id: "x", sortOrder: 0 },
      { id: "y", sortOrder: 1 },
    ]);
  });
});
