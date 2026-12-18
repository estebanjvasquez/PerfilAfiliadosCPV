# TASK-0040 — Mapa de regiones, campos e instalaciones para CIRA (borrador para revisión)

**Estado:** borrador construido y probado en el Worker (rama `feat/t40-regiones-campos`, commit `08d0614` de
`perfilafiliados-mcp`). **Sin conectar a la búsqueda y sin desplegar.** El catálogo del propietario pide: «No importar
en sistemas activos sin revisión y autorización».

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
  - **Exclusiones:** «Cardón IV» es el bloque de gas, no la refinería; «crudo Guafita blend» es un crudo, no trabajo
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

## Para decidir (propietario o Cámara)

1. **Evidencias fuera del catálogo.** Sin ellas, la Faja tiene evidencia en 20 empresas; con ellas, en 40. Son:
   - las empresas mixtas Petropiar, Petrocedeño, Petromonagas, Sinovensa, Petro San Félix, Petroindependencia y
     otras;
   - Morichal y San Diego de Cabrutica, para la Faja;
   - Anaco, San Tomé y Punta de Mata, para Oriente;
   - METOR, FertiNitro y Superoctanos, para el complejo Jose.

   ¿Se aceptan como evidencia de su región o instalación?
2. **«Hamaca» y «Cerro Negro» sueltos en la consulta** (casos C14 y C15). Hoy el mapa los exige con contexto
   («proyecto Hamaca», «campo Cerro Negro»), porque «hamaca» es una palabra común. En las experiencias sí aparecen como
   «proyecto Hamaca» y «mejorador Cerro Negro». ¿Leerlos sueltos en una consulta del sector?
3. **«en Jose» sin «complejo»** (casos C12 y C13). Hoy solo se resuelve con «complejo», «polo» o el nombre de una
   planta (METOR). ¿Leer «Jose» suelto en una consulta del sector?
4. **Santa Bárbara (Monagas).** Las experiencias la mencionan por su planta de extracción y su termoeléctrica.
   ¿Cuentan como trabajo en el campo?
5. **Cardón IV** (gas costa afuera, Golfo de Venezuela) aparece en 15 experiencias y no está en el catálogo. ¿Se
   agrega como registro?
6. **Tierra y Lago sin precisar.** Tía Juana, Lagunillas, Bachaquero, Cabimas y Urdaneta escritos solos quedan como
   «sin precisar»: se muestran, pero no prueban un campo exacto (casos C05 y C06).

## Cómo se conectará (siguiente paso de la tarea)

- **`search_empresas`** recibirá un parámetro `lugar`, con el texto del usuario, y el Worker lo resolverá. Según el
  lugar:
  - **región, campo o instalación:** filtra por experiencias con evidencia de ese lugar. Cada empresa lleva la
    frase que lo prueba;
  - **estado:** sigue filtrando por la sede, como hoy `ciudad`;
  - **caso ambiguo:** devuelve las opciones para que CIRA pregunte.
- **El agente** pasará el lugar en `lugar`, corregirá la errata y mandará la palabra corregida en `query`.
- **Sin resultados en el lugar:** CIRA mostrará lo que hay en el resto del país y lo explicará.
- **Antes de publicar:** se medirá con los 22 casos del catálogo, el corpus de TASK-0034 (sin regresiones) y los
  casos del chat.
