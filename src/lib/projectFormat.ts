export const runtime = (seconds: number) => {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  return h ? h + " h " + m + " min" : m ? m + " min" + (s ? " " + s + " s" : "") : s + " s";
};
export const dollars = (cents: number) => "$" + (cents / 100).toFixed(2);
export const PLAN_KEY = "7stories.pendingFilmPlan";
