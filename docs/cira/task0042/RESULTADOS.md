# TASK-0042: CIRA conversacional con análisis de intención. Comparación A/B/C en staging aislado

Fuente: Issue #2, comentario `7919814415`. Estado: **READY_FOR_REVIEW**, sin despliegue. No sustituye ningún chat
activo, no toca producción y no se fusiona nada.

## 1. Veredicto

**C cumple los márgenes de calidad y de coste, pero no el de latencia. No se recomienda todavía sustituir B por C;
la decisión es de Esteban.**

**Calidad:**
- En el lote reservado, C resuelve el 98,3 % de los casos, frente al 45 % de B y el 70,4 % de A (que tiene 6 casos
  bloqueados). La mejora sobre B es de 53 puntos; el margen era 10.
- En el global, C resuelve el 99,6 % (225 de 226), B el 81,0 % y A el 65,5 %.
- C no tuvo ningún bloqueante en ninguna familia:
  - 0 requisitos perdidos (B: 28 turnos; A: 13);
  - 0 búsquedas con aclaración pendiente;
  - 0 errores disfrazados de vacío (B: 4);
  - 0 sesiones cruzadas.
- Ninguna familia visible baja frente a B: T, I y E3 quedan al 100 %, y D sube de 42,9 % a 100 %.
- P@5 de I: C 0,52 y B 0,55, una diferencia de −0,03, dentro del margen de −0,05.

**Coste:**
- C gasta 2.481 tokens por turno, frente a 6.825 de B, con el mismo modelo y una sola llamada.
- Por tarea resuelta: 2.934 tokens de C frente a 9.921 de B, es decir, 0,30 veces.
- C produce más tokens de salida: 425 por turno frente a 247. Aun si la salida costara 4 veces la entrada, C seguiría
  en torno a 0,5 veces B.

**Latencia, que no cumple:**
- p50: 7,07 s de C frente a 5,06 s de B, 1,40 veces (margen 1,25).
- p95: 13,4 s frente a 9,4 s, 1,43 veces (margen 1,30).
- La causa es el intérprete: 4,5 s de mediana frente a 3,2 s del agente de B, por el JSON completo que escribe.
- La búsqueda en el Worker es igual en los dos: 1,1 s.

**Lo que A hacía mejor:**
- En Cabimas encontraba las 2 empresas con sede; C lo conserva y B no (falso vacío).
- Su P@5 en I es de 0,72, pero con 21 falsos vacíos. El orden de las empresas lo decide el recuperador, que es el mismo
  en B y en C: esa precisión no la mejora la etapa de intención.
- Es más rápido: 4,95 s de p50.

**Siguiente paso propuesto:**
- reducir la salida del intérprete (omitir las claves vacías y la voz cuando no se busca);
- medir de nuevo con otro lote reservado, porque el actual ya se usó.

## 2. Qué se comparó

| Motor | Qué es | Versión |
|---|---|---|
| A | Copia del chat viejo (`Z2OvMPk0zj2MSYwL` `706c8ca5`, `gpt-5.6-luna`, SQL sobre `ChatView`) | n8n `SZ9QLVqNbrnKxRZV` |
| B | Copia del chat actual (CIRA Test `zbVLoCdR09IA9yQK` `ff553344`, `gpt-6-luna`, Worker) sin cambios de comportamiento | n8n `9idnoVLqyx754Rra` |
| C | Candidato: intérprete + compilador determinista + filtros tipados | n8n `24jpSCEh8GmvJnVK` |
| Worker de B y C | Copia aislada `perfilafiliados-mcp-t42-prueba` `9ec00e6c` (rama `feat/t42-filtros` `f0e0719`) | sin `filtros`, idéntica al vivo `6db3ccd9`: 41/41 |

**Aislamiento:**
- webhooks propios;
- memoria en proceso en lugar de `chat_memory`;
- sin `CIRA_log` ni registro de búsquedas;
- nada llama a producción;
- B y C usan el mismo recuperador: la copia del Worker.

**Cómo se reproduce A sin producción:**
- las herramientas de catálogo son herramientas de código con el catálogo de staging;
- la copia se detiene antes de la consulta y devuelve la cláusula `WHERE`;
- el corredor ejecuta esa cláusula en una MySQL 8 desechable sin red (`t42-mysql`, `--network none`) con datos de
  staging.

