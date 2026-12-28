// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, fireEvent } from "@testing-library/react";
import { beforeAll, expect, it, vi } from "vitest";

vi.mock("./api/routeApi.js", () => ({
  findPlace: vi.fn(() => new Promise(() => {})),
  findTransitRoutes: vi.fn(),
  findElevatorMovement: vi.fn(),
  findTransferMovement: vi.fn(),
  findSuggestions: vi.fn(() => new Promise(() => {})),
}));

beforeAll(async () => {
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  await import("./navigationMain.jsx");
  await act(async () => {});
});

it("allows a user to replace an unfinished route search", async () => {
  const { findPlace } = await import("./api/routeApi.js");
  const root = document.getElementById("root");
  await act(async () => {
    fireEvent.click(root.querySelectorAll(".search-mode button")[3]);
  });
  const origin = document.getElementById("route-origin");
  const destination = document.getElementById("route-destination");
  await act(async () => {
    fireEvent.change(origin, { target: { value: "City Hall" } });
    fireEvent.change(destination, { target: { value: "Seongsu" } });
  });
  const submit = root.querySelector("#route-search-panel button[type=submit]");
  await act(async () => fireEvent.click(submit));
  expect(findPlace).toHaveBeenCalledTimes(2);

  await act(async () => {
    fireEvent.change(destination, { target: { value: "Jamsil" } });
  });
  expect(findPlace.mock.calls[0][1].aborted).toBe(true);
  expect(submit).not.toBeDisabled();
  await act(async () => fireEvent.click(submit));
  expect(findPlace).toHaveBeenCalledTimes(4);
});
