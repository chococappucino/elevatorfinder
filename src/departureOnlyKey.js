import { elevatorLookupLine, stopKey, subwayLine } from "./routeModel.js";

// The first platform needs facilities only. A loop can also use that
// same platform for arrival guidance, which needs the full report.
export function departureOnlyKey(route) {
  const rail = route.legs.filter(leg => leg.mode === "SUBWAY");
  const line = subwayLine(rail[0]);
  if (!elevatorLookupLine(line)) return null;
  const departure = stopKey(rail[0].start?.name, line);
  return rail.some(leg => stopKey(leg.end?.name, subwayLine(leg)) === departure)
    ? null : departure;
}
