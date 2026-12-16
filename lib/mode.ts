export const demoMode = () => (process.env.JUDGE_MODE ?? "demo") === "demo";
export const judgeEnabled = () =>
  process.env.JUDGE_MODE === "judge0" &&
  process.env.JUDGE_ENABLED === "true" &&
  process.env.JUDGE_ISOLATION_VERIFIED === "true";
