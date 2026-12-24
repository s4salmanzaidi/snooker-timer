// All data access lives here: demo mode (this browser only) or Firebase (live).
const Store = (() => {
  const demo = !(CONFIG.firebase && CONFIG.firebase.apiKey);
  const tableConfig = (id) => VENUE.tables.find((t) => t.id === id);

  // Money rule: minutes played (at least 1) -> rounded up to billing block -> x rate per minute.
  function calcBill(startedAt, endedAt, ratePerHour) {
    const played = Math.max(1, Math.ceil((endedAt - startedAt) / 60000));
    const block = VENUE.billingBlockMinutes || 1;
    const billed = Math.ceil(played / block) * block;
    return { minutes: played, billedMinutes: billed, amount: Math.round((billed * ratePerHour) / 60) };
  }

  let be;
  if (demo) {
    const listeners = new Set();
    const emit = () => listeners.forEach((f) => f());
    window.addEventListener("storage", emit); // other tabs of the same browser
    const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
    const save = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); emit(); };
    be = {
      onTables(cb) {
        const f = () => {
          const saved = load("cue_tables", {});
          const o = {};
          VENUE.tables.forEach((t) => (o[t.id] = saved[t.id] || { status: "idle" }));
          cb(o);
        };
        listeners.add(f); f();
        return () => listeners.delete(f);
      },
      async patch(id, fields) { const s = load("cue_tables", {}); s[id] = { ...(s[id] || { status: "idle" }), ...fields }; save("cue_tables", s); },
      async set(id, fields) { const s = load("cue_tables", {}); s[id] = fields; save("cue_tables", s); },
      async addSession(x) { const l = load("cue_sessions", []); l.push(x); save("cue_sessions", l); },
      onSessions(since, cb) {
        const f = () => cb(load("cue_sessions", []).filter((s) => s.paidAt >= since));
        listeners.add(f); f();
        return () => listeners.delete(f);
      },
      onSettings(cb) {
        const f = () => cb(load("cue_settings", null));
        listeners.add(f); f();
        return () => listeners.delete(f);
      },
      async saveSettings(v) { save("cue_settings", v); },
      onAuth(cb) { cb({ email: "demo" }); },
      async login() {}, async logout() {}, async ensureTables() {},
    };
  } else {
    firebase.initializeApp(CONFIG.firebase);
    const db = firebase.firestore();
    const auth = firebase.auth();
    be = {
      onTables(cb) {
        return db.collection("tables").onSnapshot(
          (snap) => { const o = {}; snap.forEach((d) => (o[d.id] = d.data())); cb(o); },
          (err) => cb(null, err)
        );
      },
      patch: (id, f) => db.collection("tables").doc(id).update(f),
      set: (id, f) => db.collection("tables").doc(id).set(f),
      addSession: (x) => db.collection("sessions").add(x),
      onSessions(since, cb) {
        return db.collection("sessions").where("paidAt", ">=", since).onSnapshot((s) => cb(s.docs.map((d) => d.data())));
      },
      onSettings(cb) {
        return db.collection("settings").doc("venue").onSnapshot(
          (d) => cb(d.exists ? d.data() : null),
          () => cb(null)
        );
      },
      saveSettings: (v) => db.collection("settings").doc("venue").set(v),
      onAuth: (cb) => auth.onAuthStateChanged(cb),
      login: (email, pw) => auth.signInWithEmailAndPassword(email, pw),
      logout: () => auth.signOut(),
      async ensureTables() { // owner only: create any missing table record
        for (const t of VENUE.tables) {
          const ref = db.collection("tables").doc(t.id);
          const snap = await ref.get();
          if (!snap.exists) await ref.set({ status: "idle" });
        }
      },
    };
  }

  // Merge saved settings over the config.js defaults and keep VENUE up to date.
  function onSettings(cb) {
    return be.onSettings((saved) => {
      if (saved) Object.assign(VENUE, saved);
      cb(VENUE, !!saved);
    });
  }

  async function saveSettings(v) {
    await be.saveSettings(v);
    Object.assign(VENUE, v);
    await be.ensureTables();
  }

  return {
    demo, calcBill, tableConfig, onSettings, saveSettings,
    onTables: be.onTables, onSessions: be.onSessions, onAuth: be.onAuth,
    login: be.login, logout: be.logout, ensureTables: be.ensureTables,

    // customer
    requestStart: (id, name) =>
      be.patch(id, { status: "requested", customerName: (name || "").trim().slice(0, 30), requestedAt: Date.now() }),

    // owner
    approve: (id) => be.patch(id, { status: "running", startedAt: Date.now(), ratePerHour: tableConfig(id).ratePerHour }),
    reject: (id) => be.set(id, { status: "idle" }),
    stop(id, t) {
      const now = Date.now();
      const b = calcBill(t.startedAt, now, t.ratePerHour);
      return be.patch(id, { status: "stopped", endedAt: now, minutes: b.minutes, billedMinutes: b.billedMinutes, amount: b.amount });
    },
    async markPaid(id, t, method) {
      await be.addSession({
        tableId: id, tableName: tableConfig(id).name, customerName: t.customerName || "",
        startedAt: t.startedAt, endedAt: t.endedAt, minutes: t.minutes, ratePerHour: t.ratePerHour,
        amount: t.amount, method, paidAt: Date.now(),
      });
      return be.set(id, { status: "idle" });
    },
  };
})();
