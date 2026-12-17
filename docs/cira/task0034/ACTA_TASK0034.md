# Acta TASK-0034: candidato de staging para el corte objetivo del 30/01/2027

| Campo | Valor |
|---|---|
| Fecha | 2026-12-16 |
| Encargo | Propietario, 2026-12-16 (archivo de tarea `docs/orquestador/tasks/0034-staging-candidate-cutover-20270130.md`) |
| Registro | Issue #2: `7778676310` (ciclo 1), `7779478190` (ciclo 2), `7780254134` (n8n staging), `7780456695` (n8n producción) |
| Veredicto | **Candidato de staging verificado. NO-GO a producción todavía**, por los pendientes de §6 |

## 1. Versiones antes y después

| Componente | Antes | Después | Reversión |
|---|---|---|---|
| Laravel (staging) | `0716be5` | `3b1ec54` (workflow `49849422376`), luego `299c47a` (workflow `49873047776`, alta manual con correo de verificación) | imágenes `pre-t34-0716be5` y `pre-t34b-3b1ec54` + respaldo `t34-20261216T162235Z` en el servidor |
| Worker CIRA | `ad065139` | `ad065139` (sin cambios) | versión `8ce4e0ff` (código `4599217`), ensayada 32/32 |
| n8n CIRA Test (staging) | `2edd390a` | `7147cdc4` | respaldo previo fuera del repositorio; PUT ensayado en copia inactiva |
| n8n CIRA producción (sitio de la Cámara) | `d6baef2f` | `d7ce40c7` | respaldo previo fuera del repositorio |
| n8n copia duplicada (producción) | activa | desactivada | reactivar |
| Base de datos | — | sin cambios de esquema (0 migraciones pendientes) | — |

Producción de Laravel, `main`, taxonomía, roles reales e infraestructura no se tocaron. El único cambio de datos de afiliados es el sector principal de las empresas (§5c), aplicado en staging y en producción por instrucción expresa del propietario.

## 2. Cambios entregados en staging (ciclo 1)

| Ref. | Cambio | Prueba |
|---|---|---|
| dec11b0 | Detección de consultas fuera de sector con regresión dirigida; «floristería» con tilde ahora se reconoce | prueba nueva en `CiraSearchPanelTest` |
| CU-02 | El manual ya no afirma que el sistema no envía correos | revisión del texto |
| CU-03 | La pantalla de verificación tras un cambio de correo no habla de «cuenta nueva» | `EmailVerificationFlowTest` |
| PF-03 | JoinViews ya no da error 500 sin datos; la acción PDF solo aparece con empresa elegida | `ExportAccessTest`; la lista de fallos conocidos de `AccessMatrixTest` quedó vacía |

Suite completa en el ejecutor aislado: **839/839**. Preflight: avance directo, 0 migraciones. Smoke posterior: respuestas 200/302, sin errores ni 5xx nuevos.

## 3. Seguridad y reversión (ciclo 2, sin cambios en vivo)

| Control | Resultado |
|---|---|
| Restauración fuera de staging | Las 13 vistas son idénticas al vivo (catálogo y huellas de filas); `anon`/`authenticated` denegados en 13/13 |
| Exportaciones XLSX (6) y acceso por rol en el clon | OK; permitir/denegar correcto por rol |
| B-05/B-06 recuperación de cuenta (correo y RIF) | PASS con buzón ficticio (no es una entrega SMTP real) |
| Ciclo de propuestas en el clon | PASS; el catálogo (9 tablas) queda idéntico antes y después |
| Reversión de Laravel | Ambas imágenes arrancan; 0 migraciones pendientes; modo mantenimiento 503 y vuelta |
| Reversión de Worker | 32/32 en la versión viva y en la de reversión |
| Reversión de n8n | Ensayada en copia inactiva; huellas coinciden |
| Bloqueos de E2 | Vistas endurecidas; PHP 8.2.35; `delete_user` solo en `super_admin`; F-SEC01-03 sigue presente; cabeceras: solo HSTS; rotación de credenciales bloqueada (no autorizada) |
| Hallazgos de n8n | Corregidos en staging y en producción con autorización del propietario; detalle por canal privado |

## 4. Medición de CIRA

