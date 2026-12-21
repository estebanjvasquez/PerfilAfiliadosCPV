# TASK-0043: corpus, expectativas, método y criterios (fijados antes de construir el candidato optimizado)

Continúa [`docs/cira/task0042/ESQUEMA_CASOS.md`](../task0042/ESQUEMA_CASOS.md), que sigue vigente para las familias
anteriores y las claves de `espera`. Aquí solo va lo nuevo.

## Variantes

| Clave | Qué es | Flujo |
|---|---|---|
| B | Copia del chat actual (`zbVLoCdR09IA9yQK` @ `ff553344`), sin cambios. Referencia de solo comparación | Copia aislada de TASK-0042 |
| C | Candidato de TASK-0042 sin cambios | Copia aislada de TASK-0042, versión congelada |
| O | Candidato optimizado de esta tarea | Copia aislada nueva |

Las tres usan la misma copia aislada del Worker (`perfilafiliados-mcp-t42-prueba`), el mismo catálogo y la misma base de
staging (solo lectura). Cada una tiene su webhook y sus sesiones. Los ajustes de O se hacen solo con las familias
visibles.

## Familias

| Familia | Archivo | Casos | Uso |
|---|---|---|---|
| T, I, E3 | `task0042/casos/casos_visibles.json` | 32 + 35 + 9 | regresión |
| D | `task0042/casos/dialogos_visibles.json` | 7 diálogos, 19 turnos | regresión (Machiques, Cabimas, bombas) |
| R | `task0042/casos/lote_reservado.json` | 30 casos, 38 turnos | regresión: ya se usó en la corrida final de TASK-0042, así que deja de ser inédito |
| N | `task0043/casos/lote_reservado_n.json` | 36 casos, 52 turnos | **reservado nuevo**, inédito y fuera de los ajustes |

N cubre:
- búsquedas geográficas y no geográficas;
- filtros combinados y negaciones;
- cambios de criterio en varios turnos, más resultados, referencias y exclusión de tarjetas;
- consultas ambiguas, vacíos legítimos, otro idioma y erratas;
- fallos inducidos, también a mitad de un diálogo.

Se genera con `node casos/build_lote_n.mjs > casos/lote_reservado_n.json`.

## Claves nuevas de `espera` (solo N)

| Clave | Se cumple si |
|---|---|
| `sede_estado` con lista | la sede está en alguno de esos estados |
| `no_sede_ciudad` | la sede no está en esa ciudad |
| `exp_hasta` | la experiencia que cumple el resto es de ese año o anterior |
| `no_repite` | ninguna empresa mostrada estaba en la búsqueda anterior de la misma sesión |
| `no_tarjeta` | la empresa de la tarjeta n de la búsqueda anterior no aparece |
| `sin_restr: ["exp_desde"]` | la búsqueda ya no filtra por año |

## Medición

- **Orden intercalado**: el orden de las tres variantes rota en cada caso. Cada caso abre una sesión nueva por variante;
  los turnos de un diálogo comparten sesión.
- **Frío y caliente**: dos pasadas completas con las mismas entradas. La primera es fría para cada consulta; la segunda
  repite con cachés calientes (Hyperdrive, Workers AI, OpenAI). Ninguna variante va siempre primero.
- **Desde el cliente**, por turno:
  - tiempo al primer contenido útil: primer fragmento del cuerpo recibido;
  - tiempo a la respuesta completa.

  El webhook responde de una vez, sin streaming, así que deberían coincidir: se miden los dos para comprobarlo.
- **Por etapa**, de la ejecución de n8n:
  - B: agente;
  - C y O: intérprete;
  - las tres: Worker, compilación, verificación, tarjetas y resto.
- **Valores atípicos válidos**: se conservan en todas las métricas. Se reportan aparte, con su causa.
- **Muestra**: turnos por variante y pasada. Se reportan los errores y los reintentos; el corredor no reintenta.
- **Tokens**: de entrada, de salida y en caché, por tarea resuelta.
  - Si el nodo de n8n no expone los tokens en caché o los de razonamiento, se reportan como no disponibles para esa
    variante.

## Criterios (PASS / FAIL / BLOQUEADO)

**Latencia**, sobre la medición emparejada de esta corrida (todas las familias y ambas pasadas):
- p50 de O ≤ 1,25 × p50 de B;
- p95 de O ≤ 1,30 × p95 de B;
- además, la ganancia frente a C, por familia y global.

**Calidad frente a C, en el mismo lote:**
- cero requisitos obligatorios perdidos;
- cero búsquedas con aclaración pendiente;
- cero evidencias inventadas;
- cero cruces de sesión;
- cero fallos presentados como vacío;
- toda regresión de éxito de tarea, de diálogo o de P@5 se revisa caso por caso.

**Márgenes de TASK-0042 frente a B:**
- éxito de O en el lote reservado (N) al menos 10 puntos sobre B;
- ninguna familia visible baja más de 5 puntos frente a B;
- P@5 de I no baja más de 0,05.

**Coste**: el cambio de coste por tarea resuelta frente a C y B se justifica.

**Sesiones simultáneas**: una prueba aparte con solicitudes concurrentes. Se reportan los cruces de sesión y la pérdida
de estado.

**Revisión humana a ciegas** (B frente a O): **pendiente** hasta recibir las valoraciones de Esteban.

Un criterio queda BLOQUEADO si no se puede medir sin violar el aislamiento.

**Recomendación**: avanzar solo si pasan la latencia y la calidad, sin bloqueantes.
