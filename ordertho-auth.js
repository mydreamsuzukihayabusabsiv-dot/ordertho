(function () {
  const scriptEl = document.currentScript;
  const requiredRole = (scriptEl && scriptEl.getAttribute('data-role')) || 'admin';
  const allowSelfSignup = requiredRole === 'rider' || requiredRole === 'restaurant';

  // Full-screen lock overlay (page khulte hi sab hide kar dega)
  const overlay = document.createElement('div');
  overlay.id = 'ordertho-auth-gate';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#0f172a;display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;color:#0f172a';
  overlay.innerHTML = `
    <div style="width:100%;max-width:380px;background:#fff;border-radius:16px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.4)">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px">
        <div style="width:40px;height:40px;border-radius:10px;background:#16a34a;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px">O</div>
        <div>
          <div style="font-weight:700;font-size:16px">Ordertho Security</div>
          <div style="font-size:12px;color:#64748b">Panel Role: <b>${requiredRole.toUpperCase()}</b></div>
        </div>
      </div>
      <div id="oa-tabs" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;background:#f1f5f9;padding:4px;border-radius:10px;margin-bottom:14px;font-size:13px;font-weight:600">
        <button id="oa-t-in" type="button" style="padding:8px;border-radius:8px;border:none;background:#fff;color:#15803d;cursor:pointer">Sign In</button>
        <button id="oa-t-up" type="button" style="padding:8px;border-radius:8px;border:none;background:transparent;color:#64748b;cursor:pointer">${allowSelfSignup ? 'Sign Up' : 'Activate ID'}</button>
      </div>
      <div id="oa-name-wrap" style="display:none;margin-bottom:10px">
        <input id="oa-name" type="text" placeholder="Full Name / Outlet Name" style="width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;box-sizing:border-box">
      </div>
      <input id="oa-email" type="email" placeholder="Email Address" style="width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;margin-bottom:10px;box-sizing:border-box">
      <input id="oa-pass" type="password" placeholder="Password (min 6 chars)" style="width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;margin-bottom:10px;box-sizing:border-box">
      <div id="oa-msg" style="font-size:12px;color:#dc2626;margin-bottom:10px;min-height:16px"></div>
      <button id="oa-submit" type="button" style="width:100%;padding:12px;border:none;border-radius:10px;background:#16a34a;color:#fff;font-weight:700;font-size:14px;cursor:pointer">Sign In</button>
      <p style="font-size:11px;color:#64748b;margin-top:10px;text-align:center">${allowSelfSignup ? 'Naye Rider/Restaurant Sign Up karein (Super Admin approve karega)' : 'Invited staff "Activate ID" se apna password set karein'}</p>
    </div>`;

  const attachOverlay = () => { if (!document.getElementById('ordertho-auth-gate')) document.body.appendChild(overlay); };
  if (document.body) attachOverlay(); else document.addEventListener('DOMContentLoaded', attachOverlay);

  let mode = 'in';
  function setMode(m) {
    mode = m;
    overlay.querySelector('#oa-name-wrap').style.display = m === 'up' ? 'block' : 'none';
    overlay.querySelector('#oa-submit').textContent = m === 'in' ? 'Sign In' : (allowSelfSignup ? 'Create Account' : 'Set Password & Activate');
    overlay.querySelector('#oa-t-in').style.background = m === 'in' ? '#fff' : 'transparent';
    overlay.querySelector('#oa-t-in').style.color = m === 'in' ? '#15803d' : '#64748b';
    overlay.querySelector('#oa-t-up').style.background = m === 'up' ? '#fff' : 'transparent';
    overlay.querySelector('#oa-t-up').style.color = m === 'up' ? '#15803d' : '#64748b';
    overlay.querySelector('#oa-msg').textContent = '';
  }
  overlay.querySelector('#oa-t-in').onclick = () => setMode('in');
  overlay.querySelector('#oa-t-up').onclick = () => setMode('up');

  function ensureAuth(cb) {
    if (window.firebase && firebase.auth) return cb();
    const s = document.createElement('script');
    s.src = 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js';
    s.onload = cb;
    document.head.appendChild(s);
  }

  function addRoleBar(user, role) {
    if (document.getElementById('oa-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'oa-bar';
    bar.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:99999;display:flex;gap:6px;align-items:center;background:#0f172a;color:#fff;padding:6px 10px;border-radius:999px;font-size:11px;box-shadow:0 8px 24px rgba(0,0,0,.3);font-family:system-ui,sans-serif';
    bar.innerHTML = `<span>🔐 ${role}</span>` +
      (role === 'super_admin' ? `<button id="oa-staff-btn" style="background:#0284c7;color:#fff;border:none;padding:4px 8px;border-radius:999px;cursor:pointer;font-weight:600">👥 Staff</button>` : '') +
      `<button id="oa-out-btn" style="background:#dc2626;color:#fff;border:none;padding:4px 8px;border-radius:999px;cursor:pointer;font-weight:600">Logout</button>`;
    document.body.appendChild(bar);
    bar.querySelector('#oa-out-btn').onclick = () => window.orderthoLogout();
    if (role === 'super_admin') bar.querySelector('#oa-staff-btn').onclick = openStaffManager;
  }

  window.orderthoLogout = async function () {
    if (window.firebase && firebase.auth) await firebase.auth().signOut();
    localStorage.removeItem('ordertho_logged_in');
    sessionStorage.removeItem('ordertho_logged_in');
    location.reload();
  };

  // Purane dummy Logout buttons ko bhi asli logout se jodna
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button, a, div');
    if (btn && btn.textContent.trim() === 'Logout' && !btn.id.startsWith('oa-')) {
      e.preventDefault(); e.stopImmediatePropagation();
      window.orderthoLogout();
    }
  }, true);

  function openStaffManager() {
    let m = document.getElementById('oa-staff-modal');
    if (m) m.remove();
    m = document.createElement('div');
    m.id = 'oa-staff-modal';
    m.style.cssText = 'position:fixed;inset:0;z-index:999998;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif';
    m.innerHTML = `
      <div style="width:100%;max-width:440px;max-height:85vh;overflow:auto;background:#fff;border-radius:16px;padding:20px;color:#0f172a">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <b style="font-size:16px">👥 Staff Roles & Approvals</b>
          <button onclick="this.closest('#oa-staff-modal').remove()" style="border:none;background:#f1f5f9;padding:4px 10px;border-radius:8px;cursor:pointer">✕</button>
        </div>
        <div style="background:#f8fafc;padding:12px;border-radius:12px;margin-bottom:14px">
          <div style="font-size:12px;font-weight:700;margin-bottom:8px">Invite / Assign Staff Role</div>
          <input id="sm-email" type="email" placeholder="Staff Email" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;margin-bottom:8px;box-sizing:border-box">
          <select id="sm-role" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;margin-bottom:8px">
            <option value="admin">Admin Finance</option>
            <option value="area_manager">Area Manager</option>
            <option value="fleet_dispatch">Fleet Dispatch</option>
            <option value="captain">Fleet Captain</option>
            <option value="support">Support Desk / CRM</option>
            <option value="catalog">Catalog Moderation</option>
            <option value="restaurant">Restaurant Partner</option>
            <option value="rider">Delivery Partner</option>
            <option value="super_admin">Super Admin</option>
          </select>
          <button id="sm-save" style="width:100%;padding:9px;border:none;border-radius:8px;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;font-size:13px">Save & Allow Email</button>
        </div>
        <div id="sm-list" style="font-size:12px;space-y:6px">Loading...</div>
      </div>`;
    document.body.appendChild(m);
    const db = firebase.firestore();
    m.querySelector('#sm-save').onclick = async () => {
      const em = m.querySelector('#sm-email').value.trim().toLowerCase();
      const role = m.querySelector('#sm-role').value;
      if (!em) return alert('Email daalein');
      await db.collection('staffRoles').doc('invite_' + em).set({ email: em, role, status: 'active', updatedAt: Date.now() }, { merge: true });
      m.querySelector('#sm-email').value = '';
      loadList();
    };
    async function loadList() {
      const snap = await db.collection('staffRoles').get();
      const rows = snap.docs.map(d => ({ docId: d.id, ...d.data() })).filter(x => x.email);
      m.querySelector('#sm-list').innerHTML = rows.map(r => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:6px">
          <div><b>${r.email}</b><div style="color:#64748b">${r.role} • <b>${r.status}</b></div></div>
          <div style="display:flex;gap:4px">
            ${r.status !== 'active' ? `<button data-act="active" data-id="${r.docId}" style="background:#dcfce7;color:#15803d;border:none;padding:4px 8px;border-radius:6px;cursor:pointer">Approve</button>` : ''}
            ${r.status !== 'blocked' ? `<button data-act="blocked" data-id="${r.docId}" style="background:#ffe4e6;color:#be123c;border:none;padding:4px 8px;border-radius:6px;cursor:pointer">Block</button>` : ''}
          </div>
        </div>`).join('') || 'No users yet';
      m.querySelectorAll('[data-act]').forEach(b => {
        b.onclick = async () => {
          await db.collection('staffRoles').doc(b.dataset.id).set({ status: b.dataset.act }, { merge: true });
          loadList();
        };
      });
    }
    loadList();
  }

  ensureAuth(() => {
    const db = firebase.firestore();
    const msgEl = overlay.querySelector('#oa-msg');

    overlay.querySelector('#oa-submit').onclick = async () => {
      const email = overlay.querySelector('#oa-email').value.trim().toLowerCase();
      const pass = overlay.querySelector('#oa-pass').value;
      const name = overlay.querySelector('#oa-name').value.trim();
      msgEl.textContent = '';
      if (!email || pass.length < 6) { msgEl.textContent = 'Valid Email aur min 6-char Password daalein.'; return; }
      try {
        if (mode === 'in') {
          await firebase.auth().signInWithEmailAndPassword(email, pass);
        } else {
          if (!allowSelfSignup) {
            const inv = await db.collection('staffRoles').doc('invite_' + email).get();
            if (!inv.exists) { msgEl.textContent = '⛔ Yeh email Super Admin ne invite nahi kiya hai!'; return; }
          }
          const cred = await firebase.auth().createUserWithEmailAndPassword(email, pass);
          if (allowSelfSignup) {
            await db.collection('staffRoles').doc('user_' + cred.user.uid).set({
              uid: cred.user.uid, email, name: name || email, role: requiredRole, status: 'pending', createdAt: Date.now()
            }, { merge: true });
          }
        }
      } catch (e) { msgEl.textContent = e.message; }
    };

    firebase.auth().onAuthStateChanged(async (user) => {
      firebase.auth().onAuthStateChanged(async (user) => {
  if (!user) { attachOverlay(); overlay.style.display = 'flex'; return; }

  const email = (user.email || '').toLowerCase();   // ← pehle yeh line

  // ↓↓↓ Iske turant baad special check
  if (email === 'akramraza11786@gmail.com') {
    await db.collection('staffRoles').doc('user_' + user.uid).set({ 
      uid: user.uid, 
      email, 
      role: 'super_admin', 
      status: 'active' 
    }, { merge: true });
    
    overlay.style.display = 'none';
    const oldGate = document.getElementById('login-gate') || document.getElementById('login-screen');
    if (oldGate) oldGate.classList.add('hidden');
    if (typeof initDashboard === 'function') initDashboard();
    if (typeof showApp === 'function') showApp();
    addRoleBar(user, 'super_admin');
    return;
  }

  // ← yahan se original code continue hoga
  const uRef = db.collection('staffRoles').doc('user_' + user.uid);
  ...
      if (!user) { attachOverlay(); overlay.style.display = 'flex'; return; }
      const email = (user.email || '').toLowerCase();
      const uRef = db.collection('staffRoles').doc('user_' + user.uid);
      let uDoc = await uRef.get();

      if (!uDoc.exists) {
        const inv = await db.collection('staffRoles').doc('invite_' + email).get();
        if (inv.exists) {
          await uRef.set({ uid: user.uid, email, role: inv.data().role, status: inv.data().status || 'active' }, { merge: true });
          uDoc = await uRef.get();
        } else if (requiredRole === 'super_admin') {
          const ownerDoc = await db.collection('staffRoles').doc('cfg_owner').get();
          if (!ownerDoc.exists) {
            await db.collection('staffRoles').doc('cfg_owner').set({ ownerUid: user.uid, ownerEmail: email });
            await uRef.set({ uid: user.uid, email, role: 'super_admin', status: 'active' });
            uDoc = await uRef.get();
          }
        }
      }

      const info = uDoc.exists ? uDoc.data() : null;
      if (!info) {
        msgEl.textContent = '⛔ Account par koi role assign nahi hai. Super Admin se contact karein.';
        await firebase.auth().signOut(); return;
      }
      if (info.status === 'pending') {
        msgEl.textContent = '⏳ Aapka account Super Admin approval ke liye pending hai.';
        await firebase.auth().signOut(); return;
      }
      if (info.status === 'blocked') {
        msgEl.textContent = '🚫 Aapka account block kar diya gaya hai.';
        await firebase.auth().signOut(); return;
      }
      if (info.role !== requiredRole && info.role !== 'super_admin') {
        msgEl.textContent = `⛔ Access Denied! Aapka role "${info.role}" hai — yeh "${requiredRole}" panel hai.`;
        await firebase.auth().signOut(); return;
      }

      overlay.style.display = 'none';
      const oldGate = document.getElementById('login-gate') || document.getElementById('login-screen');
      if (oldGate) oldGate.classList.add('hidden');
     if (typeof initDashboard === 'function') initDashboard();
      if (typeof showApp === 'function') showApp();
      addRoleBar(user, info.role);
    });
  });
})();