**Diferencias declaradas de A:**
- `ChatView` está reconstruida por analogía con `catalogoView`, porque su definición de producción no es accesible;
- su latencia no incluye la consulta MySQL ni el armado de tarjetas;
- sus respuestas con resultados no se generan como texto.

## 3. Cómo funciona C

```
Webhook → Pre → reglas del configurador → Estado (sesión) → Intérprete (1 llamada, JSON) → Compilar (determinista)
   → buscar/detalle: Worker copia (filtros obligatorios) → Verificar → tarjetas de B / sin resultados de B → Final
   → aclarar / conversar / limitación / fuera de alcance / fallo técnico → Final
```

- **Intérprete** (`c/prompt_interprete.txt`, esquema `t42-intencion-1`):
  - recibe el turno y el estado mínimo confirmado: búsqueda vigente, tarjetas mostradas y pregunta pendiente;
  - devuelve tipo, cambio (nueva, añadir, sustituir, quitar, corregir, reiniciar, más, responde a la aclaración),
    actividad, relación, sector, lugares con su relación (sede, trabajos, zona atendida, sin precisar), exclusiones,
    periodo, empresa, ambigüedad, inferido y voz;
  - no elige herramientas ni campos;
  - es una sola llamada al modelo: no hay segunda generación.
- **Compilar** (`c/compilar.js`):
  - valida el esquema y rechaza campos y valores desconocidos (quedan en la traza);
  - combina la intención con el estado de la sesión y resuelve contradicciones con una pregunta;
  - con una aclaración pendiente, no busca, y nunca hace dos preguntas seguidas;
  - aplica la matriz versionada `c/matriz_capacidades.json`.
- **Limitaciones explícitas, con oferta:** «zona atendida», que no está en los datos, y «excluir una actividad».
- **Worker, filtros tipados** (`src/filtros.ts`):
  - sede (estado o ciudad), sector incluido o excluido, sede excluida;
  - experiencia con lugar, texto y años en la misma experiencia;
  - lugar sin precisar (sede o experiencia);
  - ids y `sin_ampliar`.
  - Todo se aplica antes de ordenar y cortar, y nunca se relaja.
- **Verificar:**
  - distingue timeout, error HTTP, error MCP y respuesta malformada de cero resultados y de empresa no encontrada;
  - comprueba los filtros fila por fila;
  - guarda el estado de la sesión: datos estáticos del flujo, por sesión, con caducidad de 3 h.
- **Respuesta:**
  - tarjetas y textos de B (sin resultados, lugar, voz);
  - delante, los filtros aplicados;
  - no presenta la página como total.

## 4. Resultados

