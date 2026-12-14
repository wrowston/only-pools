import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const queryMock = vi.fn();

vi.mock("convex/browser", () => ({
  ConvexHttpClient: vi.fn(function ConvexHttpClientMock() {
    return { query: queryMock };
  }),
}));

describe("fetchInviteSharePreview", () => {
  const env = process.env;

  beforeEach(() => {
    vi.resetModules();
    queryMock.mockReset();
    process.env = { ...env };
    delete process.env.PAGE_LOAD_BENCH;
    delete process.env.NEXT_PUBLIC_CONVEX_URL;
  });

  afterEach(() => {
    process.env = env;
    vi.useRealTimers();
  });

  async function loadFetcher() {
    const { fetchInviteSharePreview } = await import("./fetchInviteSharePreview");
    return fetchInviteSharePreview;
  }

  it("skips remote I/O when PAGE_LOAD_BENCH is set", async () => {
    process.env.PAGE_LOAD_BENCH = "1";
    process.env.NEXT_PUBLIC_CONVEX_URL = "https://example.convex.cloud";
    const fetchInviteSharePreview = await loadFetcher();
    await expect(fetchInviteSharePreview("invite-token")).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("returns null without Convex URL or token", async () => {
    const fetchInviteSharePreview = await loadFetcher();
    await expect(fetchInviteSharePreview("")).resolves.toBeNull();
    process.env.NEXT_PUBLIC_CONVEX_URL = "https://example.convex.cloud";
    vi.resetModules();
    const fetchWithUrl = await loadFetcher();
    await expect(fetchWithUrl("")).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it("returns preview data on a successful query", async () => {
    process.env.NEXT_PUBLIC_CONVEX_URL = "https://example.convex.cloud";
    const preview = {
      poolName: "Sunday Best",
      poolType: "survivor" as const,
      startWeek: 1,
    };
    queryMock.mockResolvedValue(preview);
    const fetchInviteSharePreview = await loadFetcher();
    await expect(fetchInviteSharePreview("abc")).resolves.toEqual(preview);
    expect(queryMock).toHaveBeenCalledOnce();
  });

  it("returns null when the Convex query throws", async () => {
    process.env.NEXT_PUBLIC_CONVEX_URL = "https://example.convex.cloud";
    queryMock.mockRejectedValue(new Error("network"));
    const fetchInviteSharePreview = await loadFetcher();
    await expect(fetchInviteSharePreview("abc")).resolves.toBeNull();
  });

  it("returns null when the query exceeds the share-preview timeout", async () => {
    vi.useFakeTimers();
    process.env.NEXT_PUBLIC_CONVEX_URL = "https://example.convex.cloud";
    queryMock.mockImplementation(
      () =>
        new Promise(() => {
          /* never settles */
        }),
    );
    const fetchInviteSharePreview = await loadFetcher();
    const pending = fetchInviteSharePreview("abc");
    await vi.advanceTimersByTimeAsync(400);
    await expect(pending).resolves.toBeNull();
  });
});