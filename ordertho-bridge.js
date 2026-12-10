// ordertho-bridge.js — Shared Real-time Engine for all 13 Ordertho Apps
(function (global) {
  const firebaseConfig = {
    apiKey: "AIzaSyAziygmx13jI64yhDNwCoZ-NH1syFkaU2o",
    authDomain: "ordertho-b60f5.firebaseapp.com",
    projectId: "ordertho-b60f5",
    storageBucket: "ordertho-b60f5.firebasestorage.app",
    messagingSenderId: "452885175704",
    appId: "1:452885175704:web:120e02b8804ba286f05fed",
    measurementId: "G-ZJY6GYM9QE"
  };

  const LOCAL_KEY = "ordertho_shared_db_v1";
  const channel = ("BroadcastChannel" in window) ? new BroadcastChannel("ordertho_realtime_v1") : null;

  let db = null;
  let firestoreReady = false;
  const listeners = { orders: [], riders: [], tickets: [], catalog: [] };

  // Init Firebase Compat safely (avoid duplicate app error)
  function initFirebase() {
    if (typeof firebase === "undefined") return;
    try {
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
      if (typeof firebase.firestore === "function") {
        db = firebase.firestore(app);
        firestoreReady = true;
        attachFirestoreListeners();
        console.log("[OrderthoBridge] Connected to Firestore:", firebaseConfig.projectId);
      }
    } catch (e) {
      console.warn("[OrderthoBridge] Firestore init fallback to local:", e.message);
    }
  }

  // Local store helpers (instant cross-tab sync fallback)
  function readLocal() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_KEY)) || { orders: [], riders: [], tickets: [], catalog: [] };
    } catch (_) {
      return { orders: [], riders: [], tickets: [], catalog: [] };
    }
  }

  function writeLocal(col, list) {
    const data = readLocal();
    data[col] = list;
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
    if (channel) channel.postMessage({ col, list });
  }

  function notify(col, list) {
    (listeners[col] || []).forEach(fn => {
      try { fn(list); } catch (e) { console.error(e); }
    });
  }

  if (channel) {
    channel.onmessage = (e) => {
      if (e.data && e.data.col) notify(e.data.col, e.data.list);
    };
  }
  window.addEventListener("storage", (e) => {
    if (e.key === LOCAL_KEY && e.newValue) {
      const data = JSON.parse(e.newValue);
      Object.keys(listeners).forEach(col => notify(col, data[col] || []));
    }
  });

  // Firestore real-time listeners
  function attachFirestoreListeners() {
    if (!db) return;

    db.collection("orders").orderBy("createdAt", "desc").limit(100)
      .onSnapshot((snap) => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        writeLocal("orders", list);
        notify("orders", list);
      }, (err) => console.warn("[Bridge] orders snapshot:", err.code));

    db.collection("riders").limit(100)
      .onSnapshot((snap) => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        writeLocal("riders", list);
        notify("riders", list);
      }, (err) => console.warn("[Bridge] riders snapshot:", err.code));

    db.collection("supportTickets").limit(100)
      .onSnapshot((snap) => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        writeLocal("tickets", list);
        notify("tickets", list);
      }, (err) => console.warn("[Bridge] tickets snapshot:", err.code));
  }

  // Upsert helper
  async function upsert(col, id, docData) {
    const local = readLocal();
    const list = local[col] || [];
    const idx = list.findIndex(x => x.id === id);
    const merged = { ...(idx >= 0 ? list[idx] : {}), ...docData, id, updatedAt: Date.now() };
    if (idx >= 0) list[idx] = merged; else list.unshift(merged);
    writeLocal(col, list);
    notify(col, list);

    if (firestoreReady && db) {
      try {
        await db.collection(col).doc(String(id)).set(merged, { merge: true });
      } catch (err) {
        console.warn(`[Bridge] Firestore write failed (${col}/${id}):`, err.message);
      }
    }
    return merged;
  }

  // Public API
  global.OrderthoBridge = {
    init: initFirebase,

    // --- ORDERS ---
    async placeOrder(order) {
      const id = order.id || ("ORD-" + Date.now().toString().slice(-6));
      return upsert("orders", id, {
        ...order,
        id,
        status: order.status || "new",
        createdAt: order.createdAt || Date.now(),
        zone: order.zone || "HSR Layout"
      });
    },

    async updateOrder(orderId, patch) {
      return upsert("orders", orderId, patch);
    },

    subscribeOrders(cb) {
      listeners.orders.push(cb);
      cb(readLocal().orders || []);
      return () => { listeners.orders = listeners.orders.filter(f => f !== cb); };
    },

    // --- RIDERS ---
    async saveRider(rider) {
      const id = rider.id || ("RDR-" + Date.now().toString().slice(-5));
      return upsert("riders", id, { ...rider, id });
    },

    subscribeRiders(cb) {
      listeners.riders.push(cb);
      cb(readLocal().riders || []);
    },

    // --- SUPPORT TICKETS ---
    async saveTicket(ticket) {
      const id = ticket.id || ("T-" + Date.now().toString().slice(-5));
      return upsert("supportTickets", id, { ...ticket, id });
    },

    subscribeTickets(cb) {
      listeners.tickets.push(cb);
      cb(readLocal().tickets || []);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initFirebase);
  } else {
    initFirebase();
  }
})(window);
