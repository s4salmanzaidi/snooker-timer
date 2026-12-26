// All data access lives here: demo mode (this browser only) or Firebase (live).
const Store = (() => {
  // Demo mode (data stays in this browser) when there are no Firebase keys, and also on localhost
// so local testing never touches the live database. Add ?live=1 on localhost to use the real one.
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const wantLive = new URLSearchParams(location.search).get("live") === "1";
  const demo = !(CONFIG.firebase && CONFIG.firebase.apiKey) || (local && !wantLive);
  const tableConfig = (id) => VENUE.tables.find((t) => t.id === id);

  // ---- Billing: fair split by time present ----
  // Each stretch of table time is shared equally by the players in the game during that stretch.
  // A player who joins late or leaves early therefore pays less. Returns minutes (fractional).
  function shareMinutes(players, pid, now) {
    const me = players.find((p) => p.id === pid);
    if (!me) return 0;
    const s = me.joinedAt, e = me.leftAt || now;
    if (e <= s) return 0;
    const cuts = new Set([s, e]);
    players.forEach((p) => {
      const a = p.joinedAt, b = p.leftAt || now;
      if (a > s && a < e) cuts.add(a);
      if (b > s && b < e) cuts.add(b);
    });
    const pts = [...cuts].sort((x, y) => x - y);
    let ms = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const mid = (pts[i] + pts[i + 1]) / 2;
      const n = players.filter((p) => p.joinedAt <= mid && (p.leftAt || now) > mid).length || 1;
      ms += (pts[i + 1] - pts[i]) / n;
    }
    return ms / 60000;
  }

  // Money rule: minutes (at least 1) -> rounded up to the billing block -> x rate per minute.
  function playerBill(players, pid, now, ratePerHour) {
    const played = Math.max(1, Math.ceil(shareMinutes(players, pid, now) - 1e-9));
    const block = VENUE.billingBlockMinutes || 1;
    const billed = Math.ceil(played / block) * block;
    return { minutes: played, billedMinutes: billed, amount: Math.round((billed * ratePerHour) / 60) };
  }

  // Items (food, drinks...) the owner adds to one player's bill. Stored on the player record.
  const itemsTotal = (p) => ((p && p.items) || []).reduce((a, i) => a + i.price * i.qty, 0);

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
      async countSessions() { return load("cue_sessions", []).length; },
      async oldSessions(cutoff, max) {
        return load("cue_sessions", []).filter((x) => x.paidAt < cutoff).sort((a, b) => a.paidAt - b.paidAt).slice(0, max).map((x) => ({ _id: String(x.paidAt), ...x }));
      },
      async removeSessions(rows) {
        const gone = new Set(rows.map((r) => r._id));
        save("cue_sessions", load("cue_sessions", []).filter((x) => !gone.has(String(x.paidAt))));
        return rows.length;
      },
      async getSessions(from, to) {
        return load("cue_sessions", []).filter((x) => x.paidAt >= from && x.paidAt < to).sort((a, b) => b.paidAt - a.paidAt);
      },
      onDay(cb) {
        const f = () => cb(load("cue_day", null));
        listeners.add(f); f();
        return () => listeners.delete(f);
      },
      async setDay(startedAt) { save("cue_day", { startedAt }); },
      onPlayers(tid, cb) {
        const f = () => cb(Object.entries(load("cue_players", {})[tid] || {}).map(([id, p]) => ({ id, ...p })));
        listeners.add(f); f();
        return () => listeners.delete(f);
      },
      async createPlayer(tid, pid, fields) { return this.setPlayer(tid, pid, fields); },
      async setPlayer(tid, pid, fields) { const s = load("cue_players", {}); s[tid] = s[tid] || {}; s[tid][pid] = { ...(s[tid][pid] || {}), ...fields }; save("cue_players", s); },
      async clearPlayers(tid) { const s = load("cue_players", {}); delete s[tid]; save("cue_players", s); },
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
      async countSessions() {
        try { return (await db.collection("sessions").count().get()).data().count; } catch (e) { return null; }
      },
      async oldSessions(cutoff, max) {
        const snap = await db.collection("sessions").where("paidAt", "<", cutoff).orderBy("paidAt", "asc").limit(max).get();
        return snap.docs.map((d) => ({ _id: d.id, ...d.data() }));
      },
      async removeSessions(rows) { // Firestore allows 500 changes per batch
        for (let i = 0; i < rows.length; i += 450) {
          const batch = db.batch();
          rows.slice(i, i + 450).forEach((r) => batch.delete(db.collection("sessions").doc(r._id)));
          await batch.commit();
        }
        return rows.length;
      },
      async getSessions(from, to) {
        const snap = await db.collection("sessions").where("paidAt", ">=", from).where("paidAt", "<", to).orderBy("paidAt", "desc").get();
        return snap.docs.map((d) => d.data());
      },
      onDay(cb) {
        return db.collection("settings").doc("day").onSnapshot((d) => cb(d.exists ? d.data() : null), () => cb(null));
      },
      setDay: (startedAt) => db.collection("settings").doc("day").set({ startedAt }),
      onPlayers(tid, cb) {
        return db.collection("tables").doc(tid).collection("players").onSnapshot(
          (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          () => cb([])
        );
      },
      setPlayer: (tid, pid, f) => db.collection("tables").doc(tid).collection("players").doc(pid).set(f, { merge: true }),
      // A plain create (no merge): this is the one write a customer's phone makes, and the security rules allow exactly that.
      createPlayer: (tid, pid, f) => db.collection("tables").doc(tid).collection("players").doc(pid).set(f),
      async clearPlayers(tid) {
        const snap = await db.collection("tables").doc(tid).collection("players").get();
        const batch = db.batch();
        snap.forEach((d) => batch.delete(d.ref));
        await batch.commit();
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
    demo, playerBill, shareMinutes, itemsTotal, tableConfig, onSettings, saveSettings,
    onTables: be.onTables, onSessions: be.onSessions, onAuth: be.onAuth, onPlayers: be.onPlayers,
    login: be.login, logout: be.logout, ensureTables: be.ensureTables,

    // customer: the first player asks the counter; everyone else joins a running table instantly
    requestStart: (id, name, pid) =>
      be.patch(id, { status: "requested", customerName: (name || "").trim().slice(0, 30), requestedAt: Date.now(), requesterId: pid }),
    joinTable: (id, pid, name) => be.createPlayer(id, pid, { name: (name || "").trim().slice(0, 30), joinedAt: Date.now() }),

    // owner
    async approve(id, t) {
      const now = Date.now();
      // create the first player before the table goes "running" so their phone never sees a "join" screen
      await be.setPlayer(id, t.requesterId || "p" + now, { name: t.customerName || "Guest", joinedAt: now });
      return be.patch(id, { status: "running", startedAt: now, ratePerHour: tableConfig(id).ratePerHour });
    },
    async reject(id) { await be.clearPlayers(id); return be.set(id, { status: "idle" }); },
    resetTable: async (id) => { await be.clearPlayers(id); return be.set(id, { status: "idle" }); },

    // end one or more players' games; their bill is fixed now. When nobody is left, the table stops.
    async stopPlayers(id, t, players, pids) {
      const now = Date.now();
      const sim = players.map((p) => (pids.includes(p.id) && !p.leftAt ? { ...p, leftAt: now } : p));
      for (const pid of pids) {
        const p = players.find((x) => x.id === pid);
        if (!p || p.leftAt) continue;
        const b = playerBill(sim, pid, now, t.ratePerHour);
        await be.setPlayer(id, pid, { leftAt: now, minutes: b.minutes, billedMinutes: b.billedMinutes, amount: b.amount });
      }
      if (!sim.some((p) => !p.leftAt)) await be.patch(id, { status: "stopped", endedAt: now });
    },

    // Payment history: every paid bill in a time range, newest first (owner only).
    getSessions: (from, to) => be.getSessions(from, to),

    // Free up space: payment records are the only data that grows over time.
    countSessions: () => be.countSessions(),
    oldSessions: (cutoff, max) => be.oldSessions(cutoff, max),
    removeSessions: (rows) => be.removeSessions(rows),

    // The "day" the summary counts from. It is saved in the database (survives sign-out, works on
    // every device) and only changes when the owner starts a new day.
    onDayStart: (cb) => be.onDay((d) => cb(d && d.startedAt ? d.startedAt : null)),
    startNewDay: (ms) => be.setDay(ms || Date.now()),

    // replace a player's item list (owner only, until they have paid)
    setItems: (id, pid, items) => be.setPlayer(id, pid, { items }),

    // one player has paid: write their own record. When everybody has paid, the table is free again.
    async markPaid(id, t, players, pid, method) {
      const p = players.find((x) => x.id === pid);
      const now = Date.now();
      await be.addSession({
        tableId: id, tableName: tableConfig(id).name, customerName: p.name || "",
        startedAt: p.joinedAt, endedAt: p.leftAt, minutes: p.minutes, billedMinutes: p.billedMinutes,
        ratePerHour: t.ratePerHour, timeAmount: p.amount, itemsAmount: itemsTotal(p), items: p.items || [],
        amount: p.amount + itemsTotal(p), method, paidAt: now,
      });
      await be.setPlayer(id, pid, { paid: true, method, paidAt: now });
      if (t.status === "stopped" && !players.some((x) => x.id !== pid && !x.paid)) {
        await be.clearPlayers(id);
        await be.set(id, { status: "idle" });
      }
    },
  };
})();
