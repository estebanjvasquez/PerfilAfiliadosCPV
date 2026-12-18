# Acta TASK-0034: candidato de staging para el corte objetivo del 30/01/2027

| Campo | Valor |
|---|---|
| Fecha | 2026-12-16 |
| Encargo | Propietario, 2026-12-16 (archivo de tarea `docs/orquestador/tasks/0034-staging-candidate-cutover-20270130.md`) |
| Registro | Issue #2: `7778676310` (ciclo 1), `7779478190` (ciclo 2), `7780254134` (n8n staging), `7780456695` (n8n producción), `7781829582` (correo), `7818593172` (sector principal), `7820511343` (aprendizajes y «X»), `7821988437` (mediciones §5g), `7839883296` (latencia B y C), `7840063071` (B en vivo), `7846812273` (benchmark con B en vivo) |
| Veredicto | **Candidato de staging verificado. NO-GO a producción todavía**, por los pendientes de §6 |

## 1. Versiones antes y después

| Componente | Antes | Después | Reversión |
|---|---|---|---|
| Laravel (staging) | `0716be5` | `3b1ec54` (workflow `49849422376`), luego `299c47a` (workflow `49873047776`, alta manual con correo de verificación) | imágenes `pre-t34-0716be5` y `pre-t34b-3b1ec54` + respaldo `t34-20261216T162235Z` en el servidor |
| Worker CIRA | `ad065139` | `03c3ca97` (2026-12-18: mismo código `d836042`, con ubicación cerca de la base; §6 de la evaluación de latencia) | versión `8ce4e0ff` (código `4599217`), ensayada 32/32 |
| n8n CIRA Test (staging) | `2edd390a` | `7147cdc4`, luego `b24b8f8d` (sin aprendizajes, §5d) | respaldos previos fuera del repositorio; cada PUT se ensayó en una copia inactiva |
| n8n CIRA producción (sitio de la Cámara) | `d6baef2f` | `d7ce40c7`, luego `706c8ca5` (sin aprendizajes, §5d) | respaldos previos fuera del repositorio |
| n8n copia duplicada (producción) | activa | desactivada | reactivar |
| Base de datos | — | sin cambios de esquema (0 migraciones pendientes) | — |

Producción de Laravel, `main`, taxonomía, roles reales e infraestructura no se tocaron. Los únicos cambios de datos de afiliados son el sector principal de las empresas (§5c) y el retiro del servicio «X» (§5e), por instrucción expresa del propietario.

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

## 5d. Retiro de la función de aprendizaje de n8n (2026-12-17)

Decisión del propietario: se quitan los aprendizajes. Se verificó que el diccionario de términos **no** puede absorber las reglas que seguían vigentes:
- el diccionario solo traduce palabras de servicio a categorías, y el Worker lo aplica únicamente al texto de búsqueda;
- la ciudad o el estado son un filtro aparte, y la pregunta sobre el autor del asistente no es una búsqueda;
- el flujo de producción no usa ni el Worker ni el diccionario.

Prueba en copias aisladas de staging, con y sin aprendizajes:
- «construcción en el lago»: con aprendizajes, 0 resultados (filtraba por la ciudad «lago»); sin ellos, resultados de todo el país;
- «servicios a pozos en la faja»: sin aprendizajes, no filtra por lugar;
- «¿quién te hizo?»: sin aprendizajes, el asistente respondía mal sobre su autor.

Por eso, con aprobación del propietario:
- se quitó el nodo que leía la tabla de aprendizajes, que se conserva sin cambios en la base;
- las reglas vigentes quedaron como texto fijo del prompt;
- **staging** (`7147cdc4` → `b24b8f8d`): autor del asistente, y «lago» → estado Zulia;
- **producción** (`d7ce40c7` → `706c8ca5`): autor del asistente, «lago», «faja» (Anzoátegui, Guárico y Monagas), «holanda» y la consulta por sector de «servicios de pozos». Su comportamiento no cambia;
- la regla del nombre «Venezuela» ya estaba en el código de las tarjetas.

Verificación antes de publicar, en copias aisladas:
- staging: «lago» → 27 empresas, todas del Zulia;
- producción: «lago» → 26 empresas de Maracaibo, Cabimas y Ciudad Ojeda; «faja» → 17 empresas de Anzoátegui y Monagas;
- ambos flujos: «¿quién te hizo?» → la respuesta institucional, y una búsqueda de servicio normal funciona;
- 0 errores, y ningún nodo de aprendizajes se ejecuta.