| Motor | Familia | Casos | Éxito | Éxito % | Acción % | Req. perdidos | Falsos vacíos | Aclar. útiles / innec. | Errores | P@5 | Prohib. top5 | Tema | p50 ms | p95 ms | Tokens/turno | Tokens por éxito |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | global | 226 (6 BLOQ.) | 144 | 65.5 | 92.7 | 13 | 55 | 3 / 0 | 0 | 0.72 | 10 | 0.55 | 4951 | 7550 | 6382 | 11523 |
| A | T | 64 | 40 | 62.5 | 100 | 0 | 24 | 0 / 0 | 0 | – | 0 | – | 5548 | 7263 | 7722 | 12355 |
| A | I | 70 | 45 | 64.3 | 94.3 | 0 | 21 | 0 / 0 | 0 | 0.72 | 10 | – | 4958 | 8187 | 6677 | 10387 |
| A | E3 | 18 | 10 | 55.6 | 100 | 0 | 8 | 0 / 0 | 0 | – | 0 | – | 5028 | 7583 | 7052 | 12693 |
| A | D | 14 | 11 | 78.6 | 86.8 | 3 | 0 | 3 / 0 | 0 | – | 0 | 0.50 | 3297 | 7077 | 5339 | 18444 |
| A | R | 60 (6 BLOQ.) | 38 | 70.4 | 85.7 | 10 | 2 | 0 / 0 | 0 | – | 0 | 0.61 | 3572 | 8400 | 5255 | 9681 |
| B | global | 226 | 183 | 81.0 | 92.5 | 28 | 2 | 14 / 10 | 2 | 0.55 | 66 | 0.58 | 5060 | 9361 | 6825 | 9921 |
| B | T | 64 | 64 | 100 | 100 | 0 | 0 | 0 / 0 | 0 | – | 0 | – | 4987 | 8724 | 7001 | 7001 |
| B | I | 70 | 68 | 97.1 | 97.1 | 0 | 0 | 4 / 2 | 0 | 0.55 | 66 | – | 4779 | 8375 | 6752 | 6951 |
| B | E3 | 18 | 18 | 100 | 100 | 0 | 0 | 0 / 0 | 0 | – | 0 | – | 4719 | 8300 | 6630 | 6630 |
| B | D | 14 | 6 | 42.9 | 89.5 | 7 | 2 | 5 / 1 | 0 | – | 0 | 0.65 | 5643 | 9643 | 6869 | 43501 |
| B | R | 60 | 27 | 45 | 81.6 | 21 | 0 | 5 / 7 | 2 | – | 0 | 0.52 | 5117 | 10645 | 6770 | 19056 |
| C | global | 226 | 225 | 99.6 | 99.6 | 0 | 0 | 16 / 1 | 0 | 0.52 | 65 | 0.52 | 7068 | 13421 | 2481 | 2934 |
| C | T | 64 | 64 | 100 | 100 | 0 | 0 | 0 / 0 | 0 | – | 0 | – | 6728 | 10058 | 2398 | 2398 |
| C | I | 70 | 70 | 100 | 100 | 0 | 0 | 4 / 0 | 0 | 0.52 | 65 | – | 6577 | 8886 | 2423 | 2423 |
| C | E3 | 18 | 18 | 100 | 100 | 0 | 0 | 0 / 0 | 0 | – | 0 | – | 6580 | 109894 | 2415 | 2415 |
| C | D | 14 | 14 | 100 | 100 | 0 | 0 | 6 / 0 | 0 | – | 0 | 0.57 | 8345 | 13421 | 2703 | 7336 |
| C | R | 60 | 59 | 98.3 | 98.7 | 0 | 0 | 6 / 1 | 0 | – | 0 | 0.48 | 8405 | 16648 | 2511 | 3234 |

### Bloqueantes por motor

| Motor | Requisitos perdidos | Aclaración pendiente ejecutada | Error disfrazado de vacío | Fallos inducidos |
|---|---|---|---|---|
| A | 13 turnos (p. ej. «trabajos en Anzoátegui desde 2023» → solo sede; «costa afuera después de 2020» → sin años) | 0 | — | no aplica (A no llama al Worker): BLOQUEADO |
| B | 28 turnos (p. ej. «trabajos documentados en Zulia/Falcón» sin evidencia; «que no sean suplidores» en el texto de búsqueda; «operadoras» sin el sector; «desde 2023» descartado) | 0 | 4 (MCP con error y respuesta malformada → «no encontré») | timeout → error HTTP visible |
| C | 0 | 0 | 0 | 6 de 6 → «problema técnico», sin decir que no hay empresas |

### Regresiones citadas en el encargo

| Caso | A | B | C |
|---|---|---|---|
| «empresas en Cabimas» | PASS (2 con sede) | FAIL, falso vacío (lo toma como campo petrolero) | PASS (2 con sede) |
| «empresas en Machiques» | PASS (0 con sede, sin ampliar) | PASS (1 por texto) | PASS (1 con experiencia allí, con evidencia) |
| Diálogo de bombas (6 turnos) | FAIL (sede en lugar de trabajos) | FAIL (pierde «trabajos documentados») | PASS (aclara «otro estado», sustituye Zulia por Falcón, ficha de la segunda tarjeta, pide el RIF) |

### Frío y caliente (todas las familias)

| Motor | p50 / p95 en frío | p50 / p95 en caliente |
|---|---|---|
| A | 5,07 / 7,55 s | 4,87 / 7,85 s |
| B | 5,10 / 9,42 s | 5,03 / 9,22 s |
| C | 7,02 / 10,42 s | 7,31 / 13,97 s |

Hubo un caso atípico de C: una llamada al Worker de 103 s (E3-A06, en caliente), con un intérprete de 4 s.

Por caso, con PASS, FAIL o BLOQUEADO en frío y en caliente: `evidencia/casos_final.md`. Por turno (acción, empresas
mostradas, filtros, métricas, tokens): `evidencia/veredictos_final.json`.

