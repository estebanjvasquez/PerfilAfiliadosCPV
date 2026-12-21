# TASK-0040 — Mapa de regiones, campos e instalaciones para CIRA

**Estado:** el propietario revisó el borrador y decidió las seis preguntas el 2026-12-18 (ver «Decisiones del
propietario»). Con esas decisiones el mapa quedó conectado a `search_empresas` en la rama `feat/t40-regiones-campos`
de `perfilafiliados-mcp` (commits `9df46c8`, `31ab74c` y `48ecd9e`). El resultado de la medición y el despliegue están
en [`RESULTADOS.md`](RESULTADOS.md). El catálogo del propietario pide: «No importar en sistemas activos sin revisión y
autorización»; esta revisión es la de sus decisiones.

## Qué hace

- **Catálogo:** es el del propietario (`CIRA-catalogo-y-casos.json`, versión 2026-12-18), tal cual: 62 registros
  (campos, bloques, refinerías y complejos petroquímicos), 6 regiones, las 4 áreas de la Faja y 1 pendiente.
- **Encima, solo reglas:**
  1. **Qué pide el usuario** (`resolverLugar`). Por ejemplo:
     - «la fala» → Faja (errata corregida);
     - «Tía Juana» → ofrece Tierra o Lago;
     - «Carabobo» → pregunta si es el estado o el área de la Faja;
     - «bloque Carabobo 1» → el bloque;
     - «estado Carabobo» → el estado.
  2. **Si una experiencia prueba trabajo en ese lugar** (`evidenciaLugar`). Solo cuenta lo que dice el texto de la
     experiencia. **La sede de la empresa nunca prueba trabajo en un campo** (casos C02, C05 y C10).
- **Reglas de coincidencia:**
  - **Nombre único** (Boscán, Furrial, Corocoro, Huyaparí, El Palito, Amuay…): basta el nombre.
  - **Con contexto:** el nombre cuenta solo si va precedido de «campo», «bloque», «estación», «refinería» o
    «complejo». Se usa para los nombres que también son palabras comunes o pueblos: Centro, Oficina, La Paz, Mara,
    La Victoria, Las Mercedes, Jose, Morón y otros.
  - **Cortes:** «municipio», «estado», «ciudad», «servicio», «avenida»… anulan el contexto.
  - **Exclusiones:** «Cardón IV» es el bloque de gas (registro `CPV-001`, decisión 5), no la refinería; «crudo Guafita blend» es un crudo, no trabajo
    en el campo; «faja transportadora» no es la Faja; «campo San José» no es Jose.

## Calibración con datos reales

Se usaron las 961 experiencias de las 92 empresas activas que tienen experiencias, leídas de staging en solo lectura.
Estas son trampas reales que el mapa ya descarta:

| Texto real | Sin reglas | Con reglas |
|---|---|---|
| «unidades 1, 2, 3 y 4 de planta centro» | campo Centro | nada (es la termoeléctrica) |
| «estación municipio Mara» | campo Mara | nada |
| «EE/SS de La Victoria, estado Aragua» | campo La Victoria | nada |
| «estación de servicio Texaco Las Mercedes (Caracas)» | campo Las Mercedes | nada |
| «campo San José, bloque DZO» | complejo Jose | nada |
| «facilidades de Cardón IV» | refinería Cardón | nada |
| «crudo Guafita blend» | campo Guafita | nada |

**Pruebas:** 60/60 (`scripts/probar-lugares.mjs`): los 22 casos del catálogo, en lo que toca al lugar, más las
trampas anteriores.

## Tabla del mapa

