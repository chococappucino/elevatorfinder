import assert from "node:assert/strict";
import test from "node:test";
import { departureOnlyKey } from "./departureOnlyKey.js";
import { stopKey } from "./routeModel.js";

test("reduce only numeric departure reports that are never needed for arrival", () => {
  const ride = (route, from, to) => ({ mode: "SUBWAY", route, start: { name: from }, end: { name: to } });
  const first = ride("4호선", "서울역", "혜화");
  const key = stopKey("서울", "4");
  assert.equal(departureOnlyKey({ legs: [first] }), key);
  assert.equal(departureOnlyKey({ legs: [first, ride("4호선", "혜화", "서울")] }), null);
  assert.equal(departureOnlyKey({ legs: [first, ride("1호선", "혜화", "서울")] }), key);
  for (const line of ["", "신분당선"]) {
    assert.equal(departureOnlyKey({ legs: [ride(line, "강남", "판교")] }), null);
  }
});
