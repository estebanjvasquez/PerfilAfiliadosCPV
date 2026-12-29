// TASK-0048 · abre la página candidata en un Edge/Chrome sin ventana y la usa como una persona: escribe, mira, vota.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export async function abrir(url, { ancho = 900 } = {}) {
	const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium'].find(fs.existsSync); if (!exe) throw new Error('no hay navegador');
	const prof = fs.mkdtempSync(path.join(os.tmpdir(), 't48-')), puerto = 9340 + Math.floor(Math.random() * 50), p = spawn(exe, ['--headless=new', `--remote-debugging-port=${puerto}`, '--user-data-dir=' + prof, `--window-size=${ancho},900`, 'about:blank'], { stdio: 'ignore' });
	let t; for (let i = 0; i < 60 && !t; i++) { await espera(200); try { t = (await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()).find((x) => x.type === 'page'); } catch { /* aún arranca */ } }
	const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); let n = 0; const pend = {}, errores = [];
	ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) pend[m.id]?.(m.result); if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.text); };
	const c = (method, params = {}) => new Promise((r) => { const id = ++n; pend[id] = r; ws.send(JSON.stringify({ id, method, params })); });
	const js = async (x) => { const r = await c('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
	await c('Runtime.enable'); await c('Page.enable'); await c('Page.navigate', { url });
	const hasta = async (x, tope = 8000) => { const t0 = Date.now(); for (;;) { const v = await js(x).catch(() => null); if (v) return v; if (Date.now() - t0 > tope) throw new Error('no ocurrió: ' + x.slice(0, 90)); await espera(40); } };
	await hasta('!!window.CiraCliente && document.querySelectorAll(".row.bot").length > 0');
	return { js, hasta, errores, foto: async (f) => fs.writeFileSync(f, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).data, 'base64')), cerrar: async () => { ws.close(); p.kill(); await espera(600); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* lo borra el sistema */ } } };
}
