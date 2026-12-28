// TASK-0046: navegador real sobre el menú CIRA → Fuentes de conocimiento (escritorio y teléfono), en el stack desechable.
// Agregar → aprobar (rechazada por incompleta, luego aceptada) → apagar → quitar → restaurar → historial.
import { chromium, devices } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
const BASE = process.env.BASE_URL, ADMIN = process.env.UX_ADMIN_EMAIL, PASSWORD = process.env.UX_PASSWORD, OUT = '/out';
if (!BASE || !ADMIN || !PASSWORD) { console.error('BASE_URL, UX_ADMIN_EMAIL and UX_PASSWORD are required'); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const results = [];
const record = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  :: ' + detail : ''}`); };
const errores = [], CONOCIDOS = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-VE' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errores.push(e.message));
const lista = `${BASE}/admin/cira-fuentes`;
const foto = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
const fila = (t) => page.locator('tr', { hasText: t });
try {
	await page.goto(lista, { waitUntil: 'networkidle' });
	await page.fill('input[id$="email"]', ADMIN); await page.fill('input[id$="password"]', PASSWORD);
	await page.click('button[type="submit"]'); await page.waitForTimeout(2500);
	await page.goto(lista, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
	record('menú visible en el grupo CIRA', await page.locator('nav, aside').getByText('Fuentes de conocimiento').count() > 0);
	record('tres fuentes iniciales en borrador', await page.locator('tbody tr', { hasText: 'Borrador' }).count() === 3, String(await page.locator('tbody tr').count()));
	await foto('fuentes_lista');

	await fila('Reglamento de la Ley').getByRole('button', { name: 'Aprobar' }).click(); await page.waitForTimeout(800);
	await page.getByRole('dialog').getByRole('button', { name: /confirmar|aprobar/i }).click(); await page.waitForTimeout(1500);
	record('incompleta: dice qué falta', await page.getByText('Para aprobarla falta: el responsable.').count() > 0);

	await fila('Reglamento de la Ley').getByRole('link', { name: 'Editar' }).click(); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1000);
	await foto('fuentes_editar');
	await page.getByLabel('Responsable de mantenerla al día').fill('ZZZ Gerencia de prueba');
	await page.getByRole('button', { name: 'Guardar cambios' }).click(); await page.waitForTimeout(2500);
	await page.goto(lista, { waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
	await fila('Reglamento de la Ley').getByRole('button', { name: 'Aprobar' }).click(); await page.waitForTimeout(800);
	await page.getByRole('dialog').getByRole('button', { name: /confirmar|aprobar/i }).click(); await page.waitForTimeout(1500);
	record('completa: queda aprobada', await fila('Reglamento de la Ley').getByText('Aprobada').count() > 0);

	await fila('Reglamento de la Ley').getByRole('button', { name: 'Apagar' }).click(); await page.waitForTimeout(1500);
	record('se puede apagar', await fila('Reglamento de la Ley').getByRole('button', { name: 'Encender' }).count() === 1);
	await fila('Reglamento de la Ley').getByRole('button', { name: 'Historial' }).click(); await page.waitForTimeout(1200);
	record('el historial muestra los cambios', await page.getByText('ZZZ Gerencia de prueba').count() > 0);
	await foto('fuentes_historial');
	await page.keyboard.press('Escape'); await page.waitForTimeout(600);

	await fila('Sanciones y licencias').getByRole('button', { name: 'Quitar' }).click(); await page.waitForTimeout(800);
	await page.getByRole('dialog').getByRole('button', { name: /confirmar|quitar|borrar/i }).click(); await page.waitForTimeout(1500);
	record('quitada: sale de la lista', await page.locator('tbody tr', { hasText: 'Sanciones y licencias' }).count() === 0);

	await page.goto(`${lista}/crear`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
	record('formulario para agregar', await page.getByText('Qué puede decir CIRA').count() > 0);
	await foto('fuentes_agregar');

	// Control: ¿el mismo aviso aparece en una lista que ya existía?
	const antes = errores.length; await page.goto(`${BASE}/admin/cira-campanas`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
	const control = errores.splice(antes); console.log('CONTROL lista existente:', page.url().replace(BASE, ''), 'tablas', await page.locator('.fi-ta').count(), control.join(' | ') || 'sin errores');
	CONOCIDOS.push(...control);

	const movil = await browser.newContext({ ...devices['Pixel 5'], locale: 'es-VE', storageState: await ctx.storageState() });
	const p2 = await movil.newPage(); p2.on('pageerror', (e) => errores.push('móvil: ' + e.message));
	await p2.goto(lista, { waitUntil: 'networkidle' }); await p2.evaluate(() => window.Alpine?.store('sidebar')?.close?.()); await p2.waitForTimeout(1500);
	const ancho = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
	record('teléfono: sin desbordar la página', ancho <= 1, String(ancho));
	await p2.screenshot({ path: `${OUT}/fuentes_movil.png` });
} catch (e) { record('recorrido completo', false, e.message.slice(0, 400)); await foto('fuentes_error').catch(() => {}); }
const nuevos = errores.filter((e) => !CONOCIDOS.some((c) => e.endsWith(c)));
record('sin errores de JavaScript propios de esta página', nuevos.length === 0, nuevos.slice(0, 3).join(' | ') || undefined);
await browser.close();
writeFileSync(`${OUT}/ux_results.json`, JSON.stringify(results, null, 1));
process.exit(results.every((r) => r.pass) ? 0 : 1);
