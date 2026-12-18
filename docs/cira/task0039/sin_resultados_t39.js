// TASK-0039 (2026-12-18): mismo contenido y reglas, en tuteo y con un tono más cálido.
const parse = $('Parse Intent JSON3').first().json;
const intent = String(parse.queryIntent || '').toUpperCase();
const isCompany = (intent === 'COMPANY' || intent === 'RIF');
const chatInput = $('Pre-Procesing3').first().json.chatInput || '';
let term = (parse.humanSummary || chatInput || '').toString()
  .replace(/^dame informaci[o\u00f3]n sobre la empresa\s*/i, '')
  .replace(/^informaci[o\u00f3]n sobre (la empresa )?/i, '')
  .trim();

// Fuera del sector (2026-12-07): rubros claramente ajenos al petrolero. Misma lista que el clasificador del panel.
const FUERA_DE_SECTOR = /\b(zapat\w*|vestidos? de novia|comida r[aá]pida|comida para (ganado|perros|gatos|mascotas)|restaurant\w*|pizza|receta\w*|clima|criptomoneda\w*|bitcoin|f[uú]tbol|b[eé]isbol|pel[ií]cula\w*|m[uú]sica|ganado|mascota\w*|perros?|gatos?|chistes?|loter[ií]a|hor[oó]scopo|novia|novio|farmacia|peluquer[ií]a|florister\S*|pasteler[ií]a|tortas?|gimnasio|guitarra|perfumes?|odontol\w*|veterinari\w*|costura)\b/i;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GOLD = '#faa819';
const contacto = '<div style="color:#555;margin:10px 0 6px">Si quieres, el equipo de la C\u00e1mara Petrolera de Venezuela te puede orientar:</div>'
  + '<div style="display:flex;flex-direction:column;gap:8px;color:#444">'
  + '<div>&#127760; <a href="https://camarapetrolera.org/" target="_blank">Sitio Web Oficial de la C\u00e1mara Petrolera</a></div>'
  + '<div>&#128231; perfilafiliados@camarapetrolera.org</div>'
  + '<div>&#128222; +58 212 7941222</div>'
  + '</div>';

let inner;
if (isCompany && term) {
  inner = '<div style="font-weight:700;font-size:15px;color:#1a1a2e;margin-bottom:10px">&#128269; Empresa no afiliada</div>'
    + '<div style="color:#444;margin-bottom:8px">Busqu\u00e9 <strong>' + esc(term) + '</strong> y no figura por ahora entre las empresas <strong>afiliadas</strong> a la C\u00e1mara Petrolera de Venezuela.</div>'
    + '<div style="color:#666;font-size:13px;margin-bottom:8px">Esto no significa que la empresa no exista, solo que no est\u00e1 en nuestro directorio de afiliados.</div>'
    + '<div style="color:#444">Si representas a esta empresa y deseas afiliarte, escr\u00edbenos a <a href="mailto:perfilafiliados@camarapetrolera.org">perfilafiliados@camarapetrolera.org</a>.</div>'
    + '<div style="color:#999;font-size:12px;margin-top:8px">Guardamos tu b\u00fasqueda para seguir mejorando el directorio.</div>';
} else if (FUERA_DE_SECTOR.test(chatInput)) {
  inner = '<div style="font-weight:700;font-size:15px;color:#1a1a2e;margin-bottom:10px">&#128269; Fuera del directorio</div>'
    + '<div style="color:#444;margin-bottom:8px">Tu búsqueda (<strong>' + esc(term || chatInput) + '</strong>) parece de un rubro distinto al petrolero, así que no tengo empresas que mostrarte.</div>'
    + '<div style="color:#444;margin-bottom:10px">Yo te ayudo a encontrar empresas afiliadas a la Cámara Petrolera de Venezuela, proveedoras de bienes y servicios para el sector de petróleo y gas. Si buscas algo de ese ámbito, cuéntame y lo busco.</div>'
    + contacto;
} else {
  inner = '<div style="font-weight:700;font-size:15px;color:#1a1a2e;margin-bottom:10px">&#128269; Esta vez no encontré resultados</div>'
    + '<div style="color:#444;margin-bottom:10px">Revisé el directorio y no encontré empresas afiliadas para <strong>' + esc(term || chatInput) + '</strong>. Prueba describiéndolo con otras palabras, con un servicio o producto más general, o con otra ciudad.</div>'
    + contacto;
}

const html = '<div style="font-family:sans-serif;padding:18px 20px;border-left:4px solid ' + GOLD + ';border-radius:6px;background:#fff8ee;line-height:1.8;font-size:14px">'
  + inner + '</div>';

return [{ json: { output: html, type: 'conversation' } }];