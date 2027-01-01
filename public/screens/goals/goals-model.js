// The arithmetic of the goals, in whole currency units. Pure.

// A goal whose category or account is missing in Actual comes without an amount, and is
// left out rather than shown at nothing.
export const known = (goals) => (goals || []).filter(g => g.funded !== null && g.target > 0);

export const shareOf = (g) => Math.min(1, g.funded / g.target);

// { met, toGo }: how many are reached, and what the others still need.
export const summary = (goals) => ({
  met: goals.filter(g => shareOf(g) >= 1).length,
  toGo: goals.reduce((sum, g) => sum + Math.max(0, g.target - g.funded), 0),
});
