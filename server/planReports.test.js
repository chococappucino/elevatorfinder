import assert from "node:assert/strict";
import test from "node:test";
import { createApiHandler } from "./api.js";

test("plan reports get the same facilities without station or path requests", async ({ mock }) => {
  const calls = [];
  mock.method(globalThis, "fetch", async url => {
    const path = new URL(url).pathname;
    if (path.includes("SeoulMetroFaciInfo")) return Response.json({ SeoulMetroFaciInfo: {
      RESULT: { CODE: "INFO-000" }, list_total_count: 1,
      row: [{ STN_CD: "0420", STN_NM: "혜화", ELVTR_NM: "엘리베이터", INSTL_PSTN: "2번 출입구", ELVTR_SE: "EV" }],
    } });
    calls.push(path.split("/").pop());
    return Response.json([{ stinNm: "혜화", stinCd: "0420", lnCd: "4", mvContDtl: "Exit" }]);
  });
  const handler = createApiHandler({ kricKey: "test", seoulKey: "test" });
  async function read(extra) {
    let result;
    const response = { setHeader() {}, end(body) { result = JSON.parse(body); } };
    await handler({ method: "GET", url: "/elevators?name=혜화&line=4" + extra }, response);
    assert.equal(response.statusCode, 200);
    return result;
  }
  const report = await read("&fields=facilities");
  assert.equal(report.facilities.length, 1);
  assert.deepEqual(calls, []);
  const full = await read("");
  assert.deepEqual(calls, ["stationInfo", "stationElevatorMovement"]);
  assert.equal(full.paths.length, 1);
  assert.deepEqual(report, { facilities: full.facilities });
});

test("plan requests preserve line filters and accept older full responses", async ({ mock }) => {
  const { findPlanFacilities } = await import("../src/api/routeApi.js");
  const calls = [];
  mock.method(globalThis, "fetch", async url => {
    const params = new URL(url, "https://example.test").searchParams;
    calls.push([params.get("line"), params.get("fields")]);
    return Response.json({ facilities: [{ line: "4" }], paths: [] });
  });
  assert.deepEqual((await findPlanFacilities("혜화", "4")).facilities, [{ line: "4" }]);
  await findPlanFacilities("서울", "");
  assert.deepEqual((await findPlanFacilities("강남", "신분당선")).facilities, []);
  assert.deepEqual(calls, [["4", "facilities"], ["", "facilities"]]);
});