**Cómo leer la tabla:**
- Casos y éxito cuentan las dos pasadas, frío y caliente.
- Los tiempos son de punta a punta en el cliente. El webhook responde completo, así que el primer contenido útil
  coincide con la respuesta completa.
- Tokens: el consumo real de las ejecuciones de n8n.
- P@5: precisión entre las empresas juzgadas por el cliente.
- Tema: cobertura blanda del top 5.
- La acción de A y B sin búsqueda se clasifica por el texto: con pregunta, aclarar; con el contacto, conversar.

## 5. Pruebas y reproducción

| Prueba | Resultado |
|---|---|
| Reproducción sintética de los riesgos de B (`repro/repro_riesgos.mjs`) | 9/9 reproducidos |
| Filtros de la copia del Worker (`scripts/probar-filtros.mjs` del Worker) | 19/19 PASS (identidad 41/41 ×2, filtros contra la instantánea, esquema estricto, `sin_ampliar`) |
| Compilador de C, sin red (`pruebas/probar_compilador.mjs`) | 25/25 PASS |
| Comparación A/B/C (`runner/correr_t42.mjs` + `runner/evaluar_t42.mjs`) | sección 4 |

```bash
node build_t42.mjs <respaldo A> <respaldo B> <catalogo_staging.json> <dir>     # arma A, B y C (fuera del repo)
node publish_t42.mjs crear|actualizar|ensayo|revertir|estado <dir> [A|B|C]   # n8n; nunca toca los flujos activos
node runner/correr_t42.mjs <dir> <salida.json> <etiqueta> A,B,C casos/*.json [--repetir 2]
node runner/evaluar_t42.mjs <dir datos> <catalogo.ts> <eval.json> <eval.md> <corrida.json> -- casos/*.json
```

La instantánea de staging (`oraculo.json`, `ciudades.json`), las corridas crudas y las rutas de webhook viven fuera del
repo (`~/.cpv/t42/`).

## 6. Acceso para Esteban

- Hay dos páginas locales, copias de la página de CIRA Test apuntadas a B y a C, sin votos: `cira_t42_C.html` y
  `cira_t42_B.html`.
- Se generan con `node acceso_t42.mjs <public/cira-test/index.html> <dir> <salida>` y se entregan aparte, porque
  llevan la ruta del webhook.
- Conviene usar C cuando no corra una evaluación: el estado de sesión vive en los datos estáticos del flujo.

## 7. Reversión (ensayada)

1. **n8n:** `node publish_t42.mjs revertir <dir>` desactiva y borra A, B y C, y verifica que los flujos activos no
   cambiaron. Ensayo: copia inactiva de C creada y borrada; flujos activos sin cambios.
2. **Worker:**
   - `npx wrangler delete --name perfilafiliados-mcp-t42-prueba` borra la copia;
   - el vivo sigue en `6db3ccd9` y no se tocó.
3. **MySQL desechable:** `docker rm -f t42-mysql` en el servidor de staging.
4. **Repo:** solo documentos y scripts; nada que revertir en producción.

## 8. Limitaciones y pendientes

- **Revisión humana a ciegas pendiente.** La pertinencia «tema» y la naturalidad no se juzgaron a mano.
- **A es una aproximación.** Su `ChatView` está reconstruida y su latencia es parcial.
- **El estado de sesión de C** vive en los datos estáticos de n8n. Es correcto en ejecuciones secuenciales, pero dos
  ejecuciones simultáneas pueden perder una actualización. En producción haría falta un almacén en base de datos.
- **Sin dato de «zona atendida».** C lo dice y ofrece buscar por sede o por trabajos documentados.
- **La relación** (fabrica, vende, alquila, repara) se busca en lo que declara cada empresa; no hay un dato
  estructurado que la certifique. C lo dice.
- **Coste en dinero.** Se informan tokens reales. B y C usan el mismo modelo, así que la razón de coste no depende de
  la tarifa; A usa otro modelo.
- **El lote reservado ya se usó.** Cualquier ajuste nuevo de C necesita otro lote inédito para medir.
- **El frío no es del todo frío.** El primer pase no es un arranque en frío del Worker ni de Hyperdrive, que se
  calentaron con las corridas de ajuste.
