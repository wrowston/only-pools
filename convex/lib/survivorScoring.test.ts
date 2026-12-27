import { describe, expect, it } from "vitest";
import {
  buildSurvivorWeekFingerprint,
  decideSurvivorTerminalOutcome,
  resolveSurvivorPickOutcome,
} from "./survivorScoring";

describe("resolveSurvivorPickOutcome (scenario 32)", () => {
  const verifiedWin = {
    gameId: "g1",
    homeTeamId: "kc",
    awayTeamId: "buf",
    resultAuthority: "verified",
    homeScore: 27,
    awayScore: 24,
    verifiedStatus: "FT",
  };

  it("keeps Alive on verified win", () => {
    expect(
      resolveSurvivorPickOutcome({
        pick: {
          participantId: "p1",
          week: 1,
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
          provisional: false,
        },
        game: verifiedWin,
        weekFullyLocked: true,
      }),
    ).toBe("win");
  });

  it("eliminates on verified loss", () => {
    expect(
      resolveSurvivorPickOutcome({
        pick: {
          participantId: "p1",
          week: 1,
          nflTeamId: "buf",
          gameId: "g1",
          provenance: "authored",
          provisional: false,
        },
        game: verifiedWin,
        weekFullyLocked: true,
      }),
    ).toBe("loss");
  });

  it("eliminates on verified tie", () => {
    expect(
      resolveSurvivorPickOutcome({
        pick: {
          participantId: "p1",
          week: 1,
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
          provisional: false,
        },
        game: {
          ...verifiedWin,
          homeScore: 17,
          awayScore: 17,
        },
        weekFullyLocked: true,
      }),
    ).toBe("tie");
  });

  it("eliminates on missing required pick when week is fully locked", () => {
    expect(
      resolveSurvivorPickOutcome({
        pick: {
          participantId: "p1",
          week: 1,
          provenance: "omission",
          provisional: false,
        },
        game: null,
        weekFullyLocked: true,
      }),
    ).toBe("missing_pick");
  });

  it("never treats provisional authority as official", () => {
    expect(
      resolveSurvivorPickOutcome({
        pick: {
          participantId: "p1",
          week: 1,
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
          provisional: false,
        },
        game: {
          ...verifiedWin,
          resultAuthority: "projected",
        },
        weekFullyLocked: true,
      }),
    ).toBe("pending");
  });

  it("awards No-Contest Advance on post-lock verified cancellation (scenario 26)", () => {
    expect(
      resolveSurvivorPickOutcome({
        pick: {
          participantId: "p1",
          week: 1,
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
          provisional: false,
          locked: true,
        },
        game: {
          ...verifiedWin,
          homeScore: 0,
          awayScore: 0,
          verifiedStatus: "CANC",
        },
        weekFullyLocked: true,
      }),
    ).toBe("no_contest_advance");
  });

  it("stays pending on pre-lock verified cancellation so pick can be replaced (scenario 26)", () => {
    expect(
      resolveSurvivorPickOutcome({
        pick: {
          participantId: "p1",
          week: 1,
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
          provisional: false,
          locked: false,
        },
        game: {
          ...verifiedWin,
          homeScore: 0,
          awayScore: 0,
          verifiedStatus: "CANC",
        },
        weekFullyLocked: false,
      }),
    ).toBe("pending");
  });

  it("keeps a pre-lock cancellation invalidation pending until replacement closes", () => {
    const pick = {
      participantId: "p1",
      week: 2,
      nflTeamId: "kc",
      gameId: "g1",
      provenance: "authored" as const,
      provisional: true,
      invalidated: true,
      invalidationReason: "pre_lock_cancellation" as const,
      locked: false,
    };
    expect(
      resolveSurvivorPickOutcome({
        pick,
        game: null,
        weekFullyLocked: false,
      }),
    ).toBe("pending");
    expect(
      resolveSurvivorPickOutcome({
        pick,
        game: null,
        weekFullyLocked: true,
      }),
    ).toBe("missing_pick");
    expect(
      resolveSurvivorPickOutcome({
        pick,
        game: {
          gameId: "g1",
          homeTeamId: "kc",
          awayTeamId: "buf",
          resultAuthority: "verified",
          homeScore: 0,
          awayScore: 0,
          verifiedStatus: "CANC",
        },
        weekFullyLocked: false,
      }),
    ).toBe("pending");
  });

  it("scores a pre-lock cancellation once a Corrected Result replaces CANC", () => {
    const pick = {
      participantId: "p1",
      week: 1,
      nflTeamId: "kc",
      gameId: "g1",
      provenance: "authored" as const,
      provisional: false,
      invalidated: true,
      invalidationReason: "pre_lock_cancellation" as const,
      locked: true,
    };
    expect(
      resolveSurvivorPickOutcome({
        pick,
        game: {
          gameId: "g1",
          homeTeamId: "kc",
          awayTeamId: "buf",
          resultAuthority: "verified",
          homeScore: 27,
          awayScore: 24,
          verifiedStatus: "FT",
        },
        weekFullyLocked: true,
      }),
    ).toBe("win");
    expect(
      resolveSurvivorPickOutcome({
        pick,
        game: {
          gameId: "g1",
          homeTeamId: "kc",
          awayTeamId: "buf",
          resultAuthority: "verified",
          homeScore: 17,
          awayScore: 24,
          verifiedStatus: "FT",
        },
        weekFullyLocked: true,
      }),
    ).toBe("loss");
  });

  it("keeps earlier-elimination invalidations out of active scoring", () => {
    expect(
      resolveSurvivorPickOutcome({
        pick: {
          participantId: "p1",
          week: 2,
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
          provisional: true,
          invalidated: true,
          invalidationReason: "earlier_elimination",
          locked: false,
        },
        game: null,
        weekFullyLocked: true,
      }),
    ).toBe("invalidated");
  });
});

