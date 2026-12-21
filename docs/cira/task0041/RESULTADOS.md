# TASK-0041: configurador del buscador de CIRA Test (resultados)

Estado: **DEPLOYED_FOR_OWNER_UAT** (2026-12-21). Solo CIRA Test: producción y `main` no cambian.

## Qué quedó en vivo

| Pieza | Antes | Ahora | Código |
|---|---|---|---|
| Worker `perfilafiliados-mcp` | `49fe01e3` | `36e78837`, `0962a3f9`, `d360014e` y luego **`6db3ccd9`** | rama `feat/t41-configurador` (`9926162`, `ab9113b`, `f262815`, `e7112d3`), desde `feat/t40-regiones-campos` @ `57c52a0`, sin fusionar |
| Laravel staging (`feature/upgrade-filament-v3`) | `e77af77` | `2a99b78`, `3917628` y luego **`c3d23a6`** | rama `feat/t41-configurador-buscador`, avance rápido; workflows `50837996366`, `50839165232` y `50847639802` |
| Base de datos (Supabase de staging) | batch 68 (141 migraciones) | batch **69**: `cira_config_propuestas`, `cira_config_ajustes` (RLS activa, sin acceso de `anon`/`authenticated`) y el permiso `configure_cira_search` para `administrador_perfil` | |
| CIRA Test `zbVLoCdR09IA9yQK` | `89b75a77` | **`ff553344`** | [`build_t41.mjs`](build_t41.mjs), [`publish_t41.mjs`](publish_t41.mjs) |

**Credencial nueva.** Staging no tenía `MCP_EMBED_URL` ni `MCP_EMBED_TOKEN`. El token de `/embed` no se rotó, porque es
una credencial en uso. Se creó un token propio del configurador:
- en el Worker, el secreto `CIRA_CONFIG_TOKEN`;
- en el `.env` de staging, `CIRA_CONFIG_URL` y `CIRA_CONFIG_TOKEN`.

Las rutas del panel aceptan ese token o el de `/embed`. El valor no se imprimió ni está en el repo.

**Límite de frecuencia** (pedido del propietario, 2026-12-21). Si el token se filtra, el límite impide usar las rutas del
panel para saturar el buscador, que también usa producción.

- **Límites:** `/cira-config/vista-previa` 3 por minuto (era 6; el propietario lo bajó y descartó el Durable Object); `/cira-config/inventario` 20 por minuto. Se aplican con los
  bindings `[[ratelimits]]` de Cloudflare; al pasarse, la ruta responde 429 con `Retry-After: 60`.
- **En el panel:** la propuesta queda en borrador con el mensaje «Se alcanzó el límite de vistas previas por minuto…».
- **Precisión:** el límite es **aproximado**. Cloudflare cuenta por ubicación y sincroniza con retraso. Medido desde
  staging:
  - 60 llamadas seguidas al inventario: 54 pasaron y 6 recibieron 429;
  - 20 vistas previas seguidas en 28 s, con límite 6: 17 pasaron;
  - 20 vistas previas seguidas en 32 s, con límite 3: 18 pasaron.

  Bajar el límite no cambió el resultado: corta tarde y solo frena abusos sostenidos. El propietario eligió el límite
  aproximado y descartó el Durable Object, que sería exacto pero impide revertir el Worker con un solo comando.
- **Pruebas:** Worker 33/33; filtro CIRA de Laravel en `c3d23a6`: OK (44 pruebas, 581 aserciones).

## Cómo funciona

- **Pantalla:** CIRA → «Configurador del buscador» (`/admin/cira-busquedas/configurador`). Tiene tres partes:
  - el chat con la IA;
  - las fuentes y sus pesos;
  - los ajustes activos, con su historial.
- **Quién la ve:** el rol privilegiado del panel o quien tenga el permiso `configure_cira_search` (lo tiene
  `administrador_perfil`).
- **Qué hace la IA:** traduce la instrucción en cambios concretos y los valida contra el inventario del Worker. Corre
  las consultas de prueba con la configuración vigente y con el borrador, y muestra qué empresas entran y salen.
  Nada se aplica sin «Aprobar»; cada cambio queda registrado y se puede revertir. La IA usa el proveedor, la clave y el
  presupuesto diario de «Configuración del análisis con IA».
- **Qué se puede ajustar:**
  - interruptores y pesos de las 11 fuentes;
  - mapa de lugares: alias, frases que no son lugar, complementos, registros y regiones nuevas, estados de sede por
    región, registros desactivados;
  - vocabulario: equivalencias y categorías CPV;
  - reglas del agente: hasta 25, con 4000 caracteres en total.
- **Cómo llega a CIRA Test:**
  - el flujo manda `perfil: "test"` a `search_empresas`. El Worker lee la configuración aprobada y la guarda en caché
    60 s, así que un cambio tarda hasta un minuto en verse;
  - un nodo nuevo, «CIRA Config Reglas» (GET `/cira-config/reglas`, token MCP, 3 s de límite), suma las reglas
    aprobadas **al final** del prompt;
  - si esa lectura falla, el flujo sigue como antes.
- **Producción:** no manda el perfil, así que no cambia.

## Verificación