«Empresas con mención» cuenta las empresas activas cuyas experiencias prueban trabajo en ese lugar según su regla.
| Id | Nombre (alias) | Región | Estados | Regla | Empresas con mención | Nota |
|---|---|---|---|---|---|---|
| VE-001 | Boscán | Occidente | Zulia | nombre | 4 |  |
| VE-002 | Mene Grande (Menegrande) | Occidente | Zulia | nombre | 1 |  |
| VE-003 | La Paz | Occidente | Zulia | con contexto | 1 |  |
| VE-004 | Mara | Occidente | Zulia | con contexto | 1 |  |
| VE-005 | La Concepción | Occidente | Zulia | con contexto | 0 |  |
| VE-006 | La Rosa | Occidente | Zulia | con contexto | 0 |  |
| VE-007 | Tía Juana Tierra | Occidente | Zulia | nombre | 0 |  |
| VE-008 | Lagunillas Tierra | Occidente | Zulia | nombre | 1 |  |
| VE-009 | Barúa | Occidente | Trujillo | nombre | 0 |  |
| VE-010 | Motatán | Occidente | Trujillo | con contexto | 0 | Motatán también es un pueblo de Trujillo |
| VE-011 | Tiguaje | Occidente | Falcón | nombre | 0 |  |
| VE-012 | Cumarebo | Occidente | Falcón | con contexto | 0 | Cumarebo también es un pueblo de Falcón |
| VE-013 | Cabimas Lago | Lago | Zulia | nombre | 0 |  |
| VE-014 | Tía Juana Lago | Lago | Zulia | nombre | 1 |  |
| VE-015 | Lagunillas Lago | Lago | Zulia | nombre | 0 |  |
| VE-016 | Bachaquero Lago | Lago | Zulia | nombre | 1 |  |
| VE-017 | Urdaneta Este Lago | Lago | Zulia | nombre | 0 |  |
| VE-018 | Urdaneta Oeste Lago | Lago | Zulia | nombre | 0 |  |
| VE-019 | Lama | Lago | Zulia | con contexto | 0 |  |
| VE-020 | Lamar | Lago | Zulia | con contexto | 0 |  |
| VE-021 | Centro (Bloque III: Centro) | Lago | Zulia | con contexto | 2 | «Planta Centro» (termoeléctrica) no es el campo Centro |
| VE-022 | Ceuta (Bloque VII: Ceuta) | Lago | Zulia | con contexto | 0 |  |
| VE-023 | El Furrial (Furrial) | Oriente | Monagas | nombre | 9 |  |
| VE-024 | Jusepín | Oriente | Monagas | nombre | 8 |  |
| VE-025 | Orocual | Oriente | Monagas | nombre | 3 |  |
| VE-026 | El Carito (Carito) | Oriente | Monagas | nombre | 1 |  |
| VE-027 | Pirital | Oriente | Monagas | con contexto | 0 | Pirital también es un pueblo de Monagas |
| VE-028 | Santa Bárbara | Oriente | Monagas | con contexto | 2 | Santa Bárbara del Zulia es otro lugar; en Monagas se menciona por su planta de extracción |
| VE-029 | Mulata | Oriente | Monagas | con contexto | 0 |  |
| VE-030 | Travi | Oriente | Monagas | con contexto | 0 |  |
| VE-031 | Boquerón | Oriente | Monagas | con contexto | 1 |  |
| VE-032 | Quiriquire | Oriente | Monagas | nombre | 1 |  |
| VE-033 | Oficina | Oriente | Anzoátegui | con contexto | 1 |  |
| VE-034 | Limón | Oriente | Anzoátegui | con contexto | 0 |  |
| VE-035 | Las Mercedes | Oriente | Guárico | con contexto | 0 |  |
| VE-036 | Tucupita | Oriente | Delta Amacuro | con contexto | 0 |  |
| VE-037 | Corocoro | Oriente | Sucre | nombre | 3 |  |
| VE-038 | Huyaparí (Huyapari, Hamaca) | Faja | Anzoátegui | nombre | 6 | Hamaca (alias) se exige con contexto: ver ALIAS_CON_CONTEXTO |
| VE-039 | Bare | Faja | Anzoátegui | con contexto | 2 |  |
| VE-040 | Dobokubi | Faja | Anzoátegui | nombre | 1 |  |
| VE-041 | Melones | Faja | Anzoátegui | con contexto | 0 |  |
| VE-042 | Cerro Negro | Faja | Anzoátegui, Monagas | con contexto | 2 |  |
| VE-043 | Jobo | Faja | Monagas | con contexto | 0 |  |
| VE-044 | Uverito | Faja | Monagas | con contexto | 0 |  |
| VE-045 | Boyacá 8 | Faja | Guárico | nombre | 0 |  |
| VE-046 | Junín 5 | Faja | Guárico, Anzoátegui | nombre | 1 |  |
| VE-047 | Junín 12 (Norte Zuata (bloque)) | Faja | Guárico, Anzoátegui | nombre | 0 |  |
| VE-048 | Junín 13 | Faja | Anzoátegui | nombre | 0 |  |
| VE-049 | Carabobo 1 Centro y Norte | Faja | Anzoátegui, Monagas | nombre | 0 |  |
| VE-050 | Silvestre | Centro Sur | Barinas | con contexto | 0 |  |
| VE-051 | Sinco | Centro Sur | Barinas | con contexto | 1 |  |
| VE-052 | Guafita | Centro Sur | Apure | con contexto | 0 | «crudo Guafita blend» es el nombre de un crudo, no trabajo en el campo |
| VE-053 | La Victoria | Centro Sur | Apure | con contexto | 0 |  |
| VE-054 | Amuay | Occidente | Falcón | nombre | 9 |  |
| VE-055 | Cardón | Occidente | Falcón | nombre | 8 | Cardón IV es un bloque de gas costa afuera, no la refinería |
| VE-056 | Bajo Grande | Occidente | Zulia | nombre | 4 | Las menciones son del sistema de transporte y la costa de Bajo Grande |
| VE-057 | El Palito | Centro | Carabobo | nombre | 6 |  |
| VE-058 | Puerto La Cruz | Oriente | Anzoátegui | con contexto | 5 |  |
| VE-059 | San Roque | Oriente | Anzoátegui | con contexto | 0 |  |
| VE-060 | Ana María Campos (El Tablazo) | Occidente | Zulia | nombre | 3 |  |
| VE-061 | Hugo Chávez (Morón) | Centro | Carabobo | con contexto | 4 |  |
| VE-062 | José Antonio Anzoátegui (Jose, Complejo Petroquímico Jose) | Oriente | Anzoátegui | con contexto | 10 |  |

