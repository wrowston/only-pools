import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
}));

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class MockConvexHttpClient {
    query = queryMock;
    constructor(_url: string) {}
  },
}));

import { fetchInviteSharePreview } from "./fetchInviteSharePreview";

describe("fetchInviteSharePreview", () => {
  beforeEach(() => {
    queryMock.mockReset();
    vi.stubEnv("PAGE_LOAD_BENCH", "");
    vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "https://example.convex.cloud");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("skips remote I/O when PAGE_LOAD_BENCH is set", async () => {
    vi.stubEnv("PAGE_LOAD_BENCH", "1");
    await expect(fetchInviteSharePreview("bench-token")).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("returns null when convex URL or token is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "");
    await expect(fetchInviteSharePreview("missing-url")).resolves.toBeNull();
    await expect(fetchInviteSharePreview("")).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("returns the share preview on success", async () => {
    const preview = {
      poolName: "Sunday Best Friends",
      poolType: "survivor" as const,
      startWeek: 1,
    };
    queryMock.mockResolvedValue(preview);
    await expect(fetchInviteSharePreview("success-token")).resolves.toEqual(
      preview,
    );
  });

  it("returns null when the Convex query throws", async () => {
    queryMock.mockRejectedValue(new Error("network"));
    await expect(fetchInviteSharePreview("throws-token")).resolves.toBeNull();
  });

  it("returns null when the Convex query exceeds the 400ms cap", async () => {
    vi.useFakeTimers();
    queryMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ poolName: "Late" }), 500);
        }),
    );
    const pending = fetchInviteSharePreview("timeout-token");
    await vi.advanceTimersByTimeAsync(400);
    await expect(pending).resolves.toBeNull();
    vi.useRealTimers();
  });
});