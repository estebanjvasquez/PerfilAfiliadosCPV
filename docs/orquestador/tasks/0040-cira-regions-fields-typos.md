# TASK-0040 — CIRA Test: búsqueda por regiones y campos petroleros, errores de escritura y respaldo sin ubicación

| Campo | Valor |
|---|---|
| Estado | **DEPLOYED_FOR_OWNER_UAT** (2026-12-21). Worker `perfilafiliados-mcp` `03c3ca97` → `49fe01e3` (código `57c52a0`, rama `feat/t40-regiones-campos`, sin fusionar); CIRA Test `zbVLoCdR09IA9yQK` `db4dfd08` → `89b75a77`. Resultados y reversión en [`docs/cira/task0040/RESULTADOS.md`](../../cira/task0040/RESULTADOS.md); mapa y decisiones en [`MAPA_LUGARES.md`](../../cira/task0040/MAPA_LUGARES.md) |
| Fuente | Chat de Claude Code, 2026-12-18. El propietario comparó «eperadores en la fala» (errores de escritura intencionales) en CIRA de producción (2 empresas, «Operadores en la Faja del Orinoco») y en CIRA Test (0 resultados, «Operadores en Falcón»): «se supone que estamos trabajando para tener un mejor buscador y me parece que el primero sigue ganando». Después: «sí crea la TASK-0040 y autorizo en el Worker. El mapa por regiones es importante ya que los usuarios pueden hacer así también las búsquedas, también por campos». No hay comentario del Issue #2: este archivo es la referencia versionada |
| Relación | Sigue a TASK-0039 (voz de CIRA Test, A + B publicadas en `zbVLoCdR09IA9yQK` @ `db4dfd08`). TASK-0038 sigue siendo del agente de staging |

## Diagnóstico (2026-12-18, ejecuciones leídas por la API de n8n)

| | Producción (`Z2OvMPk0zj2MSYwL`, ejecución 29814) | CIRA Test (`zbVLoCdR09IA9yQK`, ejecución 30427) |
|---|---|---|
| Interpretación | «Operadores en la Faja del Orinoco» | «Operadores en Falcón» |
| Búsqueda | SQL libre: sector `operadores` y estado Anzoátegui, Guárico o Monagas | `query: "eperadores"`, `ciudad: "falcon"`, `resolvedPhrases: ["operadores"]` |
| Resultado | 2 empresas | 0 y el mensaje de «no encontré» |

1. **Región:** en producción el modelo tradujo por su cuenta «Faja» a tres estados con OR (su prompt no tiene ninguna
   regla de regiones). En CIRA Test, `ciudad` del Worker acepta una sola ciudad o estado (`ilike` contra la ciudad o el
   estado de la dirección de la empresa), así que no se puede pedir una región. «Que empresas explotan la fala»
   (ejecución 29630) también dio 0 aunque el agente entendió «faja».
2. **Errores de escritura:** el agente leyó «fala» como Falcón y no como la región petrolera, y mandó la errata en
   `query`. El prompt lo pide así: «Error de tipeo evidente: deja "query" como la escribió el usuario».
3. **Sin respaldo:** cuando el filtro de ubicación deja 0 resultados, CIRA Test no muestra nada más.
4. **Medición:** el benchmark de TASK-0031/0034/0039 mide CIRA Test contra sí mismo. No incluye regiones, campos ni
   errores de escritura, ni compara con producción.

## Alcance

1. **Mapa de regiones y campos petroleros → estados** (y, cuando aplique, municipios o ciudades). Por ejemplo:
   - Faja Petrolífera del Orinoco y sus áreas: Boyacá, Junín, Ayacucho, Carabobo;
   - Lago de Maracaibo, Costa Oriental y Costa Occidental del Lago;
   - Oriente y Norte de Monagas;
   - Occidente;
   - Barinas-Apure;
   - costa afuera;
   - campos y zonas operativas que los usuarios escriben como lugar (El Furrial, Punta de Mata, Anaco, San Tomé, El
     Tigre, Morichal, Tía Juana, Lagunillas, Bachaquero, Cabimas, Ciudad Ojeda y otros);
   - complejos y refinerías (Jose, Amuay, Cardón, El Palito, Puerto La Cruz).

   El mapa es un borrador que revisa el propietario o la Cámara antes de publicar. Vive versionado en el Worker, no en
   el prompt.
