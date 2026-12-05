// Turns the risk level from the backend into a style name and a title people can read
export function riskInfo(level: string): { css: string; title: string } {
  if (level === "high") {
    return { css: "high", title: "High risk" };
  }
  if (level === "medium") {
    return { css: "medium", title: "Some warning signs" };
  }
  if (level === "low") {
    return { css: "low", title: "Few warning signs" };
  }
  return { css: "uncertain", title: "We could not tell" };
}