**Pendiente:** «faja» en staging. El filtro de lugar del Worker acepta un solo estado; resolverlo requiere zonas con nombre en el Worker, un cambio aparte.

## 5e. Retiro del servicio marcador «X» (2026-12-17)

Decisión de la Cámara, comunicada por el propietario: se quita «X» a las empresas y se elimina del catálogo, en staging y en producción. «X» eran 8 servicios, uno por sector, que significaban «sin servicio concreto en este sector».

Efecto medido en staging antes del cambio:
- 249 vínculos en 235 empresas;
- 222 empresas tenían solo «X»;
- casi siempre el sector ya quedaba cubierto por el sector principal cargado en §5c;
- 17 empresas perdían 27 vínculos con un sector que no era ni su principal ni su secundario.

Por decisión del propietario, a las 15 que tenían el secundario vacío y un solo sector perdido se les pasó ese sector al **secundario**. Las otras 2 pierden ese vínculo.

**Staging (aplicado el 2026-12-17):**
- Una sola transacción con conteos esperados: 15 secundarios, 249 vínculos y 8 servicios borrados, incluidos sus 8 embeddings;
- quedan 0 servicios «X»;
- quedan 259 empresas sin ningún servicio: las 222 que solo tenían «X», más las que ya no tenían servicios;
- se regeneraron los 406 documentos del buscador (`empresas:build-search-documents`);
- respaldo previo en el servidor: `/root/backups/x-20261217/x_antes.json`.

**Producción:**
- Script MySQL entregado al propietario, fuera del repositorio, con pasos de comprobación, respaldo en tablas, cambio en una sola ejecución, verificación y reversión;
- probado en un MySQL 8 desechable con los datos de staging previos al cambio: mismos conteos (8 / 249 / 235 / 27 / 17 / 15), y la reversión devuelve la base exactamente al estado inicial (huella idéntica).

**Producción (ejecutado por el propietario en phpMyAdmin el 2026-12-17):**
- Comprobaciones: los mismos 8 servicios «X» (ids 105–112). Las tres tablas son InnoDB y solo `empresa_sector_service` apunta a `services`. En phpMyAdmin, `DATABASE()` sale vacío al consultar `information_schema`; se usó el nombre de la base.
- Resumen previo: 246 vínculos con «X» en 231 empresas; 13 empresas perdían 23 vínculos de sector; 11 pasan al secundario; respaldo de 454/454 empresas.
- Cambio y COMMIT en una sola ejecución. Verificación: **0** servicios «X», **0** vínculos restantes y **11/11** secundarios aplicados.
- Respaldos en tablas (`cpv_bk_x_*_20261217`) y plan (`cpv_x_*_20261217`): se conservan hasta la confirmación del propietario. La reversión está al final del script.

## 5f. Decisiones de la Cámara sobre los pendientes (2026-12-17, comunicadas por el propietario)

| # | Pendiente | Decisión |
|---|---|---|
| 1 | Sector principal de cada empresa | Corregido según la hoja enviada (§5c) |
| 2 | Servicio real en lugar de «X» | Se quita «X» a las empresas (§5e) |
| 3 | Retiro de «X» del catálogo | Se elimina (§5e) |
| 4 | Criterio de capacidades frente a experiencias | Sin decisión |
| 5 | Glosario regional, términos en inglés y siglas | Sin decisión |
| 6 | ¿La Cámara aparece como empresa? | Sí, se usa como ejemplo |
| 7 | Señalar resultados que sobran o faltan | Sin decisión |
| 8 | Solicitudes de categoría nuevas (3) | Fueron pruebas pedidas a empresas en staging; no pasan a producción |
| 9 | Categorías fuera del alcance de la Cámara | Las decide el administrador |
| 10 | Evaluadores definitivos | Lorenzo |
| 11 | Fechas de la prueba de aceptación | Pendiente |
| 12 | Canal de incidencias y firmante del acta | Pendiente |
| 13 | Firma del acta de aceptación | Pendiente para el final |
| 14 | Rol «administrador_perfil» para el usuario del administrador | Listo |
| 15 | Aplicar al catálogo lo aprobado en la cola de propuestas | Autorizado |
| 16 | Correspondencia de roles para usuarios migrados de producción | Aprobada |
| 17 | ¿Conservar las categorías CPV curadas en pruebas para las empresas migradas? | **No** |
| 18 | Ubicación y acceso del buscador en la web, y acceso al administrador de WordPress | **Público** para todos, en la misma dirección actual `https://camarapetrolera.org/cira/` (WordPress con Divi). Acceso al administrador de WordPress: sin definir |
| 19 | Ventana de corte (producción en solo lectura unas horas) | Sin decisión |

