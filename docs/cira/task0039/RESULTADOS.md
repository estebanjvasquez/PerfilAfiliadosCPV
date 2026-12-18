# TASK-0039 — Resultados de las pruebas de voz de CIRA

**Método.** Copias aisladas del flujo de CIRA Test (`zbVLoCdR09IA9yQK` @ `836a1649`), con webhook propio y el registro
desactivado, creadas y borradas por [`bench_t39.ps1`](bench_t39.ps1). La base (V0) y la variante corren a la vez y en
serie, con las mismas 89 consultas: el corpus de TASK-0034 (40 en frío y 40 repetidas con caché) más 9 consultas de
tono ([`entradas_t39.json`](entradas_t39.json)). La evaluación es [`eval_t39.mjs`](eval_t39.mjs). Las respuestas
completas quedaron fuera del repo.

## Rondas 1 y 2: A + B en la misma llamada del agente (no publicada)

| Medida | Ronda 1: V0 → T39 | Ronda 2 (intro de una frase): V0 → T39 |
|---|---|---|
| p50 n8n en frío | 4,36 → 4,99 s (**+0,63**) | 4,09 → 4,99 s (**+0,90**) |
| p50 n8n con caché | 4,14 → 5,17 s (+1,03) | 3,91 → 4,62 s (+0,71) |
| p50 del modelo, todas | 1,73 → 2,52 s | 1,66 → 2,29 s |
| Tokens de salida (media) | 137 → 258 | 134 → 246 |
| Mismas empresas y orden | 87/89 | 87/89 |
| Golden (regla de TASK-0034) | 23/31 = 23/31 | 23/31 = 23/31 |
| Intro mostrada / descartada | 79/79 / 0 | 79/79 / 0 |
| Voseo en textos | 0 | 0 |

- **Resultados:** las 2 consultas con otro orden (`L034-cache`, `X-faja`) varían igual entre repeticiones de la base: es
  variación del modelo en `resolvedPhrases`, no un efecto de la voz.
- **Latencia: no cumple** el criterio (≤ +0,6 s en p50). Dos causas:
  1. redactar en la misma llamada alarga cada llamada al modelo unos 0,6 s, aunque el texto visible solo crece ~55
     tokens (en las 34 consultas con una sola llamada: 4,09 → 4,87 s);
  2. con los campos nuevos el agente consulta `search_taxonomy` en el 15 % de las consultas (1,15 llamadas al modelo en
     promedio; la base, 1,00).
- Recortar la intro (ronda 2) no reduce los tokens: el costo no está en el texto visible.

## Decisión del propietario (2026-12-18, chat)

«A ya, B en paralelo»: publicar en CIRA Test solo la capa A, que no cambia el JSON del agente, y rehacer B como una
llamada aparte, corta y en paralelo con la búsqueda del Worker (~2 s), para recuperar la intro y las sugerencias sin
sumar tiempo; B se mide antes de publicarla.

## Ronda 3: solo A (publicada en CIRA Test)

La capa A cambia la plantilla de resultados (`Format Cards2`), el mensaje sin resultados y el tono del prompt (tuteo, sin
voseo, saludo y aclaración nuevos). No agrega campos al JSON del agente ni llamadas.

| Medida | V0 → A |
|---|---|
| p50 n8n, todas | 4,00 → 4,02 s (**+0,02**) |
| p50 n8n en frío / con caché | 4,26 → 4,13 s / 3,97 → 3,98 s |
| p50 del modelo, todas | 1,71 → 1,59 s |
| Tokens de salida (media) | 129 → 152 |
| Mismas empresas y orden | 84/89 |
| Golden (regla de TASK-0034) | 23/31 = 23/31 (mismos 8 fallos) |
| Voseo en textos | 0 |

