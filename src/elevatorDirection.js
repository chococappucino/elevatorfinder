import { normalizeStationName } from "./routeModel.js";

function stationId(value) {
  return normalizeStationName(value).replace(/\s+/g, "");
}

function locationSegments(location) {
  return String(location ?? "")
    .replace(/환승\s*통로|연결\s*통로|대합실|경사형|[()]/gu, " ")
    .split(/[,，/·]/u)
    .flatMap((segment) => {
      const matches = [...segment.matchAll(/([\p{Script=Hangul}A-Za-z0-9]+)\s*방면\s*(\d+-\d+)?/gu)];
      return matches.length
        ? matches.map((match) => `${match[1]} 방면${match[2] || ""}`)
        : [segment.trim()];
    })
    .filter(Boolean);
}

function segmentDirection(segment) {
  const match = segment.match(/(.+?)\s*방면/u);
  if (!match) return "";

  const cleaned = match[1]
    .replace(/^(?:내선순환|외선순환|내선|외선|상선|하선)\s*/u, "")
    .replace(/^\d+호선\s*/u, "");

  return stationId(cleaned);
}

// The source sometimes names a terminus or a nonadjacent station instead of the next stop.
const DIRECTION_LABELS = {
  "동대문역사문화공원|4": { 충무로: "혜화" },
  "한성대입구|4": { 혜화: "길음" },
  "공덕|6": { 효창공원앞: "효창공원" },
  "석촌|8": { 잠실: "암사", 송파: "모란" },
  "청담|7": { 강남구청: "장암", 자양: "석남" },
};

function sourceDirection(station, line, neighbor) {
  const normalized = stationId(neighbor);
  return DIRECTION_LABELS[`${stationId(station)}|${line}`]?.[normalized] || normalized;
}

function resolveTargetDirection(directions, { station, line, nextStation, previousStation }) {
  const next = sourceDirection(station, line, nextStation);
  if (next && directions.has(next)) {
    return next;
  }

  if (previousStation && directions.size === 2) {
    const previous = sourceDirection(station, line, previousStation);
    if (previous && directions.has(previous)) {
      return [...directions].find((candidate) => candidate !== previous) || "";
    }
  }

  return "";
}

export function selectDirectionalElevators(facilities, context = {}) {
  const list = Array.isArray(facilities) ? facilities : [];
  if (!list.length) {
    return { status: "undirected", facilities: [], direction: "" };
  }

  const { station, line, nextStation, previousStation } = context ?? {};
  const rows = list.map((facility) => ({
    facility,
    segments: locationSegments(facility?.location),
  }));

  const directions = new Set(
    rows.flatMap(({ segments }) => segments.map(segmentDirection).filter(Boolean))
  );

  if (!directions.size) {
    return { status: "undirected", facilities: list, direction: "" };
  }

  const direction = resolveTargetDirection(directions, {
    station,
    line,
    nextStation,
    previousStation,
  });

  if (!direction) {
    return { status: "unverified", facilities: list, direction: "" };
  }

  const selected = rows.flatMap(({ facility, segments }) => {
    const matching = segments.filter(
      (segment) => segmentDirection(segment) === direction
    );
    return matching.length
      ? [{ ...facility, location: matching.join(", ") }]
      : [];
  });

  if (!selected.length) {
    return { status: "unverified", facilities: list, direction: "" };
  }

  return {
    status: "matched",
    facilities: selected,
    direction,
  };
}
