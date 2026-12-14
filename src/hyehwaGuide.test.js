import test from "node:test";
import assert from "node:assert/strict";
import { hyehwaApproach } from "./stationTripModel.js";
import { guideSteps, liftStatus, locate, startGuide } from "./hyehwaGuide.js";

test("only the correct Line 4 approach enables the door in a trip", () => {
  const leg = { mode: "SUBWAY", route: "4호선", end: { name: "혜화" } };
  for (const [previous, expected] of [["한성대입구역", "dongdaemun"], ["동대문", "hansung"], ["길음", "unknown"]]) {
    const side = hyehwaApproach({ ...leg, stops: [previous, "혜화역"] });
    assert.equal(side, expected);
    assert.equal(guideSteps(side, side).includes("arrive"), side === "dongdaemun");
  }
  assert.equal(hyehwaApproach({ ...leg, stops: ["한성대입구", "길음"] }), "unknown");
  assert.equal(hyehwaApproach({ ...leg, route: "2호선" }), null);
});

test("manual positions require a side and a matching landmark", () => {
  assert.equal(startGuide("search").position, null);
  assert.equal(locate("search", "unknown", "upper"), null);
  assert.equal(locate("unknown", "dongdaemun", "door"), null);
  assert.equal(locate("search", "hansung", "door"), null);
  assert.equal(locate("search", "dongdaemun", "door").step, "arrive");
  assert.equal(locate("hansung", "hansung", "lower").floor, "B2");
  assert.equal(locate("search", "dongdaemun", "upper").floor, "B1");
});

test("status cannot leak across platforms or from a street elevator", () => {
  const facilities = [
    { location: "동대문 방면3-4", operating: true },
    { location: "한성대입구 방면", operating: false },
    { location: "동대문 방면 2번 출구", section: "B1-1F", operating: false },
  ];
  assert.equal(liftStatus(facilities, "dongdaemun"), "working");
  assert.equal(liftStatus(facilities, "hansung"), "outage");
  assert.equal(liftStatus(facilities, "unknown"), "unknown");
  assert.equal(liftStatus([], "hansung"), "unknown");
});