| Medida | Resultado |
|---|---|
| Casos técnicos del Worker | 32/32 |
| Benchmark de referencia (35 casos) | 31 con empresas asociadas: **23 PASS / 8 FAIL**; 0 peores que V1b, 1 mejor. Sin asociación: G2-08, G4-02, G7-01, G7-04 |
| Casos web E3 | 9/9 |
| Latencia de punta a punta (40 búsquedas) | p50 **5,6 s** en frío / **4,3 s** con caché; p95 9,7 s en ambos |
| Latencia del Worker | p50 2,2 s en frío / 0,7 s con caché |
| Costo del modelo | **0,00057 USD por búsqueda** (cota superior: n8n no informa los tokens en caché) |

Las consultas reales de usuarios no formaron parte del benchmark ni se enviaron a otro proveedor.

## 5. Confirmación del propietario

El 2026-12-16, después de las correcciones de n8n, el propietario probó búsquedas reales en CIRA Test y en el sitio de la Cámara: **todo responde correctamente**.

## 5b. Correo de verificación: prueba del propietario y corrección del alta manual

Prueba del propietario (2026-12-16) en staging `3b1ec54` con buzones de prueba:

| Flujo | Envío | Recepción | Carpeta | El enlace completa la verificación |
|---|---|---|---|---|
| Registro público | Sí | Sí | **Spam** | pendiente de registrar |
| Alta manual desde el panel | **No** (defecto: `CreateUser` no llamaba al envío) | — | — | — |

Corrección `299c47a` (rama `feat/panel-busquedas-cira`):
- el alta manual envía **un solo** correo de verificación, por la misma vía que el registro público, y solo **después de confirmar la transacción** de la cuenta;
- si la creación se revierte, no sale ningún correo;
- un fallo de envío no deja como error una cuenta ya creada: se registra y se avisa al administrador;
- los permisos y roles no cambian.

Regresiones: alta correcta (1 correo enviado tras el commit, el enlace verifica, roles conservados) y alta revertida (sin cuenta ni correo).

Despliegue en staging (2026-12-16): `3b1ec54` → **`299c47a`** con el workflow `49873047776`.
- Suite completa: 841/841.
- Preflight: avance directo, 0 migraciones.
- Reversión disponible en la imagen `pre-t34b-3b1ec54`.
- Smoke: `/`, `/admin/login` y `/admin/register` responden 200; sin 5xx, sin modo mantenimiento, 0 migraciones pendientes.

Verificación del propietario con buzones de prueba después del despliegue (`299c47a`, 2026-12-16, hora de Madrid):

| Flujo | Cuenta de prueba | Envío | Recepción | Carpeta | El enlace completa la verificación | Resultado |
|---|---|---|---|---|---|---|
| Alta manual → Gmail | 3956 | Sí, 1 correo | 19:38:28 | Recibidos | Sí | **PASS** |
| Registro público → Gmail | 3957 | Sí, 1 correo | 19:38:47 | Recibidos | Sí | **PASS** |
| Registro público → Hotmail | 3958 | Sí, 1 correo | 19:41:38 | Correo no deseado | Sí | **PASS** (con observación) |

Los tres mensajes salieron del buzón institucional del dominio `camarapetrolera.org` y pasaron **SPF, DKIM y DMARC**. Extracto de `Authentication-Results` en Outlook: `spf=pass`, `dkim=pass header.d=camarapetrolera.org`, `dmarc=pass`.

**Observación (no es un defecto del sistema):** en Hotmail el mensaje llegó a «Correo no deseado» porque ese buzón está configurado para confiar solo en los remitentes de su lista de seguros. Es una regla del buzón receptor, no un fallo de autenticación. Para el lanzamiento, conviene que el instructivo a los afiliados pida revisar la carpeta de no deseados y agregar al remitente a contactos o remitentes seguros.

Nota: el DNS público muestra dos registros SPF en `camarapetrolera.app`, un dominio que **no interviene** en estos envíos. Queda como observación de DNS fuera de este encargo.

## 5c. Sector principal de las empresas (D1)

Origen: hoja de sectores actualizada que entregó el propietario el 2026-12-16 (441 empresas; queda fuera del repositorio). Hay instrucción expresa del propietario de aplicarla en staging y en producción.

Equivalencias aprobadas por el propietario (no se crean ni se renombran sectores):
- «SERVICIOS TÉCNICOS Y TECNOLÓGICOS» → SERVICIOS TECNOLÓGICOS;
- «CONSTRUCCIÓN Y MONTAJE» → CONSTRUCCIÓN;
- «OPERADORES DE EXPLORACIÓN Y PRODUCCIÓN» → OPERADORES.

