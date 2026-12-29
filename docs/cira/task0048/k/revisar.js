// TASK-0048 · variante B · «Revisar»: ¿hace falta la segunda lectura? Solo si el intérprete pidió consultar algo y no pudo contestarlo.
const r = $input.first().json || {}; let o = null;
try { const s = String(r.output ?? r.text ?? r.choices[0].message.content); o = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch (e) { o = null; }
const lista = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? [v] : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 160)).slice(0, 3);
const pide = o ? lista(o.consultar) : [];
let estado = 'fallo'; try { estado = $('Componer').first().json.conocimiento.estado; } catch (e) {}
return [{ json: { ...r, _consultar: pide, _segunda: pide.length > 0 && estado !== 'fallo' } }];
