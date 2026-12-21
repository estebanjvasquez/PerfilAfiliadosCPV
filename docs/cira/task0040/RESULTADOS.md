# TASK-0040 — Resultados: regiones, campos, erratas y respaldo sin ubicación en CIRA Test

**Estado:** DEPLOYED_FOR_OWNER_UAT (2026-12-21).

## Qué quedó en vivo

| Pieza | Antes (para revertir) | Ahora |
|---|---|---|
| Worker `perfilafiliados-mcp` | versión `03c3ca97` (código `e33147f`) | versión `49fe01e3`, código `57c52a0` (rama `feat/t40-regiones-campos`, sin fusionar) |
| Flujo de CIRA Test `zbVLoCdR09IA9yQK` | `db4dfd08` (respaldo fuera del repo) | `89b75a77` |

Versiones intermedias del mismo día: Worker `1bcde896` (`48ecd9e`), `8a16fa18` (`249feee`) y `cbd65040` (`0a3293c`);
flujo `e415caaf` (también respaldado fuera del repo). Están detalladas en «Ajustes tras la decisión del Lago».

- **Reversión:**
  - flujo: `node docs/cira/task0040/publish_t40.mjs revertir <respaldo db4dfd08>` (o `<respaldo e415caaf>` para
    volver solo al paso anterior);
  - Worker: `npx wrangler rollback 03c3ca97-07d6-413b-b5fe-15b6b0994885 --name perfilafiliados-mcp`.

  Revertir el Worker solo no rompe CIRA Test. Sin `lugar`, la respuesta del Worker sigue siendo la de antes. Con
  `lugar`, el Worker anterior ignora el parámetro y busca sin ubicación.
- **Flujo de producción `Z2OvMPk0zj2MSYwL`:** no se tocó ni se llamó a su webhook.
- **Limpieza:**
  - el Worker temporal de la prueba se borró (responde 404);
  - las copias de prueba del flujo se borraron (quedan 0);
  - no se escribió en `CIRA_log` ni en `chat_memory`: las copias tenían el registro desactivado, y el humo del flujo en
    vivo queda para la UAT.

## Cambios

- **Worker:**
  - `search_empresas` recibe el parámetro `lugar`, que se resuelve con el mapa de [`MAPA_LUGARES.md`](MAPA_LUGARES.md)
    y las seis decisiones del propietario;
  - respuestas con lugar: ambiguo, pendiente, respaldo y búsqueda como texto;
  - consultas de operadoras en tres secciones: operadoras verificadas, operadoras con sede en los estados de la región
    y contratistas;
  - en las regiones, incluido el Lago (Zulia), las afiliadas con sede en sus estados, marcadas aparte y después de
    las que tienen trabajo documentado allí.
- **Agente de CIRA Test:**
  - `lugar` reemplaza a `ciudad`;
  - «fala», «faya» y «fja» son la Faja, nunca Falcón;
  - la errata corregida va en `query`;
  - «operadores de X» se busca como `query: "operadores"` con `lugar`, y la introducción no afirma que existan.
- **Tarjetas:**
  - el «Dónde» y el «Para» de cada trabajo;
  - las secciones de operadoras;
  - «Con sede en … (estados de …)»;
  - el aviso de respaldo;
  - los botones para elegir el lugar cuando es ambiguo;
  - la nota de lugar pendiente.
- **Scripts de esta carpeta:**
  - `build_t40.mjs` arma el flujo;
  - `bench_t40.ps1` mide;
  - `publish_t40.mjs` hace el ensayo, la publicación y la reversión;
  - `entradas_t40.json` tiene las 125 consultas.

## Medición final (bench3, 2026-12-21)

- **Método:**
  - dos copias aisladas del flujo publicado, con el registro desactivado;
  - V0 = el flujo `db4dfd08` con el Worker en vivo;
  - T40 = este cambio, con un Worker temporal del mismo código.
- **Consultas:** 125, que son las 80 del corpus de TASK-0034 en frío y caché, más 45 de lugares y erratas: los 22
  casos del catálogo (C01–C22), 14 del chat y 9 de control.
- **Antes:** dos rondas (bench1 y bench2) que llevaron a las correcciones de abajo.

| Criterio | V0 | T40 | ¿Cumple? |
|---|---|---|---|
| Golden de TASK-0034 | 23/31 | 23/31, los mismos 8 fallos | Sí, sin pérdidas |
| p50 n8n del corpus, frío | 4,99 s | 5,10 s (+0,11 s) | Sí (límite +0,3 s) |
| p50 n8n del corpus, caché | 5,10 s | 4,66 s | Sí |
| p50 del nodo del Worker, frío y caché | 1,02 s y 0,99 s | 1,00 s y 0,89 s | Sin costo propio |
| Voseo | 0 | 0 | Sí |
| «eperadores en la fala» | 4 (lista libre del modelo) | Respuesta de operadoras de la Faja | Sí |
| Consultas de lugares y erratas sin resultados | 20 de 45 | 9 de 45 | — |

**Las 9 consultas de T40 sin resultados.** Siete lo son a propósito:

- conversación o fuera del sector: «hola», afiliación, «quién te hizo», «zapatos de cuero», «floristería»;
- «servicios en Carabobo»: CIRA pregunta si es el estado o el bloque, con botones;
- «Zuata Principal»: lugar pendiente del catálogo, con su nota.

