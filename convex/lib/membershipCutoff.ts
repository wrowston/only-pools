/**
 * Membership admission closes at the scheduled kickoff of the earliest
 * Start Week game. Once latched, a reschedule never reopens admission.
 */

export function earliestStartWeekKickoffMs(
  games: Array<{ scheduledKickoffMs: number }>,
): number | null {
  if (games.length === 0) return null;
  return Math.min(...games.map((g) => g.scheduledKickoffMs));
}

/**
 * Earliest Game Kickoff Lock latch among Start Week games, if any.
 * Schedule sync sets kickoffLockReachedAtMs when a reached kickoff moves;
 * admission must honor that even when pool.admissionClosedAtMs was never
 * written (no refuse attempt between kickoff and the postpone).
 */
export function earliestKickoffLockReachedAtMs(
  games: Array<{ kickoffLockReachedAtMs?: number | null }>,
): number | null {
  let earliest: number | null = null;
  for (const game of games) {
    const reached = game.kickoffLockReachedAtMs;
    if (reached == null) continue;
    if (earliest === null || reached < earliest) {
      earliest = reached;
    }
  }
  return earliest;
}

/**
 * Returns the latch timestamp when admission should close, or null if still open.
 * Prefer an already-latched admissionClosedAtMs over a rescheduled kickoff.
 * A Start Week game whose Game Kickoff Lock already latched also closes
 * admission permanently (CONTEXT: reschedule never reopens admission).
 */
export function resolveAdmissionClosedAtMs(args: {
  nowMs: number;
  admissionClosedAtMs: number | undefined;
  earliestKickoffMs: number | null;
  /** Sticky signal from any Start Week game with kickoffLockReachedAtMs. */
  kickoffLockReachedAtMs?: number | null;
}): number | null {
  if (args.admissionClosedAtMs !== undefined) {
    return args.admissionClosedAtMs;
  }
  if (args.kickoffLockReachedAtMs != null) {
    return args.kickoffLockReachedAtMs;
  }
  if (
    args.earliestKickoffMs !== null &&
    args.earliestKickoffMs <= args.nowMs
  ) {
    return args.earliestKickoffMs;
  }
  return null;
}

export function isAdmissionClosed(args: {
  nowMs: number;
  admissionClosedAtMs: number | undefined;
  earliestKickoffMs: number | null;
  kickoffLockReachedAtMs?: number | null;
}): boolean {
  return resolveAdmissionClosedAtMs(args) !== null;
}
