import { expect, test } from "vitest";
import { stepZoom, ZOOM_MAX, ZOOM_MIN } from "./ZoomBar.tsx";

test("stepZoom moves to the next 10% stop and stays within the limits", () => {
  expect(stepZoom(0.78, 1)).toBe(0.8);
  expect(stepZoom(0.78, -1)).toBe(0.7);
  expect(stepZoom(0.8, 1)).toBe(0.9);
  expect(stepZoom(0.8, -1)).toBe(0.7);
  expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
  expect(stepZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
});
