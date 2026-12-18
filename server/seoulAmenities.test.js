import assert from "node:assert/strict";
import test from "node:test";
import { createSeoulAmenityClient, normalizeAmenityRows } from "./seoulAmenities.js";

test("keeps only the exact station and exposes location details", () => {
  const rows = [
    { stnNm: "잠실", lineNm: "2호선", fcltNm: "수유실", stnFlr: "B1", dtlPstn: "고객안전실 옆", gateInoutSe: "개찰구 안", exitNo: "5" },
    { stnNm: "잠실새내", fcltNm: "다른 역 수유실" },
  ];
  assert.deepEqual(normalizeAmenityRows(rows, "잠실", "nursing"), [{
    type: "nursing", name: "수유실", line: "2호선", floor: "B1", location: "고객안전실 옆",
    gateSide: "개찰구 안", exit: "5", wheelchairAccess: "", hours: "",
  }]);
});

test("nursing and restroom feeds fail independently", async () => {
  const client = createSeoulAmenityClient("hidden", async (url) => {
    if (url.includes("getFcRstrm")) throw new Error("offline");
    return { ok: true, json: async () => ({ getFcNrsrm: { RESULT: { CODE: "INFO-000" }, row: [{ stnNm: "잠실", fcltNm: "수유실" }] } }) };
  });
  const data = await client("잠실");
  assert.equal(data.nursing.length, 1);
  assert.deepEqual(data.restrooms, []);
  assert.deepEqual(data.sources, { nursing: "fulfilled", restrooms: "rejected" });
});
