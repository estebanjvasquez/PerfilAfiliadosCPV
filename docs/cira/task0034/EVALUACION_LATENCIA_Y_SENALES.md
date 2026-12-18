# TASK-0034: evaluación de latencia de CIRA y reducción de señales de búsqueda

| Campo | Valor |
|---|---|
| Fecha | 2026-12-18 |
| Encargo | Propietario, 2026-12-18. Se acepta el caché de ~60 s; buscar que el flujo responda más rápido. Evaluar dos cosas: n8n en un contenedor del VPS solo para los flujos (el servidor actual está en Europa), y la consulta a Supabase, reducida a cuatro señales: sector, taxonomía CPV, servicio y texto de la empresa |
| Estado | **Evaluación, sin cambios en vivo.** Ninguna de las opciones está autorizada |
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

## 6. Próximos pasos propuestos (requieren autorización)

1. **Opción B**:
   - subir una vista previa del Worker con su ubicación cerca de Oregón, sin tráfico;
   - repetir el A/B de §5g con dos brazos: Worker actual y Worker cerca de la base;
   - reportar los números.
2. **Cuatro señales**: variante en el arnés aislado, benchmark de calidad y latencia, e informe sin desplegar.
3. **Opción A**, solo si el propietario la pide: n8n temporal en el VPS con credenciales de prueba, copia aislada del flujo, A/B y retiro al terminar.
