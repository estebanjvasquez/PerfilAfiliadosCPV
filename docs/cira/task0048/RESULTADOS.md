# TASK-0048 · Resultados al 29/12/2026

Todo se ejecutó con empresas y documentos inventados y **modelo simulado**, salvo el control de 149 casos, que usa interpretaciones y respuestas
del buscador grabadas en una regresión anterior.

## Antes y después

Referencia: CIRA Test `149cf292`. Los dos flujos se ejecutan ensamblados, con las mismas entradas.

| Situación | Referencia | Candidato |
|---|---|---|
| 39962, calificativos como cadena o lista | 12 empresas; pide confirmar con cada empresa | 12 del sector, 9 «Operador privado»; dice qué no puede confirmar y pregunta qué significa «internacional» |
| 39962, calificativos ausentes, nulos o mal formados | «Ninguna empresa declara operadoras» | Igual que la fila anterior |
| «Solo públicas», sin ninguna acreditada | Muestra dos, una de ellas privada | Ninguna tarjeta; explica por qué y ofrece ampliar |
| Seis condiciones | Conserva cuatro | Conserva las seis |
| «Cobertura en todo el país» | Se pierde sin aviso | Dice que no puede confirmarla |
| Pregunta mixta de afiliación y empresas | Responde solo sobre empresas | Responde ambas, con cita |
| Voto antes del registro | 404 | Queda pendiente y se confirma solo |
| Dos búsquedas con el mismo número | El voto pasa a la búsqueda ajena | Números distintos; un cruce se rechaza |
| Turno siguiente con estado demorado | Pierde lo buscado | Lo conserva |

## Pruebas ejecutadas

| Prueba | Resultado |
|---|---|
| Laravel completo, `2cb3381` | 925 pruebas, 9.716 comprobaciones, sin fallos |
| Laravel: conector, fuentes y evaluación, `a5bcc47` | 83 pruebas, 848 comprobaciones, sin fallos |
| Worker sobre PostgreSQL desechable, `72f2e89` | 64/64 |
| Candidato ensamblado | 60/60 |
| Cliente del chat | 17/17 |
| n8n 2.30.4 local y navegador | A 14/14, B 14/14 |
| Cadena conector → base → consulta → flujo | 7/7 |
| 149 casos con grabaciones | Referencia 147, candidato 147, ninguna regresión |

Tras el último cambio del conector (`a5bcc47`) se repitieron las pruebas relacionadas, no las 925.

### Los 149 casos

- N-08 y N-14 fallan igual en los dos flujos. Son límites heredados del evaluador o de los datos grabados.
- Cuatro turnos no tienen grabación. En ninguno de los demás cambió lo que se pide al buscador.
- El texto cambia en seis turnos. El más visible es R-21, «¿qué hace la Cámara Petrolera?»: la referencia contesta con un resumen sin cita; el candidato dice que no tiene una fuente autorizada, porque la grabación no incluye documentos. **Consecuencia práctica:** antes de publicar conviene aprobar una fuente institucional básica.
- Esta prueba no evalúa si las instrucciones nuevas cambian la interpretación del modelo. Eso queda pendiente.

## Conector

| Medida, con el sitio inventado | Resultado |
|---|---|
| Primer recorrido | 14 páginas en 0,8 s: 9 publicadas, 2 a revisión, el resto duplicadas u omitidas |
| Segundo recorrido idéntico | 0 cambios, 0 duplicados, 0,4 s, 1,7 KB descargados |
| Página nueva → consultable | Unos 6 s, casi todo conexión de la prueba; el recorrido tarda 0,5 s |
| Edición, retirada y revocación | Se reflejan en la siguiente pregunta de la misma sesión |

En un sitio real el tiempo lo fija la espera entre solicitudes. Una novedad estará disponible tras el siguiente recorrido, que por defecto es diario.

El descargador real también se probó contra direcciones públicas: respuesta normal, 304, sitio sin `robots.txt`, certificado vencido, dominio
que apunta a una dirección interna y archivo demasiado grande.

### Recuperación

En las 36 preguntas del lote reservado que exigen cita, la búsqueda trae todas las páginas esperadas en 34. En 24 la página esperada sale primera.
Fallan G-12 y G-31. No se ajustó nada después de medir. El conjunto de documentos es pequeño: con el sitio real puede ser peor.

## Coste

| Concepto | Cambio frente a la referencia |
|---|---|
| Instrucciones fijas | De 24.499 a 26.095 caracteres, unos 400 tokens más |
| Entrada variable por turno | Hasta 7.000 caracteres de fragmentos cuando la pregunta los necesita |
| Llamadas al modelo | A: una. B: una segunda solo si falta información |
| Consultas a la base | Una más por turno, 1,5 ms en PostgreSQL con 4.000 fragmentos |

No hay coste en dinero ni tiempo real medidos. En local, el primer avance llega entre 0,26 y 0,43 s con un modelo simulado. No es una estimación del tiempo en vivo.

## Cobertura de la adenda

| Comportamiento pedido | Estado |
|---|---|
| Institucional, eventos, plazos pasados | Implementado y probado con guion |
| Conteos y operaciones sobre lo citado | Implementado; totales del directorio, los del buscador |
| Comparación de empresas mostradas | Implementado, con los datos que faltan a la vista |
| Preguntas mixtas y conocimiento parcial | Implementado |
| Sin evidencia, fuente vencida, fallo técnico | Implementado, con mensajes distintos |
| Órdenes incrustadas en una página | Tratadas como texto y enviadas a revisión |
| Preguntas en inglés, erratas y formulaciones inéditas | En el lote reservado; pendientes del modelo real |
| Adjuntos PDF | No implementado; se listan como omitidos |

## Límites

- Quien escribió el lote reservado también escribió el candidato. Conviene que el orquestador añada casos propios.
- El modelo simulado demuestra lo que hace el flujo ante una interpretación, no con qué frecuencia el modelo real la produce.
- La capacidad con usuarios simultáneos solo se probó en local: ocho turnos a la vez, sin mezclar sesiones.
- La comprobación de respaldo es por palabras y cifras. Reduce las afirmaciones ajenas a la cita, pero no garantiza detectar toda paráfrasis incorrecta.

## Autorizaciones necesarias

| Operación | Entorno | Riesgo | Evidencia que daría | Retirada |
|---|---|---|---|---|
| Copias temporales de A, B y la referencia, y un Worker de pruebas nuevo, con documentos sintéticos | n8n y Cloudflare, sin tocar los flujos ni el Worker compartidos | Consumo del modelo y carga breve en el n8n que también atiende producción | 149 casos, lote reservado, tiempos y comparación a ciegas | Borrar las copias y el Worker |
| Migración de siete tablas y panel «Sitios web» | Staging | Tablas nuevas en la base compartida; no modifica las existentes | Uso real del panel | Migración inversa y versión anterior |
| Publicar el Worker, el flujo y la página | CIRA Test | Cambia lo que se está evaluando | Prueba del propietario | Volver a `149cf292`, a `d2a37660` y a la página anterior |
| Recorrer la web oficial y usarla en respuestas | Staging | Uso editorial del texto sin autorización expresa | Cobertura con contenido real | Revocar el permiso; efecto inmediato |

Las tres últimas no se piden todavía. Orden de publicación cuando corresponda: migración, Worker, flujo y página. Reversión en el orden inverso.
