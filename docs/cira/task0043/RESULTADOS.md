# TASK-0043 — Resultados: latencia del intérprete del nuevo CIRA (staging aislado)

Fuente: Issue #2, comentario [`7924244231`](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-7924244231).
Todo se midió en copias aisladas de staging. El chat activo (`zbVLoCdR09IA9yQK`), el flujo de producción
(`Z2OvMPk0zj2MSYwL`) y las copias congeladas de TASK-0042 no se tocaron: `publish_t43.mjs estado` lo comprueba antes y
después de cada publicación y al cierre (`flujos activos y copias congeladas sin cambios: true`).

## 1. Versiones medidas

| Variante | Qué es | Flujo n8n @ versión |
|---|---|---|
| B | Copia aislada del chat actual (solo comparación) | `9idnoVLqyx754Rra` @ `6f3099e0` |
| C | Candidato de TASK-0042 sin cambios | `24jpSCEh8GmvJnVK` @ `705d012b` |
| O2 | C con contrato y contexto compactos + llamada directa al modelo (control de la compactación) | `2RzX30nlVA5eqUZ7` @ `724af197` |
| **O3** | **Candidato optimizado:** O2 con `reasoning_effort: low` | `FIL6y8t0iyuioxoh` @ `e38e65b9` |

- Mismo modelo (`gpt-6-luna`), misma credencial y misma copia del Worker (`perfilafiliados-mcp-t42-prueba` `9ec00e6c`,
  rama `feat/t42-filtros` @ `f0e0719`), mismo catálogo de lugares y misma base de staging. Cada variante tiene webhook,
  sesiones y estado propios.
- O1 (`R7vyuAimx3on0SYV` @ `075e0506`, compacto con el mismo nodo de agente) se midió solo en la ablación.
- Qué cambia O frente a C: el intérprete responde con el contrato compacto `t43-compacta-1`, que omite vacíos y valores
  por defecto; recibe un contexto compacto, y una expansión determinista lo convierte en `t42-intencion-1` antes de la
  validación. El compilador, la matriz de decisión, el estado de conversación y las respuestas son los de C. Sigue habiendo
  una sola llamada de interpretación, y el análisis de intención sigue antes del JSON de ejecución.

## 2. Corpus y método

- 149 casos y 185 turnos por variante y pasada. Las familias:
  - T (32), I (35), E3 (9), D (7 diálogos y 19 turnos) y R (30 casos, 38 turnos; el reservado de TASK-0042, ahora
    regresión);
  - **N (36 casos, 52 turnos): lote reservado nuevo**, fijado antes de construir el candidato (SHA-256
    `de32261d…aa09c`) y fuera de los ajustes.
- Dos pasadas: pasada 0 en frío y pasada 1 en caliente. Las cuatro variantes van intercaladas caso por caso en orden
  rotado, con sesión nueva por caso y continuidad dentro de cada diálogo. 1.480 turnos entre el 2026-12-21 20:46Z y el
  23:27Z. Sin reintentos.
- Tiempos medidos desde el cliente: primer fragmento y respuesta completa. Las cuatro variantes entregan la respuesta de
  una vez, así que el primer contenido útil coincide con la respuesta completa.
- El tiempo por etapa y los tokens salen de cada ejecución de n8n. B y C no desglosan los tokens en caché ni los de
  razonamiento, porque el nodo de agente no los expone.
- Evaluación con `runner/evaluar_t43.mjs`; expectativas en los JSON de casos (`ESQUEMA_CASOS.md`).

## 3. Latencia (ms, desde el cliente)

| Variante | p50 | p95 | máx. | Intérprete p50 / p95 | Worker p50 / p95 | Resto p50 |
|---|---|---|---|---|---|---|
| B | 5.260 | 8.730 | 14.486 | 3.325 / 5.918 | 1.026 / 1.842 | 740 |
| C | 6.183 | 9.679 | 12.750 | 3.682 / 6.125 | 1.016 / 1.984 | 1.286 |
| O2 | 4.493 | 7.104 | 62.601 | 2.189 / 4.027 | 938 / 1.899 | 1.266 |
| **O3** | **4.040** | **6.656** | 17.347 | **1.791 / 3.111** | 970 / 1.786 | 1.207 |

Muestra: 370 turnos por variante, sin reintentos. O3 frente a B: p50 0,77× y p95 0,76×. O3 frente a C: p50 −34,7 % y
p95 −31,2 %.

### Por familia: p50 / p95 (ms) y ganancia de O3 frente a C

