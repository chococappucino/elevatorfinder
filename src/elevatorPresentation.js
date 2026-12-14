function normalizeWhitespace(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function formatDirectionPart(part) {
  return normalizeWhitespace(part.replace(/방면\s*(\d+-\d+)/u, "방면 $1"));
}

function stripLeadingPunctuation(value) {
  return value.replace(/^[,，·/]+/u, "").trim();
}

export function elevatorLocationParts(location, name) {
  const cleanLocation = normalizeWhitespace(location);
  const cleanName = normalizeWhitespace(name);
  const text = cleanLocation || cleanName || "엘리베이터";

  const directions = text
    .split(/[,，]/u)
    .map((part) => part.trim())
    .filter(Boolean);

  if (
    directions.length > 1 &&
    directions.every((part) => /방면\s*\d+-\d+/u.test(part))
  ) {
    return {
      label: directions.map(formatDirectionPart).join(" · "),
      door: "",
    };
  }

  const match = text.match(/^(.*?)\s*방면\s*(\d+-\d+)(.*)$/u);
  if (!match) {
    return { label: text, door: "" };
  }

  const prefix = normalizeWhitespace(match[1]);
  const door = match[2];
  const suffix = stripLeadingPunctuation(normalizeWhitespace(match[3]));
  const label = suffix
    ? normalizeWhitespace(`${prefix ? `${prefix} 방면` : "방면"} ${suffix}`)
    : prefix
      ? `${prefix} 방면`
      : "방면";

  return { label, door };
}

export function facilityPosition(facility, t) {
  const item = facility ?? {};
  const translate = typeof t === "function" ? t : (key) => key;
  const fallbackName = translate("elevator.label");
  const name =
    item.unnamed || !normalizeWhitespace(item.name) ? fallbackName : item.name;
  const { label, door } = elevatorLocationParts(item.location, name);
  const namedDoor = name.match(/(?:^|[^\d])(\d+-\d+)(?=\s|내부|$)/u)?.[1] || "";

  return {
    label: item.locationKey ? translate(item.locationKey) : label,
    door: namedDoor || door,
  };
}

export function isTransferFacility(facility) {
  const text = normalizeWhitespace(
    `${facility?.name ?? ""} ${facility?.location ?? ""}`
  );
  return /환승|연결\s*통로/u.test(text);
}

export function facilityRole(facility) {
  const item = facility ?? {};
  const text = normalizeWhitespace(`${item.location ?? ""} ${item.name ?? ""}`);
  const section = normalizeWhitespace(item.section);
  if (/환승\s*통로|연결\s*통로/u.test(text)) return "transfer";
  // A lift between exits, or one explicitly in the concourse, is not a street entrance.
  if (/대합실/u.test(text)) return "concourse";
  if (/출입구\s*사이|출구\s*사이/u.test(text) &&
      !/(?:^|[^A-Z])(?:1F|F1|지상|1층)/iu.test(section)) return "concourse";
  if (/출입구|출구/u.test(text)) return "street";
  if (/방면/u.test(text)) return "platform";
  if (/^B1\s*[-–]/iu.test(section)) return "concourse";
  return "platform";
}

export function isGroundExitFacility(facility) {
  return facilityRole(facility) === "street";
}
