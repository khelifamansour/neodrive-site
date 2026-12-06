/* NeoDrive Livraison : file d'envoi hors connexion (page /chauffeur/livraison ET service worker /livraison-sw.js).
 * Tout reste sur le téléphone (IndexedDB « nd-livraison ») jusqu'à ce que le serveur confirme la réception :
 *  - outbox : une livraison terminée (signature + photos + règlement), clé unique créée sur le téléphone (op_key) ;
 *  - blobs  : les photos (JPEG réduits), avec le chemin de stockage une fois envoyées (jamais renvoyées deux fois) ;
 *  - kv     : données de la tournée, brouillons par client, livraisons déjà envoyées.
 * Envoi : photos (lien signé « upload_url » → /studio-upload, même domaine), puis POST /api/chauffeur
 * { action: "offline_deliver", op_key }. Le serveur ne traite qu'une fois une même op_key.
 * Une livraison n'est effacée du téléphone qu'après la réponse « ok » du serveur. */
(function (g) {
  "use strict";
  var DB = "nd-livraison", VERSION = 1, CHANNEL = "nd-livraison", ERROR_RETRY_MS = 10 * 60 * 1000;
  var dbp = null, running = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, ko) {
      var rq = indexedDB.open(DB, VERSION);
      rq.onupgradeneeded = function () {
        var d = rq.result;
        if (!d.objectStoreNames.contains("outbox")) d.createObjectStore("outbox", { keyPath: "id" });
        if (!d.objectStoreNames.contains("blobs")) d.createObjectStore("blobs", { keyPath: "id" });
        if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv", { keyPath: "key" });
      };
      rq.onsuccess = function () { ok(rq.result); };
      rq.onerror = function () { dbp = null; ko(rq.error); };
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return open().then(function (d) {
      return new Promise(function (ok, ko) {
        var t = d.transaction(store, mode), s = t.objectStore(store), out;
        var r = fn(s);
        if (r && "onsuccess" in r) r.onsuccess = function () { out = r.result; };
        t.oncomplete = function () { ok(out); };
        t.onerror = t.onabort = function () { ko(t.error || new Error("IndexedDB")); };
      });
    });
  }
  var get = function (store, key) { return tx(store, "readonly", function (s) { return s.get(key); }); };
  var put = function (store, val) { return tx(store, "readwrite", function (s) { return s.put(val); }); };
  var del = function (store, key) { return tx(store, "readwrite", function (s) { return s.delete(key); }); };
  var all = function (store) { return tx(store, "readonly", function (s) { return s.getAll(); }); };

  function notify(msg) { try { var c = new BroadcastChannel(CHANNEL); c.postMessage(msg || { type: "changed" }); c.close(); } catch (e) { /* ancien navigateur */ } }
  function uid() {
    var a = new Uint8Array(16); (g.crypto || crypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }

  var api = {
    uid: uid,
    kvGet: function (key) { return get("kv", key).then(function (r) { return r ? r.value : null; }); },
    kvSet: function (key, value) { return put("kv", { key: key, value: value }); },
    kvDel: function (key) { return del("kv", key); },
    putBlob: function (blob) { var id = uid(); return put("blobs", { id: id, blob: blob, path: null, at: Date.now() }).then(function () { return id; }); },
    getBlob: function (id) { return get("blobs", id); },
    setBlobPath: function (id, path) { return get("blobs", id).then(function (r) { if (r) { r.path = path; return put("blobs", r); } }); },
    delBlob: function (id) { return del("blobs", id); },
    /** Livraison terminée sur le téléphone → file d'envoi. */
    addOp: function (op) {
      op.status = "pending"; op.attempts = 0; op.error = null; op.last_try = 0;
      return put("outbox", op).then(function () { notify(); return op; });
    },
    listOps: function (k) { return all("outbox").then(function (l) { return (l || []).filter(function (o) { return !k || o.k === k; }).sort(function (a, z) { return a.created_at < z.created_at ? -1 : 1; }); }); },
    /** Envoie une photo gardée sur le téléphone (une seule fois) et renvoie son chemin de stockage. */
    upload: function (k, id) {
      return get("blobs", id).then(function (rec) {
        if (!rec) throw new Error("Photo introuvable sur le téléphone");
        if (rec.path) return rec.path;
        return post({ k: k, action: "upload_url" }).then(function (r) {
          if (!r.json || !r.json.ok) throw httpError(r);
          var u = r.json;
          return fetch("/studio-upload/" + u.bucket + "/" + u.path + "?token=" + encodeURIComponent(u.token), {
            method: "PUT", body: rec.blob, headers: { "content-type": "image/jpeg", "x-upsert": "true", "cache-control": "max-age=3600" },
          }).then(function (res) {
            if (!res.ok) { var e = new Error("Envoi de la photo refusé (" + res.status + ")"); e.retry = true; throw e; }
            return api.setBlobPath(id, u.path).then(function () { return u.path; });
          });
        });
      });
    },
    /** Envoie tout ce qui attend. `force` : réessaie aussi tout de suite les livraisons en erreur. */
    sync: function (opts) {
      opts = opts || {};
      if (running) return running;
      var go = function () { return runSync(!!opts.force); };
      var p = g.navigator && g.navigator.locks ? g.navigator.locks.request("nd-livraison-sync", { ifAvailable: true }, function (lock) { return lock ? go() : { skipped: true }; }) : go();
      running = Promise.resolve(p).finally(function () { running = null; });
      return running;
    },
  };

  function post(body) {
    return fetch("/api/chauffeur", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" })
      .then(function (res) { return res.json().catch(function () { return null; }).then(function (j) { return { status: res.status, json: j }; }); });
  }
  function httpError(r) { var e = new Error((r.json && r.json.error) || ("Erreur serveur " + r.status)); e.retry = r.status >= 500 || !r.json || (r.status === 409 && !!r.json.busy); return e; }
  /** Remplace chaque « local:<id> » par le chemin de la photo envoyée. */
  function resolve(k, v) {
    if (typeof v === "string" && v.indexOf("local:") === 0) return api.upload(k, v.slice(6));
    if (Array.isArray(v)) return Promise.all(v.map(function (x) { return resolve(k, x); }));
    if (v && typeof v === "object") {
      var keys = Object.keys(v), out = {};
      return Promise.all(keys.map(function (key) { return resolve(k, v[key]).then(function (x) { out[key] = x; }); })).then(function () { return out; });
    }
    return Promise.resolve(v);
  }
  function blobIds(v, acc) {
    acc = acc || [];
    if (typeof v === "string" && v.indexOf("local:") === 0) acc.push(v.slice(6));
    else if (Array.isArray(v)) v.forEach(function (x) { blobIds(x, acc); });
    else if (v && typeof v === "object") Object.keys(v).forEach(function (key) { blobIds(v[key], acc); });
    return acc;
  }

  function runSync(force) {
    var res = { sent: 0, failed: 0, left: 0, offline: false };
    return api.listOps().then(function (ops) {
      var chain = Promise.resolve();
      ops.forEach(function (op) {
        chain = chain.then(function () {
          if (res.offline) { res.left++; return; }
          if (op.status === "error" && !force && Date.now() - (op.last_try || 0) < ERROR_RETRY_MS) { res.left++; return; }
          op.status = "sending"; op.last_try = Date.now(); op.attempts = (op.attempts || 0) + 1;
          return put("outbox", op).then(function () { notify(); return resolve(op.k, op.body); })
            .then(function (body) {
              body.k = op.k; body.op_key = op.id; body.device_at = op.device_at;
              return post(body);
            })
            .then(function (r) {
              if (r.json && r.json.ok) {
                res.sent++;
                var ids = blobIds(op.body);
                return del("outbox", op.id)
                  .then(function () { return Promise.all(ids.map(function (id) { return del("blobs", id); })); })
                  .then(function () { return api.kvGet("sent:" + op.k); })
                  .then(function (list) {
                    list = (list || []).filter(function (x) { return x.id !== op.id; });
                    list.unshift({ id: op.id, client_id: op.client_id, label: op.label, signed_at: op.device_at, sent_at: new Date().toISOString(), warnings: r.json.warnings || [], pdf_url: r.json.pdf_url || null });
                    return api.kvSet("sent:" + op.k, list.slice(0, 60));
                  });
              }
              throw httpError(r);
            })
            .catch(function (e) {
              // Pas de réseau (fetch rejeté) : on garde tout et on s'arrête là.
              var net = e instanceof TypeError || (g.navigator && g.navigator.onLine === false);
              if (net) { res.offline = true; op.status = "pending"; op.error = null; }
              else { res.failed++; op.status = e.retry ? "pending" : "error"; op.error = String(e.message || e); }
              res.left++;
              return put("outbox", op);
            })
            .then(function () { notify(); });
        });
      });
      return chain.then(function () { return res; });
    });
  }

  g.NDLivraison = api;
})(typeof self !== "undefined" ? self : this);
