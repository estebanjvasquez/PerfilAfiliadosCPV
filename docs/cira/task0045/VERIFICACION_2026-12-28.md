# TASK-0045 — Verificación con datos (2026-12-28)

Pedida por Esteban en el chat. Solo lectura sobre staging y copias aisladas; sin cambios en flujos, Worker ni datos.
Complementa `docs/orquestador/tasks/0045-cira-intencion-conocimiento-perfiles.md`.

## 1. Qué hay en los perfiles (pgsql de staging, 406 afiliadas activas)

| Contenido | Empresas |
|---|---:|
| Sin servicios, sin categorías CPV y sin experiencias | **238 (59 %)** |
| Con servicios | 148 |
| Con categorías CPV | 132 |
| Con experiencias | 92 |

De las 238, 237 tienen sector principal. No se comprobó la base de producción: puede estar más completa.
Diccionario: 1.893 términos, 25 alias, 214 relaciones término–CPV aprobadas y 9.281 pendientes de revisión.

## 2. Comparación con consultas reales

36 consultas reales de usuarios (fuera del repo), una pasada, un turno. Criterio de acierto fijado antes de ver
respuestas: patrón de texto por consulta sobre nombre, sectores, servicios, CPV y experiencias, con filtro de lugar.

| Variante | Cobertura media | Precisión media | Falsos vacíos |
|---|---:|---:|---:|
| Copia de producción (T42-A, mismo prompt) | 41,7 % | 55,2 % | 8 |
| O3 (candidato T43) | 54,6 % | 73,2 % | 1 |
| Consulta de producción, leyendo además CPV y experiencias (simulada) | **68,4 %** | 63,0 % | 1 |
| Unión de esta última y O3 (simulada) | 75,4 % | 57,0 % | – |

- De las parejas consulta–empresa válidas, 192 (37 %) constan en nombre, sector o servicios, 74 (14 %) solo en CPV y
  258 (49 %) solo en experiencias. Producción no lee estas dos últimas fuentes.
- La consulta de producción sobre el perfil ampliado supera en aciertos a O3 en 16 consultas, empata en 15 y pierde en 5.
- O3 falla con «el tigre estado anzoategui»: envía el lugar completo como ciudad y devuelve 0 (hay 7).

## 3. Causa en el intérprete

El prompt de producción incluye sectores, un mapa de sinónimos, acceso al catálogo de servicios y la regla de buscar por
raíz en varias columnas. El de O3 no recibe catálogo y pide la actividad «en palabras del usuario»; Compilar envía esa
única frase.

## 4. Conclusión

- Agente que recorra los perfiles: no ahora. El texto libre disponible son las experiencias de 92 empresas, ya indexadas.
- Base aparte: no. `empresa_search_documents` ya reúne esas fuentes.
- Sí: dar el catálogo al intérprete, que proponga servicios, sectores y raíces, y buscar varias variantes sobre el perfil
  completo, ordenando por evidencia.
- Completar los 238 perfiles es la mejora que ninguna técnica de búsqueda sustituye.

## 5. Límites

Muestra pequeña y elegida a mano; una pasada; criterio por texto, sin juicio humano, que favorece las coincidencias
literales. La copia de producción devuelve resultados sin orden de relevancia y usa datos de staging. La fila simulada no
mide latencia ni orden.