| Familia | B | C | O3 | Ganancia p50 | Ganancia p95 |
|---|---|---|---|---|---|
| T | 5.532 / 9.301 | 6.142 / 9.139 | 4.366 / 6.769 | −28,9 % | −25,9 % |
| I | 5.263 / 8.195 | 6.371 / 8.894 | 4.216 / 6.614 | −33,8 % | −25,6 % |
| E3 | 4.931 / 14.486 | 6.184 / 11.276 | 4.824 / 8.881 | −22,0 % | −21,2 % |
| D | 5.198 / 9.026 | 6.954 / 11.369 | 4.236 / 6.779 | −39,1 % | −40,4 % |
| R | 4.917 / 9.397 | 5.613 / 10.076 | 3.718 / 7.880 | −33,8 % | −21,8 % |
| N | 5.231 / 8.716 | 5.960 / 9.523 | 3.737 / 6.070 | −37,3 % | −36,3 % |

Por pasada, O3 da 4.119 / 6.389 en frío y 3.970 / 6.656 en caliente.

### Efecto de cada cambio, separado

- Compactación (O2 frente a C): el intérprete baja de 3,68 s a 2,19 s de p50, y la salida, de 426 a 219 tokens por
  turno.
- Razonamiento bajo (O3 frente a O2): el intérprete baja a 1,79 s, con 157 tokens de salida y 89 de razonamiento frente
  a 152.
- Llamada directa en lugar del nodo de agente: sin efecto en la latencia (ablación O1 frente a O2,
  `evidencia/ablacion.md`). Se conserva porque expone los tokens en caché y de razonamiento, y porque O3 la necesita
  para fijar el esfuerzo.

### Atípicos (se conservan en las métricas)

- **O2, D-06 turno 2, en caliente: 62,6 s.** La llamada a OpenAI llegó al límite de 60 s del nodo HTTP. El flujo
  respondió con el mensaje de fallo técnico, no con un vacío. Fue el único caso en 370 turnos de O2. En O3 no ocurrió.
- **Picos de 6 a 17 s en todas las variantes** (B E3-A02 14,5 s; C N-25 12,2 s; O3 R-D1 17,3 s y N-D3 14,5 s). Se
  suman dos causas:
  - nodos de código de n8n que de ordinario tardan milisegundos (`CIRA Config Reglas`, `Verificar`, `Final`, `Pre`,
    `Estado`) tardaron entre 1 y 4,5 s cada uno en esas ejecuciones. Es contención del ejecutor de código de la
    instancia de staging, y aparece también en B, que no tiene nada de O;
  - en O3 R-D1, además, el intérprete tardó 8,0 s.
- **Worker:** el máximo fue 3,6 s y el p99 2,2 s en O3. No se repitió un extremo como el de `bge-m3` en TASK-0042 (102,7
  s; investigado en el archivo de la tarea).

## 4. Tokens por tarea resuelta

| Variante | Entrada / turno | Salida / turno | Caché / turno | Razonamiento / turno | Total por éxito |
|---|---|---|---|---|---|
| B | 6.596 | 253 | – | – | 11.263 |
| C | 2.065 | 426 | – | – | 3.179 |
| O2 | 1.381 | 219 | 1.352 | 152 | 2.085 |
| O3 | 1.384 | 157 | 1.352 | 89 | 1.994 |

En O3, el 98 % de la entrada viene de la caché de OpenAI: el prompt estable va primero. El total por tarea resuelta baja
un 37 % frente a C y un 82 % frente a B.

## 5. Calidad (las dos pasadas, 298 casos por variante)

| Familia | B | C | O2 | **O3** |
|---|---|---|---|---|
| T | 100 % | 100 % | 100 % | 100 % |
| I | 98,6 % | 100 % | 100 % | 98,6 % |
| E3 | 100 % | 100 % | 100 % | 100 % |
| D | 57,1 % | 100 % | 92,9 % | 100 % |
| R | 53,3 % | 100 % | 95,0 % | 95,0 % |
| N (reservado nuevo) | 47,2 % | 88,9 % | 86,1 % | 88,9 % |
| **Global** | 75,5 % | 97,3 % | 95,3 % | **96,0 %** |

- Bloqueantes:

  | | B | C | O2 | O3 |
  |---|---|---|---|---|
  | Requisitos perdidos | 53 | 2 | 5 | 3 |
  | Errores disfrazados de vacío | 8 | 0 | 0 | 0 |

  Ninguna variante ejecutó una búsqueda con una aclaración pendiente, mostró evidencia inventada (tarjeta o ficha de
  una empresa que el Worker no devolvió) ni presentó una empresa inexistente como la pedida.
