import { selectDirectionalElevators } from "./elevatorDirection.js";
import { isGroundExitFacility } from "./elevatorPresentation.js";

export const sides = { dongdaemun: "동대문", hansung: "한성대입구" };
export const landmarks = {
  door: { step: "arrive", floor: "B2" },
  lower: { step: "find", floor: "B2" },
  upper: { step: "ride", floor: "B1" },
};

export function guideSteps(approach, side) {
  return (approach === "search" || approach === "dongdaemun") && side === "dongdaemun"
    ? ["arrive", "find", "ride"] : ["find", "ride"];
}

export function liftStatus(facilities = [], side) {
  if (!sides[side]) return "unknown";
  const platform = facilities.filter(f => !isGroundExitFacility(f) && (!f.line || String(f.line) === "4"));
  const { status, facilities: matches } = selectDirectionalElevators(platform, { nextStation: sides[side] });
  if (status !== "matched") return "unknown";
  if (matches.some(f => f.operating === false)) return "outage";
  return matches.every(f => f.operating === true) ? "working" : "unknown";
}

export function startGuide(approach) {
  const side = approach === "search" ? "dongdaemun" : approach;
  return { side, position: null, step: guideSteps(approach, side)[0], floor: null };
}

// A preview can change the camera and the lift, never the last confirmed position.
export function locate(approach, side, key) {
  const point = landmarks[key];
  if (!sides[side] || !point || !guideSteps(approach, side).includes(point.step)) return null;
  return { side, position: key, step: point.step, floor: point.floor };
}