| Prueba | Resultado |
|---|---|
| Worker: pruebas de lugares, filtro, ajustes del mapa y configuración | 76/76, 40/40, 44/44, 29/29; `tsc` limpio |
| Worker temporal contra el vivo (`49fe01e3`), sin perfil: corpus de regresión (32 consultas) + 9 de humo con lugar | **41/41 idénticas** (mismas empresas, mismo orden, mismo lugar). Con `perfil: "test"` y sin ajustes: 41/41 iguales. Worker temporal borrado |
| Rutas `/cira-config/*` en el Worker temporal | Tokens equivocados → 401. Inventario: 11 fuentes, mapa con 63 registros y 6 regiones. Vista previa: apagar las fuentes semánticas («camion chupon» 1 → 0), sin sede por región (Lago 7 → 6), equivalencia «chuto → gandola» (0 → 7), ajuste inválido descartado, borrador inválido → 400 |
| Laravel, ejecutor de pruebas aislado | Suite completa en `2a99b78`: **OK (863 pruebas, 9272 aserciones)**. Filtro CIRA en `3917628`: **OK (43 pruebas, 578 aserciones)**. Migraciones aplicadas en la base desechable |
| Staging tras el despliegue | Batch 69 aplicado, tablas y permiso presentes. El panel lee el inventario del Worker (11 fuentes, mapa `2026-12-18+r1`, 6 regiones). La página sin sesión redirige al inicio de sesión. No hay errores nuevos en el log |
| Benchmark n8n (125 consultas por variante, copias aisladas sin registro; V0 = `89b75a77`, T41 = el flujo nuevo) | p50 n8n: total 5,27 → 5,21 s; frío 5,47 → 5,19 s; caché 5,27 → 5,49 s (+0,22 s; límite +0,3 s). El nodo de reglas cuesta 0,29 s de p50 (p90 0,48 s), compensado por el ruido del resto |
| Calidad | Golden de TASK-0034: 23/31 en las dos, con las mismas fallas. Mismos resultados en 119/125. Las 6 diferencias vienen de parámetros distintos elegidos por el modelo, ninguna con los mismos parámetros. Sin voseo en ninguna de las 250 respuestas |
| De punta a punta en staging (usuario temporal ZZZ, copia aislada de CIRA Test sin registro) | Ver abajo. Usuario y copia borrados; configuración de vuelta a cero |

**Prueba de punta a punta:**

1. **«El Lago debe incluir Zulia…»:** la IA respondió que eso ya está vigente y no propuso cambios (aparece como «Sin
   propuesta»). Costo: 0,034 USD.
2. **«Cuando alguien busque "chuto" se refiere a una gandola…»:** la IA propuso una equivalencia «chuto → gandola». La
   vista previa mostró que «chuto» pasa de 0 a 7 empresas. Costo: 0,036 USD.
   - Antes de aprobar, CIRA Test no daba resultados.
   - Tras aprobar, CIRA Test mostró 7 empresas (6 por servicio y 1 por experiencia).
   - Tras revertir, CIRA Test volvió a no dar resultados.
3. **Apagar «Servicios», «Experiencias» y «Categorías CPV» por significado (cambio manual):** la vista previa mostró
   «camion chupon» 1 → 0.
   - Tras aprobar, CIRA Test dio 0 resultados, y el Worker sin perfil (el camino de producción) siguió dando 1.
   - Tras revertir, CIRA Test volvió a mostrar TOTAL CLEAN, C.A.
4. **Historial que queda en staging:** 3 propuestas de prueba (1 «Sin propuesta», 2 «Revertida»). Las fuentes y los
   ajustes están en su valor por omisión.

## Reversión

En este orden (primero n8n, para que CIRA Test deje de pedir el perfil y las reglas):

1. **CIRA Test:** `node docs/cira/task0041/publish_t41.mjs revertir <respaldo>`. El respaldo
   `zbVLoCdR09IA9yQK_89b75a77_t41-base.json` está en `~/.cpv/n8n_backups/`, fuera del repo.
2. **Worker:** `npx wrangler rollback 49fe01e3-2e64-42e7-987a-527b65656639 --name perfilafiliados-mcp`. Para quitar solo el
   límite de frecuencia: `npx wrangler rollback 0962a3f9-a1e7-4dce-b6b9-b2a4cffc0f22 --name perfilafiliados-mcp`. El secreto
   `CIRA_CONFIG_TOKEN` puede quedar; el código anterior lo ignora.
3. **Laravel staging:**
   - `php artisan migrate:rollback --step=1` (batch 69: borra las dos tablas y retira el permiso);
   - imagen `perfilafiliados-app:pre-t41-e77af77`, o reset de la rama a `e77af77`;
   - quitar del `.env` las dos líneas `CIRA_CONFIG_*`.

   El respaldo completo está en `/root/backups/t41-20261221T154637Z`: commit, imagen, `.env`, migraciones,
   `pg_dump -Fc -n public` con sha256 y 0 errores.

Para deshacer un ajuste no hace falta revertir nada de esto: el botón «Revertir» de la pantalla lo hace.

## Pendiente (no autorizado en esta tarea)

- UAT del propietario en la pantalla.
- Fusionar las ramas del Worker (`feat/t40-regiones-campos`, `feat/t41-configurador`).
- Llevar el configurador a producción (`main`, Filament v2, MySQL).
- Opcional: guardar las reglas en caché dentro de n8n para ahorrar los 0,29 s del nodo nuevo.
