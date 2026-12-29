# TASK-0048 · Resultados al 29/12/2026

Todo se ejecutó con empresas y documentos inventados. Hay dos grupos de pruebas: con el **modelo real**, en copias temporales de n8n y un Worker
nuevo que el propietario autorizó, y con **modelo simulado** o interpretaciones grabadas, en local.

## Con el modelo real

Mismo modelo y esfuerzo que CIRA Test. «Referencia» es una copia de CIRA Test `149cf292`.

| Prueba | Referencia | A | B |
|---|---|---|---|
| **Lote reservado, primera corrida, sin ningún ajuste (72 turnos)** | 25 (35 %) | **57 (79 %)** | 56 (78 %) |
| Lote reservado, versión final | | 68 (94 %) | 68 (94 %) |
| Segundo lote, primera corrida (29 turnos) | 9 | 26 | 27 |
| Segundo lote, versión final | | 27 | 29 |
| Casos críticos × 3, seis chats a la vez, versión final (27 turnos) | | 27 | 27 |
| 149 casos de control: interpretación correcta (179 turnos comprobables), antes de los tres últimos arreglos | 175 | 176 | |

**Cómo leerlo**

- La cifra que mejor anticipa el comportamiento con preguntas nuevas es la primera corrida: 57 de 72. Las siguientes ya incluyen correcciones hechas a la vista de los fallos. Parte de esa mejora se debe a que el Worker de pruebas pasó a interpretar las consultas con el código del Worker real.
- La referencia no tiene acceso a documentos. Por eso pierde casi todas las preguntas institucionales; no es una comparación entre iguales en esa parte.
- Los lotes, el evaluador automático y el candidato los escribió el mismo desarrollador. Conviene que el orquestador añada casos propios.
- Turnos que A no resuelve en el lote reservado: G-12 (no recupera los capítulos si se pregunta por «representación»), G-31 (cita solo la noticia más reciente), G-32 (no contesta si una cuota sigue vigente) y G-24 (la respuesta es correcta, pero no dice «no» de forma expresa).
- El modelo varía entre corridas: la versión final pierde dos turnos del segundo lote que otra corrida resolvió (S-03 y S-13), y en cinco repeticiones de «contratistas que les trabajan a las operadoras» una mostró una empresa de más y otra pidió aclaración.
- En los 149, A falla en I-G7-04 (busca «xyzqw» en vez de preguntar), N-08 (no aplica el tema como texto de la obra) y N-D1, cuarto turno, que depende de una empresa que no existe en el directorio inventado. Los tres fallan también en la referencia.

**Qué encontró la prueba real que la simulada no veía**

- El diálogo de operadoras del caso 39962 fallaba al pedir «solo las privadas»: el modelo repite las condiciones anteriores y el flujo las volvía excluyentes, o convertía «privadas» en una exclusión no admitida. Con la primera versión acertó 17 de 30 turnos; con la final, 30 de 30. Las salidas reales del modelo quedaron como pruebas fijas.
- El modelo a veces exigía «trabajos documentados» sin que nadie lo pidiera, y la búsqueda salía vacía. Ahora solo se aplica si el mensaje habla de obras hechas.
- «¿Y cuál está activa hoy?» abría una ficha en vez de contestar si consta la actividad. Corregido.
- El modelo añadía frases de contexto de su memoria («los gasoductos transportan gas…»). No tienen fuente, así que ya no se publican. Es un cambio visible respecto a CIRA Test.
- Lo que queda fuera de las fuentes recibe siempre un texto fijo, no la opinión del modelo.
- Un proyecto cuenta solo si el tema, el lugar y la fecha están en la misma obra.

### Tiempos

Mediana y percentil 90, en segundos. Con dos chats a la vez, salvo la última pareja, con seis.

| Corrida | Versión | Primer contenido | Final |
|---|---|---|---|
| Lote reservado, primera | Referencia | 3,8 | 3,8 / 6,5 |
| Lote reservado, primera | A | 4,3 | 5,3 / 8,5 |
| Lote reservado, primera | B | 4,9 | 5,5 / 8,8 |
| 149 de control (185 turnos) | Referencia | 5,4 | 5,4 / 8,7 |
| 149 de control (185 turnos) | A | 4,9 | 6,5 / 9,7 |
| Lote reservado, versión final | A | 4,7 | 5,6 / 8,5 |
| Lote reservado, versión final | B | 5,2 | 6,2 / 9,3 |