Evidencias propuestas (fuera del catálogo), empresas con mención:
- petropiar: 14
- petrocedeno: 14
- petromonagas: 10
- anaco: 9
- morichal: 8
- san tome: 6
- sinovensa: 5
- metor: 5
- petro san felix: 5
- punta de mata: 5
- petroindependencia: 4
- fertinitro: 4
- superoctanos: 2
- san diego de cabrutica: 2
- petromiranda: 1
- petromacareo: 1
- petrourica: 1
- petrojunin: 1
- petrocarabobo: 1
- cabrutica: 1

Empresas con evidencia por región (sin contar propuestas): Occidente 24 · Lago 9 · Oriente 27 · Faja 20 · Centro Sur 3 · Centro 8

## Decisiones del propietario (2026-12-18)

| # | Pregunta | Decisión | En el mapa |
|---|---|---|---|
| 1 | Evidencias fuera del catálogo: empresas mixtas, Morichal, San Diego de Cabrutica, Anaco, San Tomé, Punta de Mata, METOR, FertiNitro, Superoctanos | Sí | Cuentan como evidencia de su región o instalación (`complemento`). La Faja pasa de 20 a 40 empresas con evidencia |
| 2 | «Hamaca» y «Cerro Negro» sueltos en la consulta | No | Siguen exigiendo contexto («proyecto Hamaca», «campo Cerro Negro»). Sueltos, se buscan como texto en los perfiles |
| 3 | «Jose» suelto en la consulta | Sí | En la consulta, «Jose» solo es el complejo Jose. «San José», «José Gregorio» y similares no cuentan. En las experiencias sigue haciendo falta el contexto |
| 4 | Santa Bárbara por su planta de extracción y su termoeléctrica | Sí | Cuentan como trabajo en Santa Bárbara |
| 5 | Cardón IV como registro | Sí | Registro `CPV-001`: Occidente, Falcón, bloque costa afuera; alias «Cardón 4». Catálogo `+r1` |
| 6 | Tía Juana, Lagunillas, Bachaquero, Cabimas y Urdaneta escritos solos | Sí | Quedan «sin precisar Tierra o Lago»: se muestran, pero no prueban un campo exacto. «Urdaneta» exige además contexto petrolero |

Después de las seis decisiones, el propietario pidió dos cosas más en el chat:

- **«Operadores de la Faja».** Interpretar la consulta completa. Primero van las operadoras del sector con evidencia de
  que operan un campo o bloque del lugar, con el campo indicado. Si no hay operadoras verificadas, CIRA lo dice: ese
  espacio no se llena con contratistas. Después, en una sección aparte, «Contratistas con trabajos documentados en …»
  con el trabajo y para quién, cuando consta.
- **Regiones y sus estados.** «Faja» o «Faja del Orinoco» deben traer también las afiliadas con sede en los estados de
  sus campos, y lo mismo para Occidente, Oriente, Centro y Centro Sur. Esas empresas van marcadas aparte, porque la sede
  sola no prueba trabajo en la región.
  - **El Lago de Maracaibo** también suma la sede en Zulia. El propietario lo decidió el 2026-12-21 («el lago si debe
    incluir zulia»), aunque los casos C04 y C20 del catálogo pedían lo contrario. Las empresas con trabajo documentado
    en el Lago van primero.

## Cómo quedó conectado

- **`search_empresas` recibe `lugar`** con el texto del usuario, y el Worker lo resuelve:
  - **región, campo o instalación:** filtra por las experiencias con evidencia de ese lugar. Cada empresa lleva la
    frase que lo prueba, el lugar y, cuando consta, el cliente. En una región se suman, marcadas aparte y después,
    las afiliadas con sede en sus estados;
  - **estado o ciudad:** filtra por la sede, como `ciudad`;
  - **caso ambiguo:** devuelve las opciones y CIRA pregunta con botones («Carabobo»: el estado o el bloque);
  - **pendiente** (Zuata Principal): devuelve la nota y CIRA no afirma nada;
  - **lugar desconocido y sin afiliadas con sede allí:** se busca como texto en los perfiles;
  - **0 empresas en el lugar:** se muestran las del resto del país y se explica (`respaldo`).
- **Operadoras.** Con una consulta de operadoras y un lugar, la respuesta trae tres secciones:
  - **operadoras verificadas:** sector Operadores y una experiencia que describe la operación de un campo, bloque o
    yacimiento, o la participación en una empresa mixta. «Para la gerencia de operaciones» o «para las operaciones
    del campo» no cuentan;
  - **operadoras con sede en los estados de la región;**
  - **contratistas** con trabajos documentados: los 20 primeros, con trabajo y cliente.

  Con los datos de hoy, ninguna de las 9 empresas del sector Operadores tiene una experiencia que pruebe que opera un
  campo, así que CIRA dice que no encontró operadoras verificadas.
- **El agente de CIRA Test** pasa el lugar en `lugar`, corrige la errata («fala» es la Faja, nunca Falcón) y manda la
  palabra corregida en `query`.
