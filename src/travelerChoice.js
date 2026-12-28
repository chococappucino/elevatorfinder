// This is only a visual preference. It must never change route eligibility.
export const travelerTypes = ["stroller", "wheelchair", "suitcase", "walking"];
export const travelerStorageKey = "elevatorfinder-traveler-v1";

export function travelerType(value) {
  return travelerTypes.includes(value) ? value : "stroller";
}

function readPreference() {
  try { return travelerType(window.localStorage.getItem(travelerStorageKey)); }
  catch { return "stroller"; }
}

let current = readPreference();
const listeners = new Set();

export function chosenTraveler() { return current; }

export function subscribeTraveler(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function chooseTraveler(type) {
  const next = travelerType(type);
  if (current === next) return;
  current = next;
  try { window.localStorage.setItem(travelerStorageKey, next); }
  catch { /* Private browsing can limit persistence to this tab. */ }
  for (const listener of listeners) listener();
}
