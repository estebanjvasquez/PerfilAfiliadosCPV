# TASK-0034: evaluación de latencia de CIRA y reducción de señales de búsqueda

| Campo | Valor |
|---|---|
| Fecha | 2026-12-18 |
| Encargo | Propietario, 2026-12-18. Se acepta el caché de ~60 s; buscar que el flujo responda más rápido. Evaluar dos cosas: n8n en un contenedor del VPS solo para los flujos (el servidor actual está en Europa), y la consulta a Supabase, reducida a cuatro señales: sector, taxonomía CPV, servicio y texto de la empresa |
| Estado | **Evaluación, sin cambios en vivo.** B y C se probaron con autorización del propietario en Workers temporales, ya borrados (§6). Ninguna se aplicó en vivo |
| Datos | A/B del acta §5g (155 búsquedas en n8n de staging) y sondeo del Worker desde el VPS del 2026-12-18 (39 consultas) |

## 1. Dónde está cada pieza

| Pieza | Ubicación | Ida y vuelta desde el VPS |
|---|---|---|
| Servidor n8n actual | Europa | 151–166 ms |
| VPS de staging (Laravel) | Costa oeste de EE. UU. (Cloudflare lo atiende en Portland) | — |
| Supabase | Oregón, EE. UU. | 15 ms |
| Worker | Cloudflare, en el punto más cercano a quien lo llama | 27 ms |

Cuando n8n llama al Worker desde Europa, el Worker se ejecuta en Europa. Cada consulta SQL cruza entonces el Atlántico y el continente hasta Oregón, unos 150 ms por viaje. Una búsqueda hace varias rondas de consultas seguidas. Por eso el A/B de §5g no vio diferencia entre Supabase y el VPS: las dos bases están en la costa oeste, igual de lejos del Worker.

## 2. Dónde se va el tiempo hoy (n8n de staging, 155 búsquedas)

| Tramo | p50 |
|---|---|
| **Total del flujo** | **4,85 s** |
| Agente de n8n | 2,62 s |
| — modelo de OpenAI | 1,53 s |
| — resto del agente (memoria, orquestación) | ≈1,08 s |
| Worker (búsqueda) | 1,93 s (2,56 s en frío / 0,77 s con caché) |
| Resto de nodos (prompt, tarjetas, registro) | ≈0,3 s |

## 3. Sondeo: el mismo Worker llamado desde el VPS

Las mismas 39 consultas en frío del A/B, con los mismos parámetros, llamadas al Worker desde el VPS. Se usó la vista previa sin tráfico que apunta a Supabase, y la llamada es de solo lectura.

| Origen de la llamada | En frío p50 | En frío p90 | Con caché p50 |
|---|---|---|---|
| n8n en Europa (A/B §5g) | 2,56 s | 3,57 s | 0,77 s |
| VPS en EE. UU. | **0,44 s** | 0,65 s | 0,21 s |

**El Worker tarda unos 2,1 s menos por búsqueda cuando se ejecuta cerca de la base.** Es el ahorro más grande disponible.

## 4. Opciones para que el flujo responda más rápido

| # | Opción | Ahorro estimado | Esfuerzo y riesgo |
|---|---|---|---|
| A | **n8n en un contenedor del VPS**, solo para los flujos de CIRA | Worker −2,1 s. Memoria del agente −0,3 a −0,6 s, si la memoria vive en Supabase, que es lo probable. OpenAI −0,1 s. **Total estimado de ≈4,9 s a ≈2,5–3 s** | Contenedor nuevo, que hay que mantener y respaldar. Hay que recrear en él las credenciales de OpenAI, memoria y Worker, y cambiar el webhook de las páginas. Usa recursos del mismo VPS que Laravel |
| B | Mantener n8n en Europa y **ejecutar el Worker cerca de la base** (ubicación del Worker en Cloudflare) | Worker de ≈2,6 s a ≈0,6–0,8 s, porque queda un solo cruce del Atlántico por búsqueda en vez de uno por consulta SQL. El agente no cambia. **Total estimado de ≈4,9 s a ≈3,2–3,5 s** | Un solo cambio de configuración del Worker, sin servidor nuevo: `placement` en modo `targeted`, con la región de la base (la versión de Wrangler del proyecto lo admite). Hay que confirmar con una vista previa que la ubicación se aplica también a las vistas previas |
| C | Reducir las señales (§5) | Menos consultas por frase, y por tanto menos viajes. Ayuda sobre todo mientras el Worker siga lejos de la base | Cambio de código del Worker; exige repetir el benchmark de calidad |

