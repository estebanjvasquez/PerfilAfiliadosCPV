// TASK-0042: corredor A/B/C. Reproduce cada caso (todos sus turnos, en una sesión propia por motor) contra las copias
// aisladas, en orden alterno entre motores, de a una petición por vez (el estado de C vive en los datos estáticos del
// flujo). Después:
//   - A: ejecuta cada cláusula WHERE en la MySQL 8 desechable del servidor de staging (contenedor t42-mysql, sin red);
//   - B y C: lee las ejecuciones de n8n (tokens reales, tiempos por nodo, llamada al Worker, filas).
// La salida cruda (con nombres de empresas) queda FUERA del repo; el evaluador produce el resumen saneado.
// Uso: N8N_BASE_URL=... N8N_API_KEY=... node correr_t42.mjs <dir estado> <salida.json> <etiqueta> <motores, p. ej. A,B,C> <casos.json>... [--solo id1,id2] [--repetir N]
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const solo = opt('--solo');
const repetir = Number(opt('--repetir') || 1);
const [dir, salida, etiqueta, motoresTxt, ...archivos] = args;
const estado = JSON.parse(fs.readFileSync(`${dir}/estado.json`, 'utf8'));
const motores = motoresTxt.split(',');
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
const casos = archivos.flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).casos).filter((c) => !solo || solo.split(',').includes(c.id));
const SSH = ['-i', `${process.env.HOME}/.ssh/pruebas_camarapetrolera_ed25519`, '-o', 'BatchMode=yes', 'root@66.94.121.98'];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function enviar(motor, sessionId, mensaje, fallo) {
	const t0 = Date.now();
	let status = 0, cuerpo = null, error = null;
	try {
		const r = await fetch(`${base}/webhook/${estado[motor].hook}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatInput: mensaje, sessionId, ...(fallo ? { _t42_fallo: fallo } : {}) }), signal: AbortSignal.timeout(120000) });
		status = r.status;
		const t = await r.text();
		try { cuerpo = JSON.parse(t); } catch { cuerpo = { raw: t.slice(0, 2000) }; }
		if (Array.isArray(cuerpo)) cuerpo = cuerpo[0] || {};
	} catch (e) {
		error = String(e.message || e);
	}
	return { status, ms: Date.now() - t0, cuerpo, error, inicio: t0 };
}

const turnos = [];
const inicioCorrida = Date.now();
let n = 0;
for (let rep = 0; rep < repetir; rep++) {
	for (const caso of casos) {
		const orden = motores.map((_, i) => motores[(i + n) % motores.length]);
		n++;
		for (const motor of orden) {
			let sesion = `t42-${etiqueta}-r${rep}-${motor}-${caso.id}`;
			for (let i = 0; i < caso.turnos.length; i++) {
				const t = caso.turnos[i];
				if (t.sesion === 'nueva') sesion += '-nueva';
				const r = await enviar(motor, sesion, t.m, t.fallo || null);
				turnos.push({ rep, caso: caso.id, familia: caso.familia, turno: i, motor, sesion, mensaje: t.m, fallo: t.fallo || null, ...r });
				process.stdout.write(`${motor} ${caso.id}#${i} ${r.status} ${r.ms}ms${r.error ? ' ERROR ' + r.error : ''}\n`);
				await espera(1200);
			}
		}
	}
}

// A: cláusulas WHERE en la MySQL desechable (un archivo por consulta, ejecutado en el servidor sin red).
const conWhere = turnos.filter((t) => t.motor === 'A' && t.cuerpo && t.cuerpo.type === 't42_where' && t.cuerpo.whereClause);
if (conWhere.length) {
	const lotes = conWhere.map((t, k) => ({ k, sql: `SELECT id, name, Sector, Servicios, state, CIUDAD FROM cira.ChatView WHERE ${t.cuerpo.whereClause} LIMIT 100` }));
	fs.writeFileSync(`${salida}.a_sql.json`, JSON.stringify(lotes));
	const script = 'set -e; rm -rf /root/t42_a; mkdir -p /root/t42_a; cd /root/t42_a; cat > lotes.json; ' +
		'n=$(grep -o "\\"k\\":" lotes.json | wc -l); ' +
		'docker run --rm -i -v /root/t42_a:/w node:20-alpine node -e \'const l=require("/w/lotes.json");for(const x of l)require("fs").writeFileSync("/w/q"+x.k+".sql",x.sql)\'; ' +
		'for f in q*.sql; do k=${f#q}; k=${k%.sql}; docker exec -i t42-mysql mysql --default-character-set=utf8mb4 -B < $f > r$k.tsv 2> e$k.txt || true; done; ' +
		'for f in r*.tsv; do k=${f#r}; k=${k%.tsv}; printf "##T42 %s\\n" "$k"; cat $f; printf "##ERR\\n"; cat e$k.txt; done; cd /; rm -rf /root/t42_a';
	const out = execFileSync('ssh', [...SSH, script], { input: JSON.stringify(lotes), maxBuffer: 64 * 1024 * 1024 }).toString();
	for (const bloque of out.split('##T42 ').slice(1)) {
		const [cab, ...resto] = bloque.split('\n');
		const k = Number(cab.trim());
		const txt = resto.join('\n');
		const [tsv, err] = txt.split('##ERR\n');
		const lineas = tsv.trim().split('\n').filter(Boolean);
		const t = conWhere[k];
		t.a_sql = { error: (err || '').trim() || null, ids: lineas.slice(1).map((l) => Number(l.split('\t')[0])).filter(Number.isFinite) };
	}
}