- **Latencia: cumple** (+0,02 s, dentro del ruido).
- **Resultados:** las 5 diferencias son variación del modelo en `resolvedPhrases`, no un efecto del tono:
  `L007` (operadores; agrega o quita «operador» en ambos sentidos entre frío y caché, igual que en la ronda 2),
  `L032` frío y caché (mismos 5 primeros; solo cambia el orden más abajo) y `X-faja` (las mismas 4 empresas, dos
  invertidas).
- Sin campos de B no hay intro ni sugerencias. La consulta de la Faja abre en «Con experiencia relacionada» porque ninguna
  empresa la declara en su catálogo.

**Publicación (2026-12-18).** [`publish_t39.mjs`](publish_t39.mjs): primero el ensayo en una copia inactiva (aplicar y
revertir, PASS; el flujo vivo quedó sin cambios) y después la publicación en `zbVLoCdR09IA9yQK` (836a1649 → **ddc6f128**,
activo y con la huella funcional igual a la armada). Smoke E2E en el webhook de CIRA Test: «hola», Faja, una consulta sin
resultados y «mantenimiento de bombas en Maracaibo», 4/4 HTTP 200 con los textos nuevos.
**Reversión:** `node publish_t39.mjs revertir <respaldo 836a1649>` (respaldo fuera del repo, en
`%USERPROFILE%\.cpv\n8n_backups\`).

## Ronda 4 (sonda): B en paralelo con la búsqueda (no publicada)

**Diseño (variante P).** La voz la redacta un flujo corto aparte ([`build_voz.mjs`](build_voz.mjs)): el mismo modelo,
sin razonamiento (`reasoning_effort: none`), con un prompt corto y la salida en JSON. CIRA Test la llama como un
ítem más del nodo HTTP de la búsqueda ([`build_t39.mjs`](build_t39.mjs) `P`), y n8n envía las dos peticiones a la vez.
Lo que se comprobó en las copias:
- **Envío simultáneo:** el flujo de la voz arranca unos 65 ms después que el nodo HTTP, y el nodo termina junto con
  la voz.
- **Credencial del Worker:** n8n no admite el tipo de autenticación calculado por ítem (con una expresión, ambas
  peticiones fallan), así que esa credencial viaja también a la voz. Por eso la voz se llama por la red interna del
  servidor (`127.0.0.1:5678`), su flujo no guarda ejecuciones y solo atiende peticiones locales.
- **Validación:** el texto de la voz pasa por la misma validación (`vozDelAgente`) en un nodo nuevo, `Separar voz`.
  Si falla la voz, la plantilla queda como en A. Si falla la búsqueda, el flujo falla como antes.
- **Modelo:** `reasoning_effort: minimal` no es un valor válido para este modelo; `none` sí (0 tokens de razonamiento).

**Sonda: 6 consultas, 5 de ellas búsquedas, A y P en copias aisladas.**

| Consulta | Nodo HTTP A → P | Tokens de la voz |
|---|---|---|
| operadores | 1,25 → 3,15 s | 59 |
| tratamiento de aguas de perforación | 1,12 → 2,75 s | 66 |
| Faja del Orinoco | 1,16 → 2,08 s | 85 |
| zapatos de cuero (fuera del sector) | 0,63 → 2,77 s | 57 |
| operaciones costa afuera | 0,92 → 2,39 s | 56 |

- **Latencia: no cumple.** Suma +1,6 s en la mediana del nodo HTTP, más que B en la misma llamada (+0,6 a +0,9 s).
  La búsqueda del Worker tarda ~1 s con la caché actual, y la llamada aparte al modelo tarda 2 a 3 s aunque solo
  escribe 55 a 85 tokens, así que no queda tiempo que aprovechar.
- **Tono: muy bueno.** Las intros son cálidas, sin nombres ni cifras, y el enfoque «experiencia» abre la vista
  correcta en la Faja y en costa afuera. Un ejemplo: «La Faja Petrolífera del Orinoco, al norte del río Orinoco, es la
  principal zona de crudo extrapesado del país. Revisé el directorio de afiliados de la Cámara: ninguna empresa
  declara la Faja Petrolífera del Orinoco en su catálogo, pero 4 tienen experiencia relacionada.»
- **Hallazgo del método:** en PowerShell 5.1, `Invoke-RestMethod` devuelve texto con JSON tan grandes, así que la
  comprobación de versión de `bench_t39.ps1` no protegía en las rondas 1 a 3. Ahora la lee node. Los respaldos y la
  versión viva coincidían igual: la publicación de A la verificó `publish_t39.mjs`, que sí lee bien.

**Decisión del propietario (chat):** probar un modelo más rápido solo para la voz.

## Ronda 5: B en paralelo con modelos rápidos (no publicada)

Barrido previo en un flujo temporal: 6 consultas × 2 repeticiones, con el prompt de la voz y medido de ida y vuelta.
Medianas: `gpt-5.4-nano` 1,42 s; `gpt-5.4-mini` 1,64 s; `gpt-4o-mini` 1,68 s; `gpt-4.1-mini` 1,78 s;
`gpt-6-luna` 1,78 s; `gpt-6.1-terra` 2,61 s. `gpt-6-astra` no admite `reasoning_effort: none`. Después, el
benchmark completo con las mismas 89 consultas, A y las dos variantes a la vez:

| Medida | A | P-mini (`gpt-5.4-mini`) | P-nano (`gpt-5.4-nano`) |
|---|---|---|---|
| p50 n8n, todas | 3,87 s | 4,79 s (**+0,92**) | 4,68 s (**+0,82**) |
| p50 en frío / con caché | 4,09 / 3,82 s | 4,81 / 5,03 s | 4,98 / 4,69 s |
| p50 del nodo HTTP (búsqueda, o búsqueda y voz) | 0,85 s | 1,55 s | 1,43 s |
| Mismas empresas y orden | — | 83/89 | 85/89 |
| Golden (regla de TASK-0034) | 21/31 | 23/31 | 23/31 |
| Intro mostrada / descartada | — | 79/79 / 0 | 79/79 / 0 |
| Voseo | 0 | 0 | 0 |

- **Latencia: ninguna cumple.** La búsqueda del Worker tarda ~0,85 s en la mediana y la voz, incluso con nano, ~1,4 s.
  En esta ronda A sacó 21/31 en el golden (23 en la ronda 3): esa diferencia es variación entre corridas.
- **Nombres:** las «intros con nombre de resultado» que marca el evaluador (7 con mini, 18 con nano) son palabras
  comunes que también aparecen en nombres de empresas («construcción», «levantamiento artificial», «operadores»).
  Ninguna intro nombra una empresa.
- **Calidad:** mini redacta casi como el modelo del agente. Nano alarga las frases (pasa de 130 caracteres) y comete
  errores de hecho: describe las macollas como «estructuras para la conexión de líneas, válvulas y tuberías».

## Conclusión sobre B

Todas las formas medidas de B suman entre +0,6 y +1,6 s en la mediana:

| Forma de B | Costo en la mediana |
|---|---|
| En la misma llamada del agente | +0,63 a +0,90 s (frío) |
| En paralelo, con el modelo del agente | +1,6 s (sonda) |
| En paralelo, con `gpt-5.4-mini` | +0,92 s |
| En paralelo, con `gpt-5.4-nano` | +0,82 s |

El piso lo pone la primera respuesta del modelo (~1 s), y la búsqueda ya tarda menos que eso. Con el criterio de
≤ +0,6 s, B no se publica. Si se acepta el costo, la opción más simple es B en la misma llamada: una sola llamada al
modelo, sin flujo extra y sin que la credencial del Worker viaje a otro flujo.

## Publicación de B (2026-12-18)

Por decisión del propietario («sí, cierra y publica la capa B»), se publicó B en la misma llamada del agente, aceptando
su costo (+0,63 a +0,90 s en frío en las rondas 1 y 2): `zbVLoCdR09IA9yQK` ddc6f128 → **db4dfd08**. El ensayo en una
copia inactiva pasó, y el smoke E2E respondió 4/4 con la intro delante de los resultados.
