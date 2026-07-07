// Shared by NbaScoresPage.jsx and PredictionsPage.jsx — a game's raw
// `status` field from the backend is either "Final"/"Final ..." (post),
// an in-progress clock string like "5:23" (live), or an ISO tipoff
// datetime (pre-game/scheduled).
export function statusInfo(game) {
  const status = game.status;
  if (status === "Final" || status?.startsWith("Final")) {
    return { label: "Final", className: "final" };
  }
  if (status && status.includes(":") && !status.includes("T")) {
    return { label: `Q${game.period} · ${status}`, className: "live" };
  }
  const tipoff = new Date(status);
  if (!isNaN(tipoff)) {
    return {
      label: tipoff.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
      className: "scheduled",
    };
  }
  return { label: status || "Scheduled", className: "scheduled" };
}