**Staging (aplicado el 2026-12-16 ~19:07Z):**
- Se llenó el sector principal **solo donde estaba vacío**: **186/186** actualizadas y verificadas, dentro de una transacción de todo o nada.
- Ningún valor existente se sobrescribió y el sector secundario no se tocó.
- 215 empresas ya tenían el mismo valor.
- Quedaron 6 empresas sin sector principal (antes 192). Tres de ellas chocaban: la hoja les asigna como principal su sector secundario actual, y el sistema exige que sean distintos.
- **Alineación con producción (2026-12-17, por instrucción del propietario):** en producción esas 3 empresas tienen ese sector como principal y el secundario vacío. En staging se copió lo mismo en una transacción que solo cambiaba filas sin alterar desde la revisión (3/3).
- Sin sector principal quedan **3**: la Cámara y la empresa modelo, que en la hoja figuran «Sin configurar», y 1 empresa ficticia de QA.
- 34 filas de la hoja corresponden a empresas que existen en producción pero no en staging.
- Respaldos previos en el servidor, en `/root/backups/sectores-20261216T190702Z/`: `antes.json` (carga inicial) y `alinear_3_antes_20261217.json` (alineación).
- El Worker de CIRA lee este campo en cada búsqueda: el sector principal declarado sube a las empresas dedicadas a ese sector (nivel 0).

**Producción:** no hay acceso directo a su base. Se entregó al propietario un script MySQL fuera del repositorio con estos pasos:
1. Comprobaciones de solo lectura.
2. Respaldo en una tabla.
3. Actualización en transacción, solo sobre sectores vacíos.
4. Verificación de conteos.
5. Reversión.

El script se probó completo en un MySQL 8 desechable con los datos previos de staging y dio los mismos conteos (186 / 3 / 6). La prueba detectó y permitió corregir un choque de collation.

**Producción (ejecutado por el propietario en phpMyAdmin el 2026-12-17):**
- Comprobación 2a: los 8 nombres de sector resuelven a un sector de producción, sin ningún NULL; suman 438 filas.
- Comprobación 2b: 0 ids inexistentes, 304 ya iguales, 0 con otro sector, 0 en conflicto con el secundario, 134 por actualizar.
- Respaldo `cpv_bk_sector_principal_20261216`: 454 filas, es decir, todas las empresas de producción.
- La actualización y el COMMIT se ejecutaron en una sola ejecución, porque phpMyAdmin abre una conexión nueva en cada ejecución.
- Verificación: **438/438** empresas de la hoja coinciden con su sector principal (304 previas + 134 nuevas). Las 16 empresas de producción que no están en la hoja no se tocaron. Sin sector principal quedan **2** empresas en producción.
- En producción no hubo conflictos con el sector secundario: las 3 empresas que chocaban en staging no chocan allí.
- Reversión disponible desde la tabla de respaldo, que se conserva hasta la confirmación del propietario.

## 6. Pendientes y dueños

| # | Pendiente | Tipo | Dueño |
|---|---|---|---|
| 1 | Entrega real de correo por SMTP: la **verificación queda en PASS** (§5b); falta la recuperación de contraseña y por RIF | Prueba | Propietario (buzón y cuenta de prueba) |
| 2 | Descarga autenticada de PDF/XLS a través de Cloudflare, sin caché entre sesiones | Prueba | Propietario |
| 3 | Tiempo hasta que una propuesta aplicada aparece en CIRA | Prueba | Propietario + agente |
| 4 | Asociar G2-08, G4-02, G7-01 y G7-04 a empresas | Criterio | Propietario / Cámara |
| 5 | Retirar la función de aprendizaje de n8n (ahora la controla el diccionario de términos) | Decisión | Propietario (2026-12-17) |
| 6 | F-SEC01-03 (permisos de catálogos del rol de afiliado) | Decisión | Propietario |
| 7 | Cabeceras de endurecimiento HTTP | Decisión | Propietario |
| 8 | T24-01 («Eliminar» de la lista de usuarios) | Decisión / corrección | Propietario |
| 9 | Rotación de credenciales | Autorización | Propietario |
| 10 | G4–G9 y decisiones D1–D6 | Validación | Propietario + Cámara |

## 7. Condiciones para el GO de producción

Las cuatro se exigen juntas:
- aceptación de la Cámara;
- bloqueos altos y críticos resueltos;
- reversión verificada;
- **autorización expresa del propietario**.

A la fecha de esta acta, la reversión está ensayada en staging (§3). Las otras tres condiciones no están cumplidas.