Las otras dos, «soldar tuberías de plástico…» y C22, tampoco dan resultados en V0.

**Diferencias del corpus en los resultados (9 de 80).** Todas son variación del modelo o del lugar:

- **«operadores» (L007, dos veces):** el modelo no envió el singular «operador» en `resolvedPhrases`, y faltó 1
  empresa de 29.
- **«refinery» (caché) y «fabricantes de cabrías»:** igual, distintas `resolvedPhrases`.
- **«empresas que fabriquen y mantengan balancines»:** 18 contra 10, y T40 dio más.
- **«tratamiento de aguas de perforación en el lago» (L033):** V0 filtraba todo Zulia (3); T40 da las 2 con trabajo
  en el Lago (caso C04).
- **«balacin» (caché):** en T40 la llamada al Worker tardó 121 s y n8n la cortó (0 resultados). Fue la única así en
  las tres rondas (ninguna otra pasó de 4,5 s), y no se repitió en 12 llamadas idénticas al Worker temporal y al vivo (0,6 a 2,9
  s). Sin `lugar`, el código es el del Worker en vivo, así que se trata como una falla pasajera de la infraestructura.

**Casos del chat y del catálogo:**

- «eperadores en la fala», «que empresas explotan la fala?» y C01 dicen que no hay operadoras verificadas en la Faja y
  muestran:
  - las 2 del sector Operadores con sede en sus estados (COSAPI, Monagas; Repsol, Anzoátegui);
  - aparte, 20 de 39 contratistas con su trabajo y su cliente.
- «quién ha trabajado en El Furrial»: 9 empresas con la frase que lo prueba (V0: 0).
- «mantenimiento en Jose»: 7 (V0: 0).
- «operadores en Falcón»: no hay con sede allí; CIRA lo dice y muestra las 9 del país (V0: 0).
- «servicios para el lago» (C04): 6 con trabajo en el Lago, en vez de las 65 de todo Zulia.

## Correcciones durante la medición

- **Falsos positivos de operación:** «para la gerencia de operaciones de la empresa mixta» y «para las operaciones del
  campo Mene Grande» no prueban que la empresa opere. Con esto, ninguna de las 9 del sector Operadores queda como
  operadora verificada.
- **Falsos positivos del Lago:** «Paquete Sur-Centro», «Centro de Refinación» y «sector Urdaneta» (el Lago pasó de 9 a
  7 empresas con evidencia).
- **«Cerro Negro» suelto** (decisión 2) ya no da 0: se busca como texto y CIRA lo explica.
- **Gramática:** «de el Lago» pasa a «del Lago».

## Ajustes tras la decisión del Lago (2026-12-21)

El propietario respondió: «el lago si debe incluir zulia». Esto deja sin efecto, para la sede, lo que piden los casos C04
y C20 del catálogo. Los campos y grupos (Tía Juana, Lagunillas…) siguen sin contar la sede (C02, C05, C10).

| Worker | Código | Cambio |
|---|---|---|
| `8a16fa18` | `249feee` | El Lago suma las afiliadas con sede en Zulia, aparte |
| `cbd65040` | `0a3293c` | Con lugar, en cada grupo van primero las empresas con trabajo documentado allí y después las que entran por su sede. Sin esto, «servicios para el lago» mostraba primero empresas de Zulia sin trabajo en el Lago |
| `49fe01e3` | `57c52a0` | «Proyecto Rafael Urdaneta» (gas costa afuera, Golfo de Venezuela) ya no cuenta como el campo Urdaneta. Afectaba a 2 experiencias |

- **Flujo `89b75a77`:** «estado de» en singular cuando la región tiene un solo estado: «Operadoras con sede en Zulia
  (estado del Lago de Maracaibo)». Se publicó con ensayo previo, desde el respaldo `e415caaf`.
- **Comprobación con el Worker en vivo:**
  - el humo sin `lugar` da los mismos resultados que antes;
  - «operadores en el lago» ahora muestra a Shell (sede en Maracaibo) como operadora con sede en Zulia, y después 6
    contratistas;
  - «empresas en el lago»: 6 con trabajo documentado y 95 con sede en Zulia;
  - «servicios para el lago» empieza por las empresas con trabajo en el Lago.
- **Medición:** estos ajustes solo cambian búsquedas con lugar. El golden y el corpus de TASK-0034 no usan lugar, así
  que no se repitió la medición completa.

## Para el propietario

1. **UAT en CIRA Test.** Probar, entre otras:
   - «eperadores en la fala»;
   - «quién ha trabajado en El Furrial»;
   - «servicios en Carabobo»;
   - «operadores en Falcón»;
   - «empresas en oriente».
2. **El Lago y la sede en Zulia:** resuelto el 2026-12-21. Ver «Ajustes tras la decisión del Lago».
3. **Datos.** Ninguna empresa del sector Operadores tiene una experiencia que diga que opera un campo o bloque. Para
   que CIRA las muestre como operadoras verificadas, esas empresas tendrían que registrar esa experiencia en su perfil.
4. **Integración.** La rama del Worker `feat/t40-regiones-campos` está desplegada, pero no fusionada en su rama
   principal. Eso queda para una entrega autorizada.
