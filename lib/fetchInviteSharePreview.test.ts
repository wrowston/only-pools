import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SHARE_PREVIEW_TIMEOUT_MS,
  fetchInviteSharePreview,
} from "./fetchInviteSharePreview";

const { queryMock, ConvexHttpClient } = vi.hoisted(() => {
  const queryMock = vi.fn();
  class ConvexHttpClient {
    query = queryMock;
  }
  return { queryMock, ConvexHttpClient };
});

vi.mock("convex/browser", () => ({
  ConvexHttpClient,
}));

vi.mock("react", () => ({
  cache: <T extends (...args: unknown[]) => unknown>(fn: T) => fn,
}));

describe("fetchInviteSharePreview", () => {
  const originalBench = process.env.PAGE_LOAD_BENCH;
  const originalConvexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

  beforeEach(() => {
    queryMock.mockReset();
    process.env.NEXT_PUBLIC_CONVEX_URL = "https://example.convex.cloud";
    delete process.env.PAGE_LOAD_BENCH;
  });

  afterEach(() => {
    if (originalBench === undefined) {
      delete process.env.PAGE_LOAD_BENCH;
    } else {
      process.env.PAGE_LOAD_BENCH = originalBench;
    }
    if (originalConvexUrl === undefined) {
      delete process.env.NEXT_PUBLIC_CONVEX_URL;
    } else {
      process.env.NEXT_PUBLIC_CONVEX_URL = originalConvexUrl;
    }
  });

  it("skips Convex entirely during page-load bench runs", async () => {
    process.env.PAGE_LOAD_BENCH = "1";
    await expect(fetchInviteSharePreview("tok")).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("returns null when Convex URL or token is missing", async () => {
    delete process.env.NEXT_PUBLIC_CONVEX_URL;
    await expect(fetchInviteSharePreview("tok")).resolves.toBeNull();
    await expect(fetchInviteSharePreview("")).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("returns preview data on a fast Convex query", async () => {
    const preview = {
      poolName: "Friends",
      poolType: "survivor" as const,
      startWeek: 1,
    };
    queryMock.mockResolvedValue(preview);
    await expect(fetchInviteSharePreview("invite-token")).resolves.toEqual(
      preview,
    );
    expect(queryMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ token: "invite-token" }),
    );
  });

  it("returns null when Convex exceeds the TTFB budget", async () => {
    vi.useFakeTimers();
    queryMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                poolName: "Late",
                poolType: "survivor",
                startWeek: 1,
              }),
            SHARE_PREVIEW_TIMEOUT_MS + 50,
          );
        }),
    );
    const result = fetchInviteSharePreview("slow");
    await vi.advanceTimersByTimeAsync(SHARE_PREVIEW_TIMEOUT_MS);
    await expect(result).resolves.toBeNull();
    vi.useRealTimers();
  });

  it("returns null when Convex throws", async () => {
    queryMock.mockRejectedValue(new Error("network"));
    await expect(fetchInviteSharePreview("bad")).resolves.toBeNull();
  });
});