A y B se excluyen entre sí en la práctica. Con n8n en el VPS, el Worker ya se ejecuta cerca de la base. C se puede sumar a cualquiera de las dos.

**Recomendación:** probar primero B, porque es barata y reversible y no deja otro servidor que mantener. Si el propietario quiere el máximo ahorro, montar A como prueba temporal y medirla con el mismo A/B antes de decidir.

## 5. Reducir la búsqueda a cuatro señales

Hoy el Worker calcula **11 listas por frase** (TASK-0028, «Matriz fuente → consulta → ranking»). Así quedarían con las cuatro señales pedidas:

| Señal pedida | Listas actuales que la cubren | Qué se quita |
|---|---|---|
| **Sector** | `sector_focus`; la parte de sector de `structured` | — |
| **Taxonomía CPV** | `lexical_taxonomy`, `canonical_cpv` (diccionario), `canonical_related`, `taxonomy` (embeddings) | — |
| **Servicio** | la parte de servicios de `structured`; `service` (embeddings) | — |
| **Texto de la empresa** | `fulltext` sobre el documento de cada empresa | `lexical_experiencia` y `experiencia`: las experiencias quedan solo dentro del texto de la empresa. `name_typo`, y la parte de nombre, certificaciones y sostenibilidad de `structured`: todo eso ya está en el texto |

**Qué cambia**
- Se pasa de 11 listas a 7 por frase, en cuatro grupos. Desaparecen las dos búsquedas propias de experiencias, que en TASK-0028 eran la principal fuente de ruido.
- La explicación de cada resultado se simplifica a cuatro motivos: sector, CPV, servicio y texto.

**Riesgos que hay que medir**
- Una empresa que solo aparecía por una experiencia, y no por sus servicios ni por su CPV, bajaría de puesto o saldría.
- La búsqueda por nombre con errores de tipeo depende hoy de `name_typo`. Habría que confirmar que la ficha por nombre del agente no la necesita.

**El texto de la empresa**
- Hoy lo arma el comando `empresas:build-search-documents` con nombre, sectores, servicios, categorías CPV, certificaciones, sostenibilidad y todas las experiencias.
- No se regenera solo: se corrió a mano el 2026-12-17 (406 documentos).
- Para usarlo como señal habría que regenerarlo cada vez que cambia el perfil de una empresa.
- Si el propietario se refiere a un texto que **redacta un agente de IA** a partir del perfil, eso no existe todavía. Sería una pieza nueva, con costo de modelo por empresa.

**Cómo validarlo antes de cualquier cambio**
1. Correr la variante de cuatro señales en el arnés aislado del Worker (método TASK-0028/0033), sin desplegar nada.
2. Compararla con el benchmark de referencia: 35 casos, hoy 23 PASS / 8 FAIL.
3. Compararla también con los 9 casos E3.
4. Medir la latencia del Worker en frío.
5. Aceptar solo si la calidad no empeora.

## 6. Resultados de las pruebas autorizadas (2026-12-18)

**Por qué Workers aparte.** La documentación de Cloudflare no aclara si la ubicación se aplica por versión o al Worker entero. Por eso las dos pruebas usaron **Workers temporales aparte**, con el mismo código y la misma base de Supabase, sin tráfico. Al terminar se borraron y se comprobó que responden 404. El Worker en vivo siguió en `ad065139` al 100 %.

