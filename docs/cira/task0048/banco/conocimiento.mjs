// TASK-0048 · base documental del banco: los documentos sintéticos con el ciclo de vida del conector (publicar, editar, retirar, vencer,
// revocar). Recuperación por palabras, sin acentos; el conector real usa el índice de texto de PostgreSQL con las mismas reglas de permiso.
import crypto from 'node:crypto'; import fs from 'node:fs';
export const SINTETICOS = JSON.parse(fs.readFileSync(new URL('../casos/documentos_sinteticos.json', import.meta.url))).documentos;
const plano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), raices = (s) => [...new Set(plano(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 5)))];
export class Base {
	constructor(docs = []) { this.docs = new Map(); this.autorizada = true; this.hoy = '2026-12-29'; docs.forEach((d) => this.publicar(d)); }
	publicar(d) { this.docs.set(d.id, { vence: d.valido_hasta, ...d, estado: d.estado || 'publicado' }); return this; }
	retirar(id) { this.docs.get(id).estado = 'retirado'; } vencer(id, f) { this.docs.get(id).vence = f; } revocar() { this.autorizada = false; }
	buscar({ consulta, previa, limite = 8 }) {
		if (!this.autorizada) return [];
		const q = raices(consulta), p = q.length < 3 && previa ? raices(previa) : [];
		return [...this.docs.values()].filter((d) => d.estado === 'publicado' && !(d.vence && d.vence < this.hoy)).flatMap((d) => d.secciones.map(([seccion, texto], i) => {
			const t = raices([d.titulo, seccion, texto].join(' ')), n = q.filter((w) => t.includes(w)).length + p.filter((w) => t.includes(w)).length * 0.5;
			return { n, id: `${d.id}.${i + 1}-${crypto.createHash('sha256').update(texto).digest('hex').slice(0, 8)}`, titulo: d.titulo, seccion, texto, url: d.url, publicado: d.publicado, valido_hasta: d.vence || null };
		})).filter((f) => f.n > 0).sort((a, b) => b.n - a.n).slice(0, limite).map(({ n, ...f }) => f);
	}
}
