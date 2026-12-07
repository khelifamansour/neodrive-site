"use client";
import { useEffect, useState } from "react";
import DailyVideos from "../DailyVideos";

/** « À publier sur TikTok » : les vidéos du jour (4 grand public déposées dans la boîte de réception TikTok + 1 revendeurs),
 * à télécharger avec leur légende. Les jours précédents sont repliés. */
export default function TikTokPage() {
  const [code, setCode] = useState(""); const [authed, setAuthed] = useState<boolean | null>(null); const [input, setInput] = useState("");
  useEffect(() => {
    let pc = ""; try { pc = sessionStorage.getItem("nd_pc") || ""; } catch { /* privé */ }
    Promise.resolve().then(() => { setCode(pc); setAuthed(!!pc); });
  }, []);
  const enter = (e: React.FormEvent) => { e.preventDefault(); if (input.length < 3) return; try { sessionStorage.setItem("nd_pc", input); } catch { /* privé */ } setCode(input); setAuthed(true); };

  if (authed === null) return <main className="s"><p className="muted">Chargement…</p><style jsx>{css}</style></main>;
  if (!authed) return <main className="s"><form className="login" onSubmit={enter}><span className="logo">N</span><h1>À publier sur TikTok</h1><p>Code d’accès NeoDrive.</p><input type="password" value={input} onChange={e => setInput(e.target.value)} placeholder="Code" autoFocus /><button>Entrer</button></form><style jsx>{css}</style></main>;
  return <main className="s">
    <DailyVideos code={code} />
    <p className="nav"><a href="/studio">← Studio</a> · <a href="/studio/fabrique">🗄️ Archives / atelier</a></p>
    <style jsx>{css}</style>
  </main>;
}

const css = `.s{max-width:640px;margin:0 auto;padding:18px 16px 90px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111;background:#fff;box-sizing:border-box}
.nav{margin:0 0 6px}.nav a{color:#f05a28;font-weight:800;text-decoration:none}
h1{font-size:30px;letter-spacing:-1px;margin:0}h2{font-size:21px;line-height:1.2;margin:2px 0 6px}h3{font-size:18px;margin:22px 0 4px;text-transform:capitalize}.sub{color:#555;margin:4px 0 10px}
.login{display:grid;gap:12px;text-align:center;margin-top:40px}.login p{color:#666;margin:0}.logo{justify-self:center;display:grid;place-items:center;width:56px;height:56px;border-radius:17px;background:linear-gradient(135deg,#ff7a00,#ff006e);color:#fff;font-weight:950;font-size:30px}
input{width:100%;box-sizing:border-box;padding:12px;border:1px solid #d4d7db;border-radius:12px;font:inherit;font-size:16px;background:#fff;color:#111}
button{font:inherit;cursor:pointer}.login button{padding:15px;border:0;border-radius:14px;background:#111;color:#fff;font-weight:900;font-size:16px}
.go{display:block;box-sizing:border-box;text-align:center;text-decoration:none;padding:15px;border:0;border-radius:14px;background:linear-gradient(135deg,#ff8a00,#f05a28);color:#fff;font-weight:900;font-size:16px;width:100%;margin:6px 0}
.err{color:#b42318;font-weight:700;background:#fef3f2;padding:10px 12px;border-radius:12px}.ok{color:#067647;font-weight:700;background:#ecfdf3;padding:10px 12px;border-radius:12px}.warn{color:#93370d;background:#fffaeb;padding:10px 12px;border-radius:12px;font-size:14px}
.muted{color:#777;font-size:13px}
.card{border:1px solid #e5e7eb;border-radius:18px;padding:14px;margin:12px 0;display:grid;gap:6px}.card.done{border-color:#abefc6;opacity:.75}
.vid{width:100%;max-height:72vh;border-radius:12px;background:#000;aspect-ratio:9/16}
.cap{background:#f9fafb;border-radius:12px;padding:10px;display:grid;gap:6px}.cap p{margin:0;white-space:pre-line;font-size:14px;line-height:1.45}
.mini{justify-self:start;padding:9px 12px;border:1px solid #ddd;background:#fff;border-radius:10px;font-weight:800;font-size:14px;color:#111}
.pub{display:flex;gap:8px;align-items:center;font-weight:800}.pub input{width:22px;height:22px;margin:0}`;