### 6.1 Opción B: Worker ubicado cerca de la base

**Configuración.** `[placement] region = "aws:us-west-2"`. La cabecera `cf-placement: remote-SEA` confirmó que se ejecutaba en Seattle.

**A/B.** Se repitió el A/B de §5g con copias aisladas del flujo de staging: 80 búsquedas por brazo, intercaladas, en frío y con caché.

| p50 | Worker actual | Worker cerca de la base |
|---|---|---|
| Worker, en frío | 2,51 s | **0,68 s** |
| Worker, con caché | 0,58 s | 0,51 s |
| Total en n8n, en frío | 5,79 s | **4,79 s** |
| Total en n8n, con caché | 4,50 s | 4,31 s |

**Resultados.**
- En los 67 pares con los mismos parámetros, la lista de empresas fue idéntica.
- Hubo 0 errores en los dos brazos.
- El Worker baja 1,4 s de mediana por par (media 1,1 s).
- El total en frío baja 1,0 s; el resto de la variación viene del agente de n8n.

**Lectura: la opción B funciona.** Se gana alrededor de 1 s por búsqueda sin cambiar resultados, con un solo ajuste de configuración. Llevarla al Worker en vivo es un despliegue y requiere autorización.

### 6.2 Opción C: cuatro señales

**Variante.** Rama local `exp/t34-cuatro-senales` del repositorio del Worker, sin publicar:
- `structured` queda solo con servicios y sectores;
- se quitan las listas de experiencias (literal y por significado);
- se quita el tipeo de nombre.

**Medición.** Llamadas directas al Worker con los mismos parámetros fijos en los dos brazos, los del agente en el A/B anterior, para que la variación del modelo no influya. Se usaron 30 casos golden y 9 E3. Las reglas son las del benchmark de referencia: un relevante en el top 10 y como máximo un ruido conocido en el top 5.

| | Worker actual | Cuatro señales |
|---|---|---|
| Golden PASS / FAIL | 22 / 8 | **20 / 10** |
| Casos peores / mejores / iguales | — | **5 / 1 / 24** |
| E3 | 9/9 | 9/9 |
| Worker, primera llamada (p50) | 2,00 s | 1,62 s |

**Casos que empeoran**
- «camión chupón» y «refinery» pasan de PASS a FAIL:
  - «camión chupón» deja de encontrar la única empresa relevante;
  - «refinery» pasa de 1 resultado a 9, con 2 de ruido conocido en el top 5.
- «tratamiento de aguas de perforación» (de 5 a 3 relevantes en el top 10), «levantamiento artificial» (de 2 a 1) y «arbolitos para pozos» (de 1 a 8 resultados, con 1 de ruido) siguen en PASS, pero peor.

**Por qué empeora**
- Las experiencias aportaban empresas que no tienen el servicio declarado.
- Cuando faltan, las compuertas dejan de filtrar las coincidencias «similar a», porque ya no hay una evidencia fuerte que las haga actuar. Esas coincidencias entran como ruido.

**Lectura: la variante C, tal como está, baja la calidad.** Solo ahorra unos 0,4 s, y con el Worker cerca de la base ese ahorro sería menor todavía. Si se quiere seguir por este camino, hay que recalibrar las compuertas para las cuatro señales y repetir la medición.

## 7. Próximos pasos propuestos (requieren autorización)

1. **Opción B en vivo:**
   - agregar `[placement] region = "aws:us-west-2"` al Worker y desplegarlo;
   - reversión: desplegar de nuevo `ad065139`;
   - después, medir en staging.
2. **Cuatro señales:** no adoptar la variante actual. Si se mantiene el objetivo, recalibrar las compuertas y medir de nuevo.
3. **Opción A**, solo si el propietario la pide: n8n temporal en el VPS, con copia aislada del flujo, A/B y retiro al terminar. Con B aplicada, A ahorraría sobre todo la memoria del agente y los viajes a OpenAI.

