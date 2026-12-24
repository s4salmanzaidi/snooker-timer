// ====== EDIT THIS FILE TO MATCH YOUR CLUB ======
const CONFIG = {
  shopName: "My Snooker Club",
  currency: "₹",

  // One line per table. "id" is used in the QR link (table.html?t=1).
  // Never change an id after you have printed its QR code.
  tables: [
    { id: "1", name: "Table 1", ratePerHour: 200 },
    { id: "2", name: "Table 2", ratePerHour: 200 },
    { id: "3", name: "Table 3", ratePerHour: 100 },
    { id: "4", name: "Table 4", ratePerHour: 100 },
  ],

  // Billing: 1 = charge per minute. 15 = round up to the next 15 minutes. 30 = next 30 minutes.
  billingBlockMinutes: 1,

  // Leave empty to run in DEMO MODE (data stays in one browser, good for testing).
  // Paste your Firebase web-app keys here to go live (see SETUP.md).
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    appId: "",
  },
};
