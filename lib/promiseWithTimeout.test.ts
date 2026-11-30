import { describe, expect, it, vi } from "vitest";
import { promiseWithTimeout } from "./promiseWithTimeout";

describe("promiseWithTimeout", () => {
  it("returns the value when the promise resolves in time", async () => {
    await expect(promiseWithTimeout(Promise.resolve(42), 50)).resolves.toBe(42);
  });

  it("returns null when the promise outlasts the budget", async () => {
    vi.useFakeTimers();
    const pending = new Promise<string>((resolve) => {
      setTimeout(() => resolve("late"), 500);
    });
    const raced = promiseWithTimeout(pending, 100);
    await vi.advanceTimersByTimeAsync(100);
    await expect(raced).resolves.toBeNull();
    vi.useRealTimers();
  });

  it("propagates rejection before the timeout", async () => {
    await expect(
      promiseWithTimeout(Promise.reject(new Error("boom")), 100),
    ).rejects.toThrow("boom");
  });
});