## 8. Opción B aplicada en vivo (2026-12-18, autorizada por el propietario)

**Despliegue**
- Worker `ad065139` → **`03c3ca97`**.
- Mismo código (`d836042`); se agregó `[placement] region = "aws:us-west-2"` en el commit local `e33147f` del repositorio del Worker.
- La cabecera `cf-placement: remote-SEA` confirma que se ejecuta en Seattle.
- Sin token, la respuesta sigue siendo 401.

**Prueba de humo en vivo.** Se usó una copia aislada del flujo de staging `b24b8f8d`, con el registro desactivado y apuntando al Worker en vivo.

| Consulta | Resultados (esperado) | Worker | Total |
|---|---|---|---|
| revestidor | 9 (9) | 1,03 s | 7,2 s |
| balancín | 4 (4) | 0,73 s | 6,8 s |
| macolla | 13 (13) | 0,87 s | 7,1 s |
| venta de zapatos | 0, mensaje fuera del sector (0) | 0,69 s | 6,6 s |

El Worker bajó de ≈2,5 s a 0,7–1,0 s. En esas cuatro ejecuciones el modelo de OpenAI tardó 4,3–4,7 s, frente a 1,5 s de mediana en el A/B. Esa variación es del proveedor, no del Worker.

**Reversión.** Quitar el bloque `[placement]` y ejecutar `wrangler deploy` desde el mismo código. `wrangler rollback` a `ad065139` también sirve, pero la documentación no aclara si la ubicación va por versión; por eso es preferible volver a desplegar sin el bloque.

**Producción no se afecta:** su flujo de CIRA usa MySQL y no llama al Worker.

### 8.1 Benchmark repetido con el Worker en vivo (2026-12-18, 12:22–12:29Z)

Mismo corpus de 80 búsquedas ficticias (40 en frío y 40 con caché), en una copia aislada del flujo `b24b8f8d`, apuntando al Worker en vivo `03c3ca97`. La copia se borró al terminar. Medianas en segundos (p90 del total entre paréntesis):

| Conjunto | Condición | Modelo OpenAI | Agente | Worker | Total |
|---|---|---|---|---|---|
| 17-dic, sin ubicación | frío | 1,50 | 2,30 | 2,56 | 5,34 (7,44) |
| 18-dic 11:47Z, sin ubicación | frío | 1,86 | 2,80 | 2,51 | 5,79 (8,96) |
| 18-dic 11:47Z, cerca de la base | frío | 1,86 | 3,16 | 0,68 | 4,79 (7,69) |
| **18-dic, en vivo `03c3ca97`** | **frío** | **1,97** | **3,12** | **0,74** | **4,17 (6,47)** |
| 17-dic, sin ubicación | caché | 1,57 | 2,80 | 0,77 | 4,17 (6,94) |
| 18-dic 11:47Z, sin ubicación | caché | 1,93 | 2,93 | 0,58 | 4,50 (7,68) |
| 18-dic 11:47Z, cerca de la base | caché | 2,08 | 3,18 | 0,51 | 4,31 (6,62) |
| **18-dic, en vivo `03c3ca97`** | **caché** | **1,81** | **2,86** | **0,50** | **4,05 (5,75)** |

- 80/80 ejecuciones emparejadas y 0 errores.
- El modelo de OpenAI salió del pico de la prueba de humo (4,3–4,7 s) y volvió a ≈1,8–2,0 s. Sigue por encima de la mediana de 1,50 s del 17-dic.
- El Worker en vivo mantiene lo medido en el A/B (≈0,7 s en frío, 0,5 s con caché).
- El total en frío queda en 4,17 s, frente a 5,34–5,79 s sin la ubicación. La mejora de hoy viene del Worker. La parte del modelo depende del proveedor y varía de una hora a otra.
