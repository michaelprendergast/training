// Tiny client for the training API. It mimics the small slice of the old
// artifact database API that index.html uses, so the app code barely changed:
//   db.collection(name).orderBy(field, dir).limit(n).onSnapshot(cb, onError)
//   db.collection(name).doc(id?).set(body) / .delete()
// The access key is asked for once and kept in this browser's localStorage.
(() => {
  const KEY = 'tp-token';
  const getToken = () => localStorage.getItem(KEY) || '';
  const listeners = {}; // collection -> [{limit, cb, err}]

  async function call(method, path, body) {
    const res = await fetch('/api/' + path, {
      method,
      headers: { authorization: 'Bearer ' + getToken(), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) { localStorage.removeItem(KEY); const e = new Error('unauthorized'); e.code = 'unauthorized'; throw e; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  const snap = (rows, fromCache) => ({
    docs: rows.map(r => { const { id, _updated, ...data } = r; return { id, data: () => data }; }),
    metadata: { fromCache },
  });

  async function pull(col) {
    for (const l of listeners[col] || []) {
      try {
        const rows = await call('GET', col + '?limit=' + l.limit);
        try { localStorage.setItem('tp-cache-' + col, JSON.stringify(rows)); } catch (e) {}
        l.cb(snap(rows, false));
      } catch (e) { l.err && l.err(e); }
    }
  }
  const pullAll = () => Object.keys(listeners).forEach(pull);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pullAll(); });
  setInterval(() => { if (!document.hidden) pullAll(); }, 60000);

  const db = {
    collection(col) {
      let limit = 500;
      const q = {
        orderBy() { return q; },
        limit(n) { limit = n; return q; },
        onSnapshot(cb, err) {
          (listeners[col] ||= []).push({ limit, cb, err });
          try { const c = JSON.parse(localStorage.getItem('tp-cache-' + col) || 'null'); if (c) cb(snap(c, true)); } catch (e) {}
          pull(col);
          return () => {};
        },
        doc(id) {
          return {
            async set(body) { await (id ? call('PUT', col + '/' + encodeURIComponent(id), body) : call('POST', col, body)); pull(col); },
            async update(body) { await call('PATCH', col + '/' + encodeURIComponent(id), body); pull(col); },
            async delete() { await call('DELETE', col + '/' + encodeURIComponent(id)); pull(col); },
          };
        },
      };
      return q;
    },
  };

  function askForKey(message) {
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-labelledby', 'keyh');
      box.style.cssText = 'position:fixed;inset:0;z-index:20;background:var(--bg);display:grid;place-items:center;padding:16px';
      box.innerHTML = `<form class="card finish" style="max-width:420px;width:100%">
        <h2 id="keyh">Unlock your log</h2>
        <p>${message}</p>
        <label>Access key<input id="keyin" type="password" autocomplete="current-password" required></label>
        <div class="row" style="margin-top:14px"><button class="primary">Unlock</button></div>
        <p class="note">Saved on this device only. You'll only need it once per phone or browser.</p></form>`;
      document.body.appendChild(box);
      const input = box.querySelector('#keyin');
      input.focus();
      box.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        localStorage.setItem(KEY, input.value.trim());
        box.remove();
        resolve();
      });
    });
  }

  async function use() {
    let msg = 'Enter the access key you set up for this app.';
    for (;;) {
      if (!getToken()) await askForKey(msg);
      try { await call('GET', 'sessions?limit=1'); return db; }
      catch (e) {
        if (e.code !== 'unauthorized') return null; // offline or server down: app shows its warning
        msg = 'That key did not work. Try again.';
      }
    }
  }

  window.trainingResetKey = () => { localStorage.removeItem(KEY); location.reload(); };
  window.claude = { use: name => (name === 'db' ? use() : Promise.resolve(null)) };
})();
