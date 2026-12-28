# TASK-0045 — Versión K en staging aislado (2026-12-28)

Autorizada por Esteban en el chat («si, construye la nueva version aislada»). Sin cambios en producción, CIRA Test, el
Worker ni las copias congeladas B, C y O3, comprobado antes y después de cada publicación.

## Segunda entrega: quién pregunta, inversión y texto en vivo (2026-12-28, versión `44abe520`)

Autorizada por Esteban en el chat («si, haz los tres cambios en la version aislada»). Las cifras de la primera entrega, más
abajo, son de `a6feed23`.

| Cambio | Qué hace |
|---|---|
| Quién pregunta | Distingue comprador, proveedor, inversionista y aspirante. A quien ofrece algo se le muestran posibles compradores, no competidores. Si pide algo concreto («necesitamos», «quién más ofrece»), es una búsqueda normal |
| Ficha de inversión | `k/ficha_inversion.json` (en el commit `1ef2b31`; desde TASK-0046, [`k/fuentes_iniciales.json`](k/fuentes_iniciales.json)), **BORRADOR** pendiente de la Cámara: nueve puntos con fuente y fecha. El modelo solo puede usar esos puntos; si escribe una cifra que no está en la ficha ni en el mensaje, se sustituye por el texto base. El sistema añade fuentes, fecha, contacto y advertencia |
| Empresas sugeridas | Hasta tres grupos de cinco. «Operadoras» solo incluye a las que tienen esa actividad como principal, con su sede y sin filtrar por lugar (se avisa) |
| Texto en vivo | Segunda entrada del mismo flujo (`…-vivo`) que transmite por partes; la página muestra el texto mientras se escribe. La entrada original sigue devolviendo un JSON |
| Menos espera | La memoria se guarda después de responder y las reglas del configurador se leen de la red como mucho cada cinco minutos (un cambio en el configurador tarda hasta ese tiempo en verse) |
| País | «En Venezuela» ya no se usa como filtro de lugar |

**Tiempos, un mensaje a la vez** (diez mensajes distintos, una pasada, `3bc04907`): primer texto 1,6–5,3 s, mediana 3,8 s;
respuesta completa 1,9–9,5 s, mediana 6,3 s. El primer texto depende del modelo: 2–4 s aun con el razonamiento
desactivado, medido con el mismo prompt. Tras publicar una versión, n8n tarda unos 9 s más en los primeros mensajes.

**Calidad** (una pasada cada una): regresión 98,7 % (147 de 149; siguen N-08 e I-G7-04), diálogos 7/7; en `255e197c`, cobertura / precisión / cinco primeras de
73,8 / 68,7 / 69,4 % en desarrollo y 68,0 / 73,3 / 83,5 % en el reservado, sin falsos vacíos en el reservado. El falso vacío
que marca el lote de desarrollo es una ejecución que no se pudo leer; la respuesta sí llegó. Seis sesiones a la vez, dos
mensajes cada una: 12 de 12 con su contexto (`3bc04907`).

**Límites.** La ficha no la ha aprobado nadie. La Ley se leyó en una reproducción de la Gaceta y el Reglamento en
resúmenes de terceros. El control de cifras detecta números ajenos, no una frase mal interpretada. Actúa al terminar: una
cifra ajena podría verse un instante mientras se escribe. El consumo de tokens ya no queda en la traza de cada respuesta.

## Qué cambia respecto a O3

| Etapa | Cambio |
|---|---|
| Intérprete | Recibe el catálogo del directorio (80 servicios, 233 categorías CPV en uso) y propone términos: raíz, nombres del catálogo, sinónimos técnicos y, aparte, categorías cercanas |
| Búsqueda | Frase original y términos en una misma llamada (`resolvedPhrases`, ya existente en el Worker). Las categorías cercanas van en una segunda llamada en paralelo y solo se muestran, con aviso, si hay menos de tres coincidencias |
| Pertinencia | Un término añadido debe empezar palabra en el dato que lo prueba. «Que ya lo hayan hecho» exige un proyecto que mencione el tema, si alguno lo menciona |
| Lugares | Ciudades resueltas contra catálogo (Lechería, «el tigre estado anzoategui»). En regiones, sede y trabajos se distinguen |
| Conversación | Sumar una necesidad conserva la anterior; las preferencias ordenan; las exigencias que no se pueden comprobar se dicen; se puede reintentar tras un fallo |
| Memoria | Una fila por sesión en una tabla de datos de n8n, en lugar de los datos globales del flujo |

## Resultados

**Cobertura con consultas de compradores** (criterio por texto, fijado antes de ver respuestas; una pasada):

| Variante | Desarrollo (36): cobertura / precisión / 5 primeras | Reservado (35 evaluables): cobertura / precisión / 5 primeras |
|---|---|---|
| Copia de producción (T42-A) | 41,7 / 55,2 / 59,3 % | 56,2 / 70,8 / 73,1 % |
| O3 | 54,6 / 73,2 / 71,2 % | 38,3 / 80,0 / 80,8 % |
| **K final (`a6feed23`)** | 72,7 / 67,8 / 68,7 % | **68,5 / 75,6 / 83,5 %** |

Falsos vacíos en el reservado: producción 1, O3 1, K 0. O3 no buscó en 2. K varía entre pasadas: 71–82 % de cobertura
en desarrollo (con ajustes intermedios) y 68–70 % en el reservado (dos pasadas, versiones `9c183dcf` y `a6feed23`).

**Regresión** (149 casos de TASK-0042/0043, una pasada): K 98,0 %; en TASK-0043, C 97,3 % y O3 96,0 % (dos pasadas).
Diálogos 7/7.

**Sesiones simultáneas** (seis a la vez, tres rondas): 18/18 correctas; C y O3 habían perdido el estado en 15/18.
Medido con `9c183dcf`; los cambios posteriores no tocan el almacén.

**Tiempo sin carga** (7 consultas intercaladas): mediana B 6,5 s, O3 5,0 s, **K 7,7 s** (1,19× B; máximo 9,8 s frente a
7,4 s, 1,32×). La muestra es pequeña para un p95.

## Fallos que quedan

- «xyzqw» se busca y da cero, en vez de preguntar.
- «Empresas que hayan trabajado en gasoductos» (N-08): 2 de 10 no cumplen según el evaluador; antes 5 de 13.
- «Dame 50 empresas de construcción» (R-16): 6 de 67 no cumplen el sector, porque la búsqueda no lo aplicó como filtro.
- «Cabrias»: el directorio no registra el término; se muestran empresas relacionadas con torres de perforación.
- Dos mensajes solapados de la misma sesión: gana el último. No se probó.

## Límites

El criterio por texto no es juicio humano. De las 36 consultas reservadas, 21 son literales del historial y 15 se
redactaron para el lote; las consultas no se publican. El catálogo es una copia del 2026-12-28 y hay que regenerarlo al
cambiar los datos. En staging, 238 de 406 perfiles no tienen contenido por el que recomendarlos.

## Reproducción y retirada

`build_t45.mjs` arma K a partir de O3; `publish_t45.mjs` la publica, consulta (`estado`) o retira (`revertir`). Flujo
`8mYPuHjmUcrx0DYV`; tabla `prueba_t45_estado_cira`. La página de prueba y las rutas están fuera del repo.
