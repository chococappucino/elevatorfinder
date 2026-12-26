import assert from "node:assert/strict";
import test from "node:test";
import { createApiHandler } from "./api.js";

async function get(handler, url) {
  const response = { setHeader() {}, end(body) { this.payload = JSON.parse(body); } };
  await handler({ method: "GET", url }, response, () => assert.fail(url));
  return response;
}

const station = "/station?name=서울&line=1";
const row = { stinCd: "123", stinNm: "서울", lnCd: "1", stinLocLat: 37.55, stinLocLon: 126.97 };

test("overlapping station and elevator requests share only the pending station lookup", async ({ mock }) => {
  const handler = createApiHandler({ kricKey: "test" });
  let lookups = 0;
  mock.method(globalThis, "fetch", async url => {
    if (url.pathname.endsWith("/stationInfo")) {
      lookups++;
      return Response.json([row]);
    }
    return Response.json([{ mvContDtl: "Lift" }]);
  });
  const [location, elevators] = await Promise.all([
    get(handler, station),
    get(handler, "/elevators?name=서울역&line=1"),
  ]);
  assert.equal(location.statusCode, 200);
  assert.deepEqual(elevators.payload.paths[0].steps, ["Lift"]);
  assert.equal(lookups, 1);
  await get(handler, station);
  assert.equal(lookups, 2);
});

test("station lookups isolate lines and handlers and release failed requests", async ({ mock }) => {
  const handler = createApiHandler({ kricKey: "test" });
  const other = createApiHandler({ kricKey: "other" });
  let calls = 0;
  mock.method(globalThis, "fetch", async () => {
    calls++;
    return new Response(null, { status: 503 });
  });
  const responses = await Promise.all([
    get(handler, station), get(handler, station), get(other, station),
    get(handler, "/station?name=서울&line=4"),
  ]);
  assert.deepEqual(responses.map(r => r.statusCode), [502, 502, 502, 502]);
  assert.equal(calls, 3);
  await get(handler, station);
  assert.equal(calls, 4);
});