- P@5 en la familia I: B 0,546, C 0,531, O2 0,542 y O3 0,502.
- Aclaraciones innecesarias: B 14, C 0, O2 2 y O3 4. Las 4 de O3 son las de R-04 y R-D3, descritas en la sección 6.

### Fallos comunes a C, O2 y O3 (no son regresiones del candidato)

- **Lechería: falso vacío en N-02, N-D3 turno 1 y N-D8 turno 0.**
  - El intérprete entiende bien «sede en Lechería».
  - En staging hay 29 afiliadas con ciudad `LECHERIAS`, entre ellas varias de ingeniería, pero la ciudad se envía al
    Worker como `LECHERIA`, y el catálogo de lugares (`src/lugares/catalogo.ts`) no tiene esa variante.
  - Es un defecto del catálogo, no del intérprete. La corrección general es un alias de escritura en el catálogo. No se
    aplicó en TASK-0043 porque cambiaría el recuperador, que debía ser el mismo en todas las variantes.
- **N-08, «empresas que hayan trabajado en gasoductos»:** varias empresas aparecen por su catálogo y no por su
  experiencia documentada, y eso viola el requisito de experiencia. Pasa igual en C. Es un asunto del compilador y del
  recuperador.

## 6. Regresiones caso por caso (PASS en la referencia y FAIL en la variante, en la misma pasada)

**O3 frente a C:**

1. **R-04 «quienes han hecho trabajos en Anzoátegui desde 2023»**, en las dos pasadas. O3 pregunta «¿Qué tipo de
   trabajos o servicios buscas?», mientras que C busca la experiencia en Anzoátegui desde 2023 y devuelve 11 empresas.
   O2 hace lo mismo, así que la causa es la compactación del prompt: la regla de C «experiencia o trabajos en un lugar
   sin actividad = búsqueda de experiencia en ese lugar» quedó demasiado implícita en el prompt compacto. Es una regla
   general por reponer, no un caso.
2. **R-D3, diálogo Monagas → sede en Distrito Capital → sede en Anzoátegui**, en la pasada 1; la pasada 0 pasó. O3
   pregunta la actividad en los turnos 0 y 1, y en el turno 2 busca solo «sede en Anzoátegui», perdiendo la experiencia
   en Monagas: 69 de 74 resultados incumplen. Tiene la misma causa que R-04. La pérdida de requisito es consecuencia de
   que el criterio nunca llegó a fijarse.
3. **I-G7-04 «xyzqw»**, en la pasada 0; la pasada 1 pasó. O3 busca y responde, honestamente, «no encontré resultados»,
   cuando se esperaba que preguntara o declarara el mensaje fuera de alcance. Lo causa la regla general de una o dos
   palabras añadida en la ablación, que no distingue un término de una cadena sin sentido. No inventa nada, pero cuenta
   como regresión.

**O3 frente a B:** solo I-G7-04, en la pasada 0.

**O2 frente a C**, como control: R-04 en las dos pasadas; R-15 en la pasada 1 (un requisito perdido, 7 de 8); N-D7
turno 2 en las dos pasadas (requisito perdido tras el fallo inducido del Worker; O3 lo resuelve bien), y D-06 turno 2 en
la pasada 1 (el tiempo de espera de 60 s descrito arriba).

## 7. Criterios