## 5g. Mediciones con infraestructura temporal (2026-12-17, aprobadas por el propietario)

**Entorno.** Las dos mediciones usaron la misma infraestructura temporal:
- un clon de la base de staging en el VPS de staging, con usuarios y contactos anonimizados y las bitácoras de CIRA vaciadas;
- un rol de solo lectura con TLS obligatorio, expuesto en un puerto temporal;
- una configuración temporal de Hyperdrive;
- dos versiones de vista previa del Worker, sin tráfico: S apunta a Supabase y V al clon;
- copias aisladas del flujo de n8n de staging, sin registro de búsquedas.

El Worker en vivo y los flujos en vivo no cambiaron.

**Limpieza (21:40Z).** Se retiró todo y se comprobó:
- clon, redes y contraseñas borrados; el puerto queda cerrado desde fuera;
- configuración de Hyperdrive borrada;
- copias de n8n borradas;
- el Worker en vivo sigue en `ad065139` al 100 %.

### A/B de CIRA: Supabase frente a PostgreSQL en el VPS

Solo cambió el origen de PostgreSQL. Las consultas fueron las 40 del benchmark de referencia más las E3; cada una se ejecutó en frío y con caché, 80 por brazo, intercaladas.

| p50 | Supabase (S) | VPS (V) |
|---|---|---|
| Nodo del Worker, en frío | 2,56 s | 2,26 s |
| Nodo del Worker, con caché | 0,77 s | 0,75 s |
| Total en n8n, en frío | 5,34 s | 5,42 s |
| Total en n8n, con caché | 4,21 s | 4,28 s |

**Tiempos.**
- La diferencia pareada en el nodo del Worker es de 0,12 s de mediana a favor del VPS (76 pares).
- El tiempo total no mejora de forma medible: lo domina el agente de n8n.

**Resultados.** Hubo 65 pares con los mismos parámetros de búsqueda:
- 63 dieron la misma lista de empresas en el mismo orden;
- 1 dio las mismas 89 empresas en otro orden (empates);
- en 1, el brazo S falló en el Worker.

En los otros 11 pares, los parámetros difieren por la variación del modelo, no de la base.

**Errores.** S tuvo 3 y V tuvo 1. Fueron transitorios: el Worker o el nodo MCP del agente.

**Lectura.** Llevar la base al VPS no cambia los resultados de CIRA y ahorra como mucho 0,1–0,3 s en el Worker. La decisión de §6 n.º 11 depende del ahorro en el panel, no de CIRA.

### Propuesta aplicada → tarjeta en CIRA, recorrido completo

El recorrido fue webhook de n8n → agente → Worker V → Hyperdrive → clon.

**Método.** Se hicieron 5 rondas, cada una con un alias ficticio distinto que no existía en la base, sobre un término del diccionario que lleva a una empresa ficticia de QA. Cada ronda siguió estos pasos:
1. consulta previa;
2. espera de 70 s para que venza el caché;
3. aplicación del alias con el código de Laravel;
4. consultas repetidas hasta ver la tarjeta;
5. retiro del alias y consultas hasta que la tarjeta desaparece.

| Ronda | Antes | Tarjeta visible | Tarjeta retirada |
|---|---|---|---|
| 1 | sin tarjeta | 1.ª consulta, +10,9 s | +66,4 s |
| 2 | sin tarjeta | 1.ª consulta, +11,9 s | +67,5 s |
| 3 | sin tarjeta | 1.ª consulta, +9,4 s | +66,8 s |
| 4 | sin tarjeta | 1.ª consulta, +16,8 s | +59,0 s |
| 5 | sin tarjeta | 3.ª consulta, +29,1 s | +56,9 s |

Los segundos se cuentan desde que se aplica o retira el alias hasta que termina la consulta que lo muestra, e incluyen el tiempo de respuesta de CIRA.