2. **Worker** (`estebanjvasquez/perfilafiliados-mcp`, autorizado por el propietario):
   - `search_empresas` acepta una región o un campo, o una lista de estados, y filtra con OR sobre la ciudad o el
     estado;
   - las palabras de la región se suman a la búsqueda en las experiencias, porque «operar en la Faja» también es
     haber trabajado allí;
   - la respuesta indica qué estados se usaron, para explicarlo al usuario.
3. **Prompt del agente de CIRA Test:**
   - las regiones y campos van en el parámetro nuevo;
   - las erratas se corrigen primero hacia términos y lugares del sector petrolero, y la palabra corregida va en
     `query`;
   - si la ambigüedad es real, se pregunta.
4. **Respaldo sin ubicación:** si la búsqueda con ubicación da 0, se repite sin ella y se explica («No encontré
   operadores con sede en Falcón; estos son los del resto del país»). Solo suma tiempo en esos casos.
5. **Medición:**
   - corpus nuevo de regiones, campos y erratas;
   - el corpus de TASK-0034 para comprobar que no hay regresiones;
   - comparación con la interpretación de producción, leyendo sus ejecuciones existentes por la API, sin llamar a su
     webhook.

## Criterios

- Las consultas por región o campo devuelven empresas de esa zona cuando existen.
- «eperadores en la fala» devuelve operadores de la Faja.
- Golden de TASK-0034 sin pérdidas.
- p50 del corpus de TASK-0034 sin aumento > 0,3 s. Las consultas con respaldo pueden tardar más.
- Sin voseo.

## Autoriza

- Rama nueva en `perfilafiliados-mcp` desde el commit desplegado. Pruebas aisladas y despliegue del Worker si cumple
  los criterios, con la versión anterior anotada para revertir.
- Cambios en los nodos de `zbVLoCdR09IA9yQK` (CIRA Test), con respaldo fuera del repo, copias aisladas para medir y
  publicación con ensayo.

## No autoriza (gates)

- El flujo de producción `Z2OvMPk0zj2MSYwL` ni sus kioscos; llamar a su webhook.
- `CIRA_log`, `chat_memory`, el flujo de votos.
- Laravel, `main`, producción.
- Cambiar el modelo del agente.

## Avance (2026-12-18)

- **Catálogo:** el propietario entregó `CIRA-catalogo-y-casos.json`, con 62 registros, regiones, áreas de la Faja, 1
  pendiente y 22 casos de prueba. Su alcance dice: «No importar en sistemas activos sin revisión y autorización».
- **Mapa:** construido en el Worker (`src/lugares/`) como reglas sobre ese catálogo sin cambiarlo. Calibrado en
  solo lectura con las 961 experiencias de las 92 empresas activas que tienen experiencias; la exportación quedó
  fuera del repo y se borró del servidor.
- **Diseño de evidencia:** la sede nunca prueba trabajo en un campo (casos C02, C05 y C10); la evidencia es el texto
  de las experiencias.
- **Pendiente:** las decisiones del propietario listadas en `MAPA_LUGARES.md` y, después, conectar el mapa a la
  búsqueda (parámetro `lugar`), al prompt y al respaldo sin ubicación, y medir.

## Avance (2026-12-18 a 2026-12-21)

- **Decisiones del propietario** sobre las seis preguntas del mapa (todas «sí» salvo la 2: «Hamaca» y «Cerro Negro»
  sueltos siguen exigiendo contexto). Después pidió en el chat:
  - **«operadores de la Faja»:** primero las operadoras verificadas del sector, con el campo. Si no hay, decirlo sin
    llenar ese espacio con contratistas. Aparte, «Contratistas con trabajos documentados en …», con el trabajo y el
    cliente;
  - **regiones:** que traigan también las afiliadas con sede en los estados de sus campos. Hecho para Faja, Occidente,
    Oriente, Centro, Centro Sur y, por decisión del propietario del 2026-12-21, también el Lago (Zulia). Las
    empresas con trabajo documentado van primero.
- **Medición:** tres rondas en copias aisladas. En la final se cumplen todos los criterios:
  - golden 23/31 igual que la base;
  - p50 del corpus en frío +0,11 s;
  - sin voseo;
  - «eperadores en la fala» da la respuesta de operadoras de la Faja.
- **Despliegue:** primero el Worker (compatible hacia atrás), luego el ensayo y la publicación del flujo. Se borraron
  el Worker temporal y las copias de prueba.

## Siguiente

UAT del propietario en CIRA Test (`RESULTADOS.md`, «Para el propietario»). La fusión de
la rama del Worker queda para una entrega autorizada. STOP.