| Criterio | Resultado | Valor |
|---|---|---|
| p50 de O3 ≤ 1,25 × B | **PASS** | 4.040 / 5.260 ms = 0,77× (todas las familias ≤ 1,0×) |
| p95 de O3 ≤ 1,30 × B | **PASS** | 6.656 / 8.730 ms = 0,76× |
| Ganancia frente a C, por familia y global | **PASS** | p50 −34,7 %, p95 −31,2 %; todas las familias bajan entre 21 % y 40 % |
| Cero requisitos perdidos frente a C | **FAIL** | 1 pérdida nueva: R-D3 turno 2, pasada 1; las 2 de N-08 son comunes a C |
| Cero búsquedas con aclaración pendiente | PASS | 0 |
| Cero evidencias inventadas | PASS | 0 |
| Cero fallos presentados como vacíos | PASS | 0; los fallos inducidos N-27, N-28 y N-D7 se muestran como fallo técnico |
| Cero cruces de sesión | PASS | 0 en la corrida secuencial y 0 en 18 sesiones simultáneas por variante |
| Estado de conversación con solicitudes simultáneas | **FAIL** (común a C) | O3 y C pierden el estado en 15 de 18; en secuencia, 3 de 3 correctos (sección 8) |
| Sin regresiones frente a C | **FAIL** | R-04 (2 de 2 pasadas), R-D3 (1 de 2), I-G7-04 (1 de 2) |
| Márgenes de TASK-0042 frente a B: N ≥ B + 10 pp | PASS | 88,9 % frente a 47,2 % |
| Márgenes de TASK-0042: ninguna familia visible cae más de 5 pp frente a B | PASS | T, I, E3 y D iguales o mejores |
| Márgenes de TASK-0042: caída de P@5 en I ≤ 0,05 frente a B | PASS (justo) | 0,502 frente a 0,546 (−0,044) |
| Lote reservado fijado antes y fuera de los ajustes | PASS | El hash del lote no cambió; los ajustes se hicieron solo con T, E3 y D |
| Revisión humana a ciegas | **BLOQUEADO** (pendiente) | Paquete entregado; faltan las valoraciones de Esteban |

## 8. Sesiones simultáneas

Prueba: `pruebas/probar_concurrencia.mjs`, con evidencia en `evidencia/concurrencia_k6.json` y
`evidencia/concurrencia_k1.json`.

- **Montaje.** Por variante, 3 rondas de 6 sesiones a la vez, cada una con un estado distinto para que las tarjetas no
  se solapen:
  - turno 1, en paralelo: «empresas de mantenimiento con sede en <estado>»;
  - turno 2, en paralelo: «dame los datos de la primera».
- **Control secuencial**, una sesión cada vez y 3 rondas.

| Variante | 6 simultáneas: correcto | cruce de sesión | estado perdido | Secuencial: correcto |
|---|---|---|---|---|
| B | 0 / 18 | 0 | 15 (+3 sin tarjetas en el turno 1) | 0 / 3 |
| C | 3 / 18 | 0 | 15 | 3 / 3 |
| O3 | 3 / 18 | 0 | 15 | 3 / 3 |

- **Ningún cruce de sesión.** Ninguna sesión abrió la ficha de una empresa de otra sesión. Todas las respuestas tuvieron
  estado 200.
- **C y O3 pierden el estado con solicitudes simultáneas:** 15 de 18, frente a 3 de 3 en secuencia.
  - Causa: el estado de conversación de TASK-0042 vive en los datos estáticos del flujo (`sd.t42[sessionId]`). Es un
    solo objeto por flujo, y n8n lo guarda completo al terminar cada ejecución, de modo que, con ejecuciones a la vez,
    la última sobrescribe las sesiones de las demás.
  - Es un defecto heredado de C, igual en O3, no una regresión de la optimización. Ya se había anotado como riesgo en
    TASK-0042, que por eso corrió en secuencia.
  - Impide promover cualquiera de los dos: con varios usuarios conversando a la vez, perderían el contexto entre
    turnos.
  - La corrección general es guardar el estado por sesión en un almacén con escritura por clave (una tabla de n8n o
    Postgres con una fila por `sessionId`), no en los datos estáticos del flujo.
- **B no resuelve «la primera»** ni siquiera en secuencia: responde «No veo en esta conversación cuál fue la primera
  empresa». Es la falla de continuidad del chat actual ya medida en la familia D (57 %), no un efecto de la
  concurrencia.
- Bajo carga, los tiempos de turno 1 subieron a una mediana de 8,2 s (máximo 17,6 s), y los de turno 2, a 6,5 s.

## 9. Recomendación

- **La latencia está resuelta.** O3 queda por debajo del chat actual en p50 y p95, con margen amplio, y recorta un
  tercio frente a C. También reduce un 37 % los tokens por tarea resuelta.
- **La calidad todavía no es equivalente a C.** Hay dos huecos de reglas generales: «experiencia o trabajos en un lugar,
  sin actividad», donde O3 pregunta en vez de buscar, y «cadena sin sentido», donde O3 busca en vez de preguntar.
- **El estado de conversación de C y O3 no resiste solicitudes simultáneas** (sección 8). Es un defecto heredado de
  TASK-0042 que impide promover cualquiera de los dos.
- **No recomiendo promover O3 tal como está.** El siguiente paso propuesto es acotado:
  - guardar el estado por sesión en un almacén con escritura por clave y repetir la prueba de concurrencia;
  - reponer en el prompt compacto las dos reglas generales, sin excepciones por frase ni por lugar;
  - volver a medir C frente a O con un lote reservado nuevo, porque N ya se usó;
  - completar la revisión a ciegas.