describe("decideSurvivorTerminalOutcome (scenario 34)", () => {
  it("names sole Alive as Winner after a settled week", () => {
    expect(
      decideSurvivorTerminalOutcome({
        week: 3,
        finalWeek: 18,
        weekSettled: true,
        enteredAliveIds: ["a", "b"],
        afterWeek: [
          { participantId: "a", eligibility: "alive" },
          { participantId: "b", eligibility: "eliminated" },
        ],
      }),
    ).toEqual({ kind: "sole_winner", winnerParticipantId: "a" });
  });

  it("names joint winners when every Alive entrant is eliminated", () => {
    expect(
      decideSurvivorTerminalOutcome({
        week: 2,
        finalWeek: 18,
        weekSettled: true,
        enteredAliveIds: ["a", "b"],
        afterWeek: [
          { participantId: "a", eligibility: "eliminated" },
          { participantId: "b", eligibility: "eliminated" },
        ],
      }),
    ).toEqual({
      kind: "joint_winners",
      winnerParticipantIds: ["a", "b"],
    });
  });

  it("names joint winners when multiple Alive remain after final week", () => {
    expect(
      decideSurvivorTerminalOutcome({
        week: 18,
        finalWeek: 18,
        weekSettled: true,
        enteredAliveIds: ["a", "b", "c"],
        afterWeek: [
          { participantId: "a", eligibility: "alive" },
          { participantId: "b", eligibility: "alive" },
          { participantId: "c", eligibility: "eliminated" },
        ],
      }),
    ).toEqual({
      kind: "joint_winners",
      winnerParticipantIds: ["a", "b"],
    });
  });

  it("does not crown winners from an unsettled week", () => {
    expect(
      decideSurvivorTerminalOutcome({
        week: 1,
        finalWeek: 18,
        weekSettled: false,
        enteredAliveIds: ["a"],
        afterWeek: [{ participantId: "a", eligibility: "alive" }],
      }),
    ).toEqual({ kind: "none" });
  });
});

describe("survivor scoring fingerprint idempotency", () => {
  it("is stable for identical authoritative inputs", () => {
    const args = {
      poolId: "pool1",
      week: 1,
      priorEligibility: [
        { participantId: "b", eligibility: "alive" },
        { participantId: "a", eligibility: "alive" },
      ],
      picks: [
        {
          participantId: "b",
          nflTeamId: "buf",
          gameId: "g1",
          provenance: "authored",
        },
        {
          participantId: "a",
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
        },
      ],
      verifiedGames: [
        { gameId: "g1", homeScore: 27, awayScore: 24, status: "FT" },
      ],
      weekFullyLocked: true,
    };
    expect(buildSurvivorWeekFingerprint(args)).toBe(
      buildSurvivorWeekFingerprint({
        ...args,
        priorEligibility: [...args.priorEligibility].reverse(),
        picks: [...args.picks].reverse(),
      }),
    );
  });

  it("changes when a Verified Result score changes", () => {
    const base = {
      poolId: "pool1",
      week: 1,
      priorEligibility: [{ participantId: "a", eligibility: "alive" }],
      picks: [
        {
          participantId: "a",
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
        },
      ],
      verifiedGames: [
        { gameId: "g1", homeScore: 27, awayScore: 24, status: "FT" },
      ],
      weekFullyLocked: true,
    };
    const changed = {
      ...base,
      verifiedGames: [
        { gameId: "g1", homeScore: 20, awayScore: 24, status: "FT" },
      ],
    };
    expect(buildSurvivorWeekFingerprint(base)).not.toBe(
      buildSurvivorWeekFingerprint(changed),
    );
  });

  it("changes when invalidation provenance changes", () => {
    const base = {
      poolId: "pool1",
      week: 2,
      priorEligibility: [{ participantId: "a", eligibility: "alive" }],
      picks: [
        {
          participantId: "a",
          nflTeamId: "kc",
          gameId: "g1",
          provenance: "authored",
          invalidated: true,
          invalidationReason: "earlier_elimination" as const,
        },
      ],
      verifiedGames: [],
      weekFullyLocked: false,
    };
    expect(buildSurvivorWeekFingerprint(base)).not.toBe(
      buildSurvivorWeekFingerprint({
        ...base,
        picks: [
          {
            ...base.picks[0]!,
            invalidationReason: "pre_lock_cancellation",
          },
        ],
      }),
    );
  });
});
