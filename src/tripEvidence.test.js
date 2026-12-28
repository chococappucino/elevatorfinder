import assert from "node:assert/strict";
import test from "node:test";
import { tripEvidence } from "./tripEvidence.js";

const leg = (route, from, to) => ({
  mode: "SUBWAY", route, start: { name: from }, end: { name: to }, stops: [from, to],
});

test("trip evidence does not treat a reported street lift as a verified step-free route", () => {
  const route = { legs: [leg("4호선", "혜화", "동대문")] };
  const street = { facilities: [{ id: "street-1", type: "EV", location: "2번 출입구", operating: true }] };
  const evidence = tripEvidence(route, {}, street, street);

  assert.deepEqual(evidence, {
    entrance: "reported", position: "unknown", transfer: "none", exit: "reported",
  });
});

test("trip evidence flags a transfer connection and a reported street-lift outage", () => {
  const route = { legs: [
    leg("4호선", "혜화", "동대문역사문화공원"),
    leg("2호선", "동대문역사문화공원", "성수"),
  ] };
  const outage = { facilities: [{ id: "street-2", type: "EV", location: "2번 출입구", operating: false }] };
  const evidence = tripEvidence(route, {}, outage, { facilities: [] });

  assert.equal(evidence.entrance, "outage");
  assert.equal(evidence.transfer, "unknown");
  assert.equal(evidence.exit, "unknown");
});

test("trip evidence distinguishes a partial street-lift outage", () => {
  const route = { legs: [leg("4호선", "혜화", "동대문")] };
  const street = { facilities: [
    { id: "street-1", location: "1번 출입구", operating: true },
    { id: "street-2", location: "2번 출입구", operating: false },
  ] };

  assert.equal(tripEvidence(route, {}, street, street).entrance, "partialOutage");
});
