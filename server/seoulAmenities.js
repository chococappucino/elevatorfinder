const BASE = "http://openapi.seoul.go.kr:8088";
const SERVICES = { nursing: "getFcNrsrm", restroom: "getFcRstrm" };

export function normalizeAmenityRows(rows, station, type) {
  const wanted = String(station || "").trim().replace(/역$/u, "");
  return rows.filter((row) => String(row.stnNm || "").trim().replace(/역$/u, "") === wanted)
    .map((row) => ({
      type,
      name: String(row.fcltNm || "").trim(),
      line: String(row.lineNm || "").trim(),
      floor: String(row.stnFlr || "").trim(),
      location: String(row.dtlPstn || "").trim(),
      gateSide: String(row.gateInoutSe || "").trim(),
      exit: String(row.exitNo || row.vcntEntrcNo || "").trim(),
      wheelchairAccess: String(row.whlchrAcsPsbltyYn || row.stllAcsYn || "").trim(),
      hours: String(row.utztnHr || "").trim(),
    }))
    .filter((row) => row.name || row.location)
    .slice(0, 30);
}

export function createSeoulAmenityClient(key, fetchImpl = fetch) {
  async function fetchType(station, type) {
    const service = SERVICES[type];
    const url = `${BASE}/${encodeURIComponent(key)}/json/${service}/1/1000/?stnNm=${encodeURIComponent(station)}`;
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("서울시 편의시설 데이터를 가져오지 못했어요.");
    const payload = await response.json();
    const data = payload?.[service];
    if (data?.RESULT?.CODE === "INFO-200") return [];
    if (data?.RESULT?.CODE !== "INFO-000" || !Array.isArray(data.row)) {
      throw new Error("서울시 편의시설 데이터 응답을 확인해 주세요.");
    }
    return normalizeAmenityRows(data.row, station, type);
  }

  return async (station) => {
    const [nursing, restrooms] = await Promise.allSettled([
      fetchType(station, "nursing"), fetchType(station, "restroom"),
    ]);
    return {
      nursing: nursing.status === "fulfilled" ? nursing.value : [],
      restrooms: restrooms.status === "fulfilled" ? restrooms.value : [],
      sources: { nursing: nursing.status, restrooms: restrooms.status },
    };
  };
}
