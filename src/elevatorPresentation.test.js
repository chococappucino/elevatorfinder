import assert from "node:assert/strict";
import test from "node:test";
import { elevatorLocationParts, facilityPosition, facilityRole, isGroundExitFacility, isTransferFacility } from "./elevatorPresentation.js";

test("uses train door from the facility name when source fields disagree", () => {
  assert.equal(facilityPosition({ name: "섬식 3-2 내부#1", location: "대림 방면4-4" }).door, "3-2");
});

test("separates the train-door position from a platform direction", () => {
  assert.deepEqual(elevatorLocationParts("잠실새내 방면6-3"), { label: "잠실새내 방면", door: "6-3" });
  assert.deepEqual(elevatorLocationParts("9번 출입구"), { label: "9번 출입구", door: "" });
  assert.deepEqual(elevatorLocationParts("동대문 방면4-4,혜화 방면6-1"), { label: "동대문 방면 4-4 · 혜화 방면 6-1", door: "" });
});

test("only calls an elevator transfer-specific when the label says so", () => {
  assert.equal(isTransferFacility({ location: "2호선 환승 통로" }), true);
  assert.equal(isTransferFacility({ location: "잠실새내 방면6-3" }), false);
});

test("keeps ground-level elevator exits separate from platform equipment", () => {
  assert.equal(isGroundExitFacility({ location: "1번 출입구", section: "B1-1F" }), true);
  assert.equal(isGroundExitFacility({ location: "6,7번 출입구 사이", section: "BM1-1F" }), true);
  assert.equal(isGroundExitFacility({ location: "잠실새내 방면6-3", section: "B2-B1" }), false);
  assert.equal(isGroundExitFacility({ location: "2번 출입구", section: "B2-B1" }), true);
  assert.equal(isGroundExitFacility({ location: "6,7번 출입구 사이", section: "B1-B4" }), false);
});

test("separates concourse and transfer lifts from platform lifts", () => {
  assert.equal(facilityRole({ location: "청구 방면1-1", section: "B1-B5" }), "platform");
  assert.equal(facilityRole({ location: "대합실(6,7번 출입구 사이)", section: "B1-B4" }), "concourse");
  assert.equal(facilityRole({ location: "환승통로(광화문 방면8-4 을지로4가 방면1-1)" }), "transfer");
});