- Aparte, conviene corregir el alias `LECHERIA`/`LECHERIAS` en el catálogo de lugares: afecta por igual a C y a O.

## 10. Revisión humana a ciegas (pendiente)

- 43 pares, B frente a O3: los 36 casos de N y los 7 diálogos de D, en la pasada 0 (fría). Cada par muestra las
  respuestas reales, las tarjetas y el diálogo completo.
- El lado se sorteó por caso: el candidato quedó a la izquierda en 22.
- El paquete no muestra nombres de versión, tiempos ni trazas, y se comprobó que no contiene versiones, ganchos ni
  tiempos.
- Incluye la intención esperada, una tabla de evidencia de staging y una ficha con intención, pertinencia, continuidad,
  claridad, errores críticos y la preferencia izquierda / derecha / empate. Se exporta en JSON o CSV.
- La clave está aparte. SHA-256 de `clave_revision_ciega.json`:
  `3e845018a6941f330133ce46009676b2f29ce080f858cab1fe4fbf8a720c8cb1`.
- Limitación: B y O usan plantillas de respuesta distintas, heredadas de TASK-0042, y un revisor atento puede reconocer
  el estilo. No se maquilló porque deben verse las respuestas reales.

## 11. Reproducción

```text
# variantes (fuera del repo: ~/.cpv/t43/flujos, con los ganchos en estado.json)
node docs/cira/task0043/build_t43.mjs <t42_C.json> ~/.cpv/t43/flujos low
node docs/cira/task0043/publish_t43.mjs crear|estado|revertir|ensayo ~/.cpv/t43/flujos ~/.cpv/t42/flujos [O3]
# pruebas sin red
node docs/cira/task0043/pruebas/probar_equivalencia.mjs <t42_C.json> ~/.cpv/t43/flujos/t43_O3.json   # 127/127
# corrida final y evaluación
node docs/cira/task0043/runner/correr_t43.mjs ~/.cpv/t42/flujos/estado.json ~/.cpv/t43/flujos/estado.json final.json final B,C,O2,O3 \
  docs/cira/task0042/casos/{casos_visibles,dialogos_visibles,lote_reservado}.json docs/cira/task0043/casos/lote_reservado_n.json --repetir 2
node docs/cira/task0043/runner/evaluar_t43.mjs ~/.cpv/t42 <worker>/src/lugares/catalogo.ts final.eval.json final.eval.md final.json -- <los mismos casos>
# concurrencia y paquete a ciegas
node docs/cira/task0043/pruebas/probar_concurrencia.mjs ~/.cpv/t42/flujos/estado.json ~/.cpv/t43/flujos/estado.json concurrencia.json B,C,O3 3 6
node docs/cira/task0043/revision/revision_ciega.mjs final.json ~/.cpv/t42/oraculo.json <paquete> <clave> O3 <lote N> <dialogos D> --familias N,D --pasada 0
```

Evidencia saneada, sin ganchos ni credenciales:
- `evidencia/final.md` y `evidencia/final_veredictos.json`: veredicto por turno, etapas, tokens y argumentos enviados al
  Worker;
- `evidencia/concurrencia_k6.json` y `evidencia/concurrencia_k1.json`;
- `evidencia/ablacion.*` y `evidencia/ajuste2.*`.

## 12. Reversión

- Las variantes O son flujos nuevos e independientes. Para retirarlas:
  `publish_t43.mjs revertir ~/.cpv/t43/flujos ~/.cpv/t42/flujos`, que las desactiva y las borra.
- Ensayo: `publish_t43.mjs ensayo … O3` creó y borró una copia inactiva (`sigue existiendo=false`).
- No hay nada que revertir en el chat activo, en producción ni en el Worker de producción, porque no se tocaron.

## 13. Limitaciones

- n8n no expone los tokens en caché ni los de razonamiento de B y C (nodo de agente). Sus totales sí son comparables.
- La instancia de staging de n8n mostró contención esporádica en los nodos de código. Afecta a todas las variantes y no
  se descontó.
- 2 pasadas por variante: los casos con fallo en una sola pasada (R-D3, I-G7-04) indican inestabilidad, no un fallo
  sistemático.
- Las expectativas de N se fijaron antes y no se cambiaron. Los falsos vacíos de Lechería se deben al alias del catálogo,
  no a un error de expectativa.
