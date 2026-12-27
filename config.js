// ====== FIRST-RUN DEFAULTS + FIREBASE KEYS ======
// Venue details (name, currency, tables, rates, payment methods) are edited inside the app:
// Owner dashboard > Settings. The values below are only used until you save your own settings.
const CONFIG = {
  shopName: "My Snooker Club",
  // Printed on every bill. Edit them in Settings too.
  billName: "ROYAL POOL CLUB & GAME ZONE",
  address: "Transport nagar, Indore",
  phone: "",
  billFooter: "Thank you! Visit again.",
  currency: "₹",
  locale: "en-IN",                  // number/time format, e.g. en-US, en-GB
  paymentMethods: ["Cash", "UPI"],  // buttons shown when taking payment

  // One line per table. "id" is used in the QR link (table.html?t=1).
  // Never change an id after you have printed its QR code.
  tables: [
    { id: "1", name: "Table 1", game: "Snooker", ratePerHour: 200 },
    { id: "2", name: "Table 2", game: "Snooker", ratePerHour: 200 },
    { id: "3", name: "Table 3", game: "Pool", ratePerHour: 100 },
    { id: "4", name: "Table 4", game: "Pool", ratePerHour: 100 },
  ],

  // Quick items the owner can add to a player's bill with one tap (editable in Settings).
  menu: [
    { name: "Cold drink", price: 40 },
    { name: "Water bottle", price: 20 },
    { name: "Chips", price: 20 },
    { name: "Chocolate", price: 30 },
  ],

  nextTableId: 5, // internal counter so a deleted table's QR id is never reused

  // Billing: 1 = charge per minute. 15 = round up to the next 15 minutes. 30 = next 30 minutes.
  billingBlockMinutes: 1,

  // Leave empty to run in DEMO MODE (data stays in one browser, good for testing).
  // Paste your Firebase web-app keys here to go live (see SETUP.md).
  firebase: {
    apiKey: "AIzaSyBtVgea5GuWR6wgPsHY5FSlDNAfm9TE8gY",
    authDomain: "royal-snooker-fc449.firebaseapp.com",
    projectId: "royal-snooker-fc449",
    appId: "1:598987800775:web:33566670e82e244672bee2",
  },
};
