// ====== STORES + FIRST-RUN DEFAULTS ======
// One copy of the code serves every store. Each store has its own Firebase project (own database,
// owner login and web address); the web address decides which one is used.
// Venue details (name, currency, tables, rates, payment methods) are edited inside the app:
// Owner dashboard > Settings. The values below are only used until a store saves its own settings.

// One entry per store, keyed by its Firebase project id (the site is <project id>.web.app).
// ownerEmail is used by deploy.js to write that store's security rules.
const STORES = {
  "royal-snooker-fc449": {
    ownerEmail: "razahasan18@gmail.com",
    // Printed on every bill.
    billName: "ROYAL POOL CLUB & GAME ZONE",
    address: "Transport nagar, Indore",
    firebase: {
      apiKey: "AIzaSyBtVgea5GuWR6wgPsHY5FSlDNAfm9TE8gY",
      authDomain: "royal-snooker-fc449.firebaseapp.com",
      projectId: "royal-snooker-fc449",
      appId: "1:598987800775:web:33566670e82e244672bee2",
    },
  },
  "gamers-adda-1": {
    ownerEmail: "gamers_adda1@gmail.com",
    shopName: "Gamers Adda 1",
    billName: "GAMERS ADDA 1",
    firebase: {
      apiKey: "AIzaSyB7JqNef2Sg2j5nLtKXuh9gF7gvAfs_V6I",
      authDomain: "gamers-adda-1.firebaseapp.com",
      projectId: "gamers-adda-1",
      appId: "1:100469391426:web:c38b4efdd71b0000382ddb",
    },
  },
  "gamers-adda-2": {
    ownerEmail: "gamers_adda2@gmail.com",
    shopName: "Gamers Adda 2",
    billName: "GAMERS ADDA 2",
    firebase: {
      apiKey: "AIzaSyCdeFB5LwrbtsM25NFlt9tmQjKxjpEf8B0",
      authDomain: "gamers-adda-2.firebaseapp.com",
      projectId: "gamers-adda-2",
      appId: "1:660771118643:web:5eb591043e0959756acd46",
    },
  },
  "gamers-adda-3": {
    ownerEmail: "gamers_adda3@gmail.com",
    site: "gamers-adda-3-25703", // web address differs from the project id
    shopName: "Gamers Adda 3",
    billName: "GAMERS ADDA 3",
    firebase: {
      apiKey: "AIzaSyB4HPdCSNXA4ZzrNH7rgMutScEK4vjkBRw",
      authDomain: "gamers-adda-3-25703.firebaseapp.com",
      projectId: "gamers-adda-3",
      appId: "1:676401549973:web:54aec4ceb4d41f6882019c",
    },
  },
};

// Which store is this? On localhost add ?venue=<project id> (default: the first store).
const STORE_ID = (() => {
  if (typeof location === "undefined") return null; // deploy.js only needs the list
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))
    return new URLSearchParams(location.search).get("venue") || Object.keys(STORES)[0];
  const name = location.hostname.split(".")[0].split("--")[0]; // "--" marks a preview channel
  return Object.keys(STORES).find((id) => STORES[id].site === name) || name;
})();

const CONFIG = {
  shopName: "My Snooker Club",
  billName: "",
  address: "",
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

  // This store's values (name, address, Firebase keys). An unknown store has no keys: DEMO MODE.
  ...STORES[STORE_ID],
};
