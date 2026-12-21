# TASK-0041 — CIRA Test: configurador del buscador (fuentes, pesos y chat de ajustes con IA)

| Campo | Valor |
|---|---|
| Estado | **DEPLOYED_FOR_OWNER_UAT** (2026-12-21): Worker `0962a3f9`, staging `3917628` (batch 69), CIRA Test `ff553344`. Resultados y reversión: [`docs/cira/task0041/RESULTADOS.md`](../../cira/task0041/RESULTADOS.md) |
| Fuente | Chat de Claude Code, 2026-12-21. Pedido del propietario: «crea un menú configurador del buscador donde el administrador pueda apagar y prender las fuentes de búsqueda, también dar instrucciones al agente de IA (estilo chat) para ajustes similares a los que hicimos de las regiones». No hay comentario del Issue #2: este archivo es la referencia versionada |
| Relación | Sigue a TASK-0040 (lugares y operadoras en CIRA Test, Worker `49fe01e3` desde la rama `feat/t40-regiones-campos`, sin fusionar; CIRA Test `89b75a77`) |

## Decisiones del propietario (2026-12-21, en el chat)

| Pregunta | Decisión |
|---|---|
| ¿A qué CIRA aplican los interruptores? | **Solo CIRA Test.** El flujo de CIRA Test envía el perfil `test`; producción no lo envía y no cambia |
| ¿Qué hace la IA del chat? | **Propone y muestra la vista previa.** Traduce la instrucción a cambios concretos y muestra qué búsquedas cambian, antes y después. Nada se aplica sin «Aprobar»; queda registro y se puede revertir |
| ¿Qué puede ajustar el chat? | **Las cuatro áreas:** mapa de lugares, vocabulario, fuentes y pesos, reglas del agente CIRA |
| ¿Hasta dónde llega la tarea? | **Desplegar en staging si pasa.** Rama nueva, migración ensayada en una copia y pruebas aisladas; si pasan, despliegue en staging, Worker y CIRA Test, con respaldo y reversión. Producción y `main` quedan fuera |

## Alcance

1. **Worker** (rama nueva desde `feat/t40-regiones-campos`):
   - `search_empresas` acepta `perfil: "test"`. Con él, lee de la base de datos (con caché corta) los interruptores y
     pesos de las fuentes, los ajustes del mapa de lugares y el vocabulario de prueba. Sin perfil, el comportamiento es
     idéntico al actual;
   - el mapa de lugares acepta ajustes sobre el catálogo del código: alias, frases que nunca son lugar, complementos
     (empresas o frases que prueban una región o un registro), registros nuevos, regiones nuevas, estados cuya sede
     cuenta en una región y registros desactivados;
   - ruta de vista previa (resultados con la configuración vigente y con un borrador) y ruta de reglas del agente.
2. **Laravel (staging, `feature/upgrade-filament-v3`)**:
   - migración en `pgsql`: ajustes de configuración y propuestas del chat (RLS activa, sin acceso de los roles de la
     API de datos);
   - pantalla «Configurador del buscador» en el grupo CIRA: interruptores y pesos por fuente (perfil de prueba), chat con
     la IA, propuestas con vista previa, Aprobar / Descartar, historial con Revertir;
   - reutiliza proveedor, clave, precios y presupuesto diario de «Configuración del análisis con IA» (TASK-0016);
   - acceso: rol privilegiado del panel o permiso nuevo.
3. **CIRA Test** (`zbVLoCdR09IA9yQK`): envía `perfil: "test"` y suma al agente las reglas aprobadas.

## No autoriza

Flujo de producción `Z2OvMPk0zj2MSYwL` y su webhook; `CIRA_log`, `chat_memory`, votos; producción y `main`; cambio de
modelo del agente; fusionar la rama del Worker en su rama principal.

## Criterios

- Sin perfil, el Worker devuelve lo mismo que `49fe01e3` (golden de TASK-0034 y humo de TASK-0040).
- Con el perfil de prueba y sin ajustes, CIRA Test devuelve lo mismo que hoy; p50 sube como máximo +0,3 s.
- Apagar una fuente la quita de los resultados de CIRA Test y no cambia producción.
- Una instrucción como «el Lago debe incluir Zulia» produce una propuesta válida con vista previa; aprobar la aplica y
  revertir la deshace.
- Sin voseo en los textos nuevos.

## Avance

- 2026-12-21: decisiones del propietario registradas; rama Laravel `feat/t41-configurador-buscador` desde
  `origin/feature/upgrade-filament-v3` @ `e77af77`.
- 2026-12-21: Worker en la rama `feat/t41-configurador` (`9926162`). En un Worker temporal, sin perfil: 41/41 consultas
  iguales al vivo `49fe01e3`; con el perfil de prueba y sin ajustes, también iguales. Desplegado: `36e78837`.
- 2026-12-21: Laravel `76b907b` + `2a99b78`. Suite completa OK (863 pruebas). Respaldo
  `/root/backups/t41-20261221T154637Z`; staging `e77af77` → `2a99b78`, batch 69.
- 2026-12-21: staging no tenía `MCP_EMBED_*` y el token de `/embed` no se rotó. Se creó un token propio del
  configurador (`CIRA_CONFIG_TOKEN`), puesto en el Worker y en el `.env` de staging:
  - Worker `ab9113b` → `0962a3f9`;
  - Laravel `3917628` (filtro CIRA OK, 43 pruebas).
- 2026-12-21: CIRA Test `89b75a77` → `ff553344`, con ensayo previo en una copia inactiva.
  - Benchmark de 125 consultas: p50 n8n −0,06 s en total y +0,22 s con caché; golden 23/31 sin cambios; sin voseo.
  - De punta a punta en staging: Lago → «ya vigente», sin cambios. «chuto → gandola»: aprobar 0 → 7 en CIRA Test,
    revertir → 0. Apagar fuentes semánticas: CIRA Test 1 → 0, producción sigue en 1; revertido.
- Siguiente: UAT del propietario. Fusionar ramas del Worker y llevarlo a producción quedan como entregas aparte. STOP.
