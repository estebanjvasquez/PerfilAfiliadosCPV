# TASK-0044 — CIRA: corregir cómo se arma la búsqueda a partir de la intención y medir el recall frente a producción

| Campo | Valor |
|---|---|
| Estado | **IN_PROGRESS** (2026-12-28) |
| Fuente | Instrucción del propietario (Esteban) en el chat de la sesión, 2026-12-28: «si, registra la tarea y prueba la búsqueda por raíces». No hay comentario en el Issue #2 todavía. Esa instrucción no es un registro de autorización del orquestador |
| Relación | Nace de la revisión humana de TASK-0043 (veredicto 0 de Esteban: el CIRA de producción, `Z2OvMPk0zj2MSYwL`, entiende mejor y da mejores resultados). Su diagnóstico: el intérprete se acerca a lo pedido, pero la primera búsqueda sale mal, y las preguntas de seguimiento dan mejores resultados |
| Autoriza | Investigar y probar en copias aisladas de staging: la copia del Worker `perfilafiliados-mcp-t42-prueba` y las copias de n8n de TASK-0042/0043 |
| No autoriza | Tocar producción, CIRA Test (`zbVLoCdR09IA9yQK`), el flujo de producción ni sus sesiones; sustituir el chat activo; `main`/`master` |
| Rama / HEAD al materializar | `fix/sec-01-r4-01-role-editor-preserve` @ `a518da7`. Cambios locales del propietario conservados sin tocar |

## Problema

En TASK-0042/0043, el intérprete produce una intención correcta, pero la etapa «Compilar» manda al buscador la
actividad como frase literal. En N-01 («empresas de electricidad industrial con sede en Valencia») la intención fue
`actividad: "electricidad industrial"`, sede Valencia, y la búsqueda fue `query: "electricidad industrial"` con
`sin_ampliar: true`. Solo coincidió la búsqueda de texto exacto: salieron 4 empresas, y faltaron ELEKTROMEK (83),
Interamericana de Cables (401) y Costel (95). El evaluador automático no lo detectó porque mide los requisitos, no el
recall.

## Alcance

1. Sonda directa al buscador de la copia aislada: cómo cambia el recall según cómo se arme la consulta.
2. Regla general en «Compilar» (sin excepciones por frase, lugar, empresa ni ID) para construir la consulta a partir de
   la intención: raíz de la actividad y calificativos genéricos fuera de la consulta.
3. Casos con la lista de empresas esperadas (recall), tomados de la revisión humana y de consultas reales.
4. Comparación frente a producción, que Esteban consulta directamente, y frente a las copias B/O3.

## Avance

- **2026-12-28, sonda de raíces** ([`docs/cira/task0044/sonda_raices.mjs`](../../cira/task0044/sonda_raices.mjs),
  evidencia [`evidencia/sonda_raices.json`](../../cira/task0044/evidencia/sonda_raices.json); solo lectura).
  N-01, sede Valencia:

  | Consulta | `sin_ampliar` | Resultados | Faltantes halladas |
  |---|---|---|---|
  | «electricidad industrial» (actual) | sí / no | 4 / 4 | 0/3 |
  | «electric» (raíz) | sí / no | 7 / 7 | **3/3** (ELEKTROMEK 1.º, Interamericana 4.º, Costel 5.º) |
  | «electric industrial» | sí / no | 0 / 0 | 0/3 |
  | «electricidad» | sí / no | 8 / 8 | 2/3 (falta Costel) |

  Lectura:
  - `sin_ampliar` no influye en este caso.
  - Lo que limita es el calificativo «industrial» unido a la actividad.
  - Con la raíz sola aparecen las 7 esperadas.
  - Combinar dos raíces devuelve 0, así que no basta con pasar cada palabra a raíz.

  Es un solo caso: falta comprobar la regla en un lote con recall antes de cambiar «Compilar».