- **No se cumple el objetivo** de 0,3–0,9 s para el primer contenido ni el de 2–5 s para la búsqueda completa.
- La lectura del modelo ocupa unos 3 s de cada turno y nada útil puede mostrarse antes, porque los criterios salen de ella.
- A termina alrededor de 1 s después que la referencia: consulta de fuentes, instrucciones más largas y estado guardado antes de cerrar. En los 149 de control, casi todos búsquedas, A muestra los criterios 0,5 s antes de lo que la referencia muestra su respuesta. En el lote reservado no hay esa ventaja: la referencia contesta pronto que no puede ayudar.
- Los tiempos del buscador están simulados con la mediana real de CIRA Test (1,1 s). En una corrida intermedia hubo dos respuestas de unos 30 s entre 144; en la final, el máximo fue de 11,7 s.
- Las muestras son pequeñas para un percentil 95 fiable. El n8n de las copias es el mismo que atiende producción: no se probó más carga.

### Consumo

| Versión | Entrada por turno | Salida por turno | Segundas llamadas |
|---|---|---|---|
| Referencia | 6.632 tokens | 237 | 0 |
| A | 7.485 | 248 | 0 |
| B | 7.613 | 268 | 15 de 72 turnos |

A consume un 13 % más de entrada y un 5 % más de salida. El proveedor informa casi toda la entrada como contenido repetido, que se cobra más barato. No se calculó el importe en dinero.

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
| Worker sobre PostgreSQL desechable, `05d299a` | 66/66 |
| Candidato ensamblado | 101/101 |
| Cliente del chat | 17/17 |
| n8n 2.30.4 local y navegador | A 14/14, B 14/14 |
| Cadena conector → base → consulta → flujo, antes de las correcciones finales | 7/7 |
| 149 casos con grabaciones | Referencia 147, candidato 147, ninguna regresión |

Tras el último cambio del conector (`a5bcc47`) se repitieron las pruebas relacionadas, no las 925. La cadena completa no se repitió con la versión
final del flujo; el conector y la consulta de fuentes no cambiaron desde entonces.

### Los 149 casos

- N-08 y N-14 fallan igual en los dos flujos. Son límites heredados del evaluador o de los datos grabados.
- Cuatro turnos no tienen grabación. En ninguno de los demás cambió lo que se pide al buscador.
- El texto cambia en seis turnos. El más visible es R-21, «¿qué hace la Cámara Petrolera?»: la referencia contesta con un resumen sin cita; el candidato dice que no tiene una fuente autorizada, porque la grabación no incluye documentos. **Consecuencia práctica:** antes de publicar conviene aprobar una fuente institucional básica.
- Esta prueba no evalúa si las instrucciones nuevas cambian la interpretación del modelo. Eso se midió aparte, arriba.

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

El consumo real está arriba, en «Con el modelo real».

## Cobertura de la adenda

| Comportamiento pedido | Estado |
|---|---|
| Institucional, eventos, plazos pasados | Implementado y probado con guion |
| Conteos y operaciones sobre lo citado | Implementado; totales del directorio, los del buscador |
| Comparación de empresas mostradas | Implementado, con los datos que faltan a la vista |
| Preguntas mixtas y conocimiento parcial | Implementado |
| Sin evidencia, fuente vencida, fallo técnico | Implementado, con mensajes distintos |
| Órdenes incrustadas en una página | Tratadas como texto y enviadas a revisión |
| Preguntas en inglés, erratas y formulaciones inéditas | Medidas con el modelo real en los dos lotes |
| Adjuntos PDF | No implementado; se listan como omitidos |

## Límites

- Nada de esto se ha medido con el directorio real. Los 149 casos comprueban la interpretación, no si las empresas mostradas son las correctas.
- Los lotes ya se usaron para corregir. Para otra medición imparcial hacen falta preguntas nuevas, escritas por otra persona.
- Después de fijar el lote, `banco/directorio.mjs` cambió para comprobar que los datos de una obra coinciden. Las empresas inventadas son las mismas, pero su huella ya no es la de `reservado.sha256`.
- «Repara, no vende»: el directorio no permite descartar a quien además vende. CIRA lo avisa y ordena primero a quienes reparan.
- La comprobación de respaldo es por palabras y cifras. Reduce las afirmaciones ajenas a la cita, pero no garantiza detectar toda paráfrasis incorrecta.

## Autorizaciones necesarias

| Operación | Entorno | Riesgo | Evidencia que daría | Retirada |
|---|---|---|---|---|
| Migración de siete tablas y panel «Sitios web» | Staging | Tablas nuevas en la base compartida; no modifica las existentes | Uso real del panel | Migración inversa y versión anterior |
| Regresión con el directorio real | Copias aisladas, con lectura del directorio | Consulta de datos de afiliados en modo lectura | Si las empresas mostradas son las correctas en los 149 casos | Borrar las copias |
| Publicar el Worker, el flujo y la página | CIRA Test | Cambia lo que se está evaluando | Prueba del propietario | Volver a `149cf292`, a `d2a37660` y a la página anterior |
| Recorrer la web oficial y usarla en respuestas | Staging | Uso editorial del texto sin autorización expresa | Cobertura con contenido real | Revocar el permiso; efecto inmediato |

Ninguna se da por concedida. Orden de publicación cuando corresponda: migración, Worker, flujo y página. Reversión en el orden inverso.
