import { boardingPosition } from "./boardingPosition.js";
import { routeTransfers } from "./routeModel.js";
import { groundElevators } from "./stationTripModel.js";

function streetEvidence(result) {
  const elevators = groundElevators(result);
  if (!elevators.length) return "unknown";
  if (elevators.every((elevator) => elevator.operating === false)) return "outage";
  if (elevators.some((elevator) => elevator.operating === false)) return "partialOutage";
  return "reported";
}

export function tripEvidence(route, elevatorData, startStreet, endStreet) {
  const legs = (route?.legs || []).filter((leg) => leg.mode === "SUBWAY");
  const positions = legs.map((leg) => boardingPosition(leg, elevatorData, { requireSnapshotAgreement: true }));
  const changes = routeTransfers(route);

  return {
    entrance: streetEvidence(startStreet),
    position: positions.length && positions.every((position) => position.status === "candidate")
      ? "reported"
      : positions.some((position) => position.status === "conflict") ? "conflict" : "unknown",
    transfer: changes.length ? "unknown" : "none",
    exit: streetEvidence(endStreet),
  };
}
