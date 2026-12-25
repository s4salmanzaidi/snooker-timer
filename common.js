const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Live venue settings. Starts from config.js defaults; Store replaces it with the saved settings.
const VENUE = JSON.parse(JSON.stringify({
  locale: "en-IN", paymentMethods: ["Cash", "UPI"], nextTableId: 1, menu: [], ...CONFIG, firebase: undefined,
}));
const money = (n) => VENUE.currency + Number(n || 0).toLocaleString(VENUE.locale || "en-IN");
const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((v) => String(v).padStart(2, "0")).join(":");
};
const hm = (mins) => (mins >= 60 ? Math.floor(mins / 60) + " h " : "") + (mins % 60) + " min";
const timeOf = (ms) => new Date(ms).toLocaleTimeString(VENUE.locale || "en-IN", { hour: "numeric", minute: "2-digit" });