**Lectura.**
- Si la misma consulta no se hizo en el último minuto, lo aplicado aparece en la primera búsqueda (4 de 5 rondas).
- Si se hizo, el resultado anterior puede seguir hasta unos 60 s, que es el caché por defecto de Hyperdrive; la configuración de producción del Worker usa el mismo caché. Eso es lo que muestra la columna de retiro: la consulta se había hecho justo antes.
- En la ronda 5, las dos primeras consultas respondieron en 5,5 s sin tarjeta, y la tercera la mostró. Esas ejecuciones se borraron con la copia, así que no se puede decir si el agente no buscó o si el Worker falló.

## 6. Pendientes y dueños

| # | Pendiente | Tipo | Dueño |
|---|---|---|---|
| 1 | Correo real por SMTP. Verificación: **PASS** (§5b). Recuperación de contraseña y por RIF: **PASS parcial** (Issue #2 `7820719452`), probada con el servicio interno: el mensaje llega a Recibidos y el enlace abre el formulario correcto. Falta enviar la solicitud desde el formulario público (Turnstile rechazó la sesión de prueba) y confirmar el cambio de contraseña | Prueba | Propietario (navegador normal, cuenta ficticia) |
| 2 | Descarga autenticada de PDF/XLS a través de Cloudflare, sin caché entre sesiones | Prueba | Propietario |
| 3 | Tiempo hasta que una propuesta aplicada aparece en CIRA. Entorno aislado: **5/5**, mediana **0,45 s** del guardado a la tarjeta, y la reversión también pasa 5/5 (Issue #2 `7820719452`). Recorrido completo webhook → agente → Worker (§5g): visible en la primera consulta en 4/5 rondas; con la misma consulta hecha en el último minuto, hasta unos 60 s por el caché de Hyperdrive. **Cerrado**: el propietario acepta el margen del caché (2026-12-18). Sigue abierto acelerar el flujo: [EVALUACION_LATENCIA_Y_SENALES.md](EVALUACION_LATENCIA_Y_SENALES.md) | Decisión tomada | Propietario |
| 4 | Asociar G2-08, G4-02, G7-01 y G7-04 a empresas | Criterio | Propietario / Cámara |
| 5b | «faja» en staging: zonas con nombre en el filtro de lugar del Worker (§5d) | Corrección | Agente, si el propietario lo autoriza |
| 6 | F-SEC01-03 (permisos de catálogos del rol de afiliado) | Decisión | Propietario |
| 7 | Cabeceras de endurecimiento HTTP | Decisión | Propietario |
| 8 | T24-01 («Eliminar» de la lista de usuarios) | Decisión / corrección | Propietario |
| 9 | Rotación de credenciales | Autorización | Propietario |
| 10 | G4–G9 y decisiones D2–D6; pendientes de la Cámara sin decisión (§5f: 4, 5, 7, 11, 12, 19; del 18, el acceso a WordPress) | Validación | Propietario + Cámara |
| 11 | Rendimiento: PostgreSQL en el mismo VPS que Laravel ahorra 0,8–1,9 s por pantalla del panel frente a Supabase (Issue #2 `7820719452`). Decidir si se acerca la base a Laravel. A/B de CIRA (§5g): los mismos resultados y 0,1–0,3 s menos en el Worker, sin cambio medible de punta a punta; para CIRA, la ubicación de la base es indiferente. Acelerar el flujo: el Worker ubicado cerca de la base ahorra ≈1 s por búsqueda sin cambiar resultados; las cuatro señales bajan la calidad (22 → 20 PASS). Ver [EVALUACION_LATENCIA_Y_SENALES.md](EVALUACION_LATENCIA_Y_SENALES.md) §6 | Decisión | Propietario |
| 12 | Corte de CIRA web: que `https://camarapetrolera.org/cira/` use el flujo nuevo y que el CORS de ese flujo admita el dominio de la Cámara (hoy solo admite staging). La página sigue pública | Corte | Agente + acceso a WordPress |

## 7. Condiciones para el GO de producción

Las cuatro se exigen juntas:
- aceptación de la Cámara;
- bloqueos altos y críticos resueltos;
- reversión verificada;
- **autorización expresa del propietario**.

A la fecha de esta acta, la reversión está ensayada en staging (§3). Las otras tres condiciones no están cumplidas.