// B y C (y A): ejecuciones de n8n en la ventana de la corrida.
async function api(p) {
	const r = await fetch(`${base}/api/v1${p}`, { headers: { 'X-N8N-API-KEY': process.env.N8N_API_KEY } });
	if (!r.ok) throw new Error(`${p} -> ${r.status}`);
	return r.json();
}
const sacar = (rd, nodo, i = 0) => rd[nodo]?.[i]?.data?.main?.[0]?.[0]?.json;
for (const motor of motores) {
	const id = estado[motor].id;
	const ejec = [];
	let cursor = null;
	do {
		const pag = await api(`/executions?workflowId=${id}&includeData=true&limit=50${cursor ? '&cursor=' + cursor : ''}`);
		for (const e of pag.data) if (new Date(e.startedAt).getTime() >= inicioCorrida - 5000) ejec.push(e);
		cursor = pag.nextCursor;
		if (pag.data.length && new Date(pag.data[pag.data.length - 1].startedAt).getTime() < inicioCorrida - 5000) cursor = null;
	} while (cursor);
	for (const e of ejec) {
		const rd = e.data?.resultData?.runData || {};
		const wh = sacar(rd, motor === 'C' ? 'Webhook' : 'Webhook1');
		const body = wh?.body || {};
		const t = turnos.find((x) => x.motor === motor && x.sesion === body.sessionId && x.mensaje === body.chatInput && !x.ejecucion);
		if (!t) continue;
		const tokens = { prompt: 0, completion: 0, total: 0, llamadas: 0 };
		for (const [nombre, corridas] of Object.entries(rd)) {
			if (!/Chat Model/i.test(nombre)) continue;
			for (const c of corridas) {
				const tu = c.data?.ai_languageModel?.[0]?.[0]?.json?.tokenUsage || c.data?.ai_languageModel?.[0]?.[0]?.json?.tokenUsageEstimate;
				tokens.llamadas++;
				if (tu) { tokens.prompt += tu.promptTokens || 0; tokens.completion += tu.completionTokens || 0; tokens.total += tu.totalTokens || 0; }
			}
		}
		const nodos = Object.fromEntries(Object.entries(rd).map(([k, v]) => [k, v.reduce((a, c) => a + (c.executionTime || 0), 0)]));
		const parse = sacar(rd, 'Parse Intent JSON3');
		const unwrap = sacar(rd, 'Unwrap MCP Result');
		t.ejecucion = {
			id: e.id, estado: e.status, ms: new Date(e.stoppedAt) - new Date(e.startedAt), tokens, nodos,
			error: e.data?.resultData?.error?.message || null,
			parse: parse ? { isSearchReady: parse.isSearchReady, tool: parse.tool, params: parse.params, queryIntent: parse.queryIntent, whereClause: parse.whereClause } : null,
			filas: unwrap ? { ids: (unwrap.rows || []).map((r) => Number(r.id)), toolError: unwrap.toolError || null, lugar: unwrap.lugar || null } : null,
			mcp: rd['Call MCP Empresas'] || rd['Call MCP'] ? true : false,
		};
	}
}
fs.writeFileSync(salida, JSON.stringify({ etiqueta, motores, inicio: inicioCorrida, fin: Date.now(), turnos }, null, 1));
console.log(`\n${turnos.length} turnos; con ejecución: ${turnos.filter((t) => t.ejecucion).length}; A con SQL: ${turnos.filter((t) => t.a_sql).length}`);
