# TASK-0048 — CIRA K2 · Comprensión de intención, evidencia por requisito y streaming

| Campo | Registro |
|---|---|
| Estado | **ASSIGNED** · 2026-12-29 · Pendiente de toma por el agente desarrollador |
| Fuente | [Issue #2, comentario 8180473485](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8180473485). Encargo de Esteban al orquestador en el chat del 29 de diciembre |
| Coordinación | El orquestador coordina desarrollo, evidencias y revisión en Issue #2. Referenciar TASK-0048 en cada hito. El propietario conserva las decisiones de autorización |
| Relación | Continúa TASK-0047 tras la evaluación del propietario en CIRA Test. Conserva los objetivos y resultados previos de K y K2 |
| Base de asignación | `fix/sec-01-r4-01-role-editor-preserve` en `a3bf7de`. Revisar el estado vigente al asumir la tarea |
| Siguiente paso | Congelar versiones, acordar reparto, reproducir 39962 y comunicar el inicio en el comentario de coordinación del Issue #2 |

## Especificación del encargo

### 1. Objetivo y alcance autorizado

Construir, probar y entregar para revisión un candidato aislado que comprenda la necesidad comercial del usuario, reconozca el vocabulario de la Cámara y responda con precisión sobre lo que acredita cada perfil. Mantener el streaming, las rutas rápidas, la memoria conversacional y las capacidades de K2 ya validadas. Resolver la familia de errores en consultas compuestas, incluyendo reformulaciones, seguimientos y requisitos que el directorio no permite verificar.

- Arrancar con `AGENTS.md` y `docs/orquestador/PROTOCOL.md`. Verificar `git status -sb`, rama y HEAD, `SESSION_RESUME.md` §1, `current_task.md`, esta tarea y sus referencias directas. Rama canónica al asignar: `fix/sec-01-r4-01-role-editor-preserve`. Comparar SHA y cambios locales antes de editar. Conservar todo trabajo concurrente. Usar worktrees aislados cuando haga falta. Si existe un cambio equivalente, verificarlo e integrarlo una sola vez. No reasignar TASK-0045/46/47.
- Autorizado para este encargo: revisión, implementación en código aislado, reproducción local, pruebas con datos sintéticos o instantáneas autorizadas y saneadas, comparación de variantes y documentación. El propietario pide expresamente que el responsable pueda distribuir esta tarea entre agentes de desarrollo. Excepción acotada a la regla general de agentes para esta ejecución coordinada. Sin bucles autónomos, sondeos ni agentes permanentes.
- Siguen vigentes los permisos del protocolo. Toda edición o publicación en n8n, despliegue, cambio compartido, operación masiva, publicación de taxonomía o integración en main/master requiere su autorización específica. **El Worker con sufijo `-t42-prueba` sirve a CIRA Test desde TASK-0047. Tratarlo como compartido.** Tampoco reutilizar sesiones, rutas, tablas, registros, cachés ni votos reales para ensayos. Construir y probar localmente hasta el límite autorizado. Identificar con precisión el permiso faltante si hace falta una prueba externa.
- Resultado de esta fase: candidato reproducible, comparación contra referencia congelada, evidencia legible, riesgos y reversión. Dejar la decisión de promoción al propietario tras la revisión.

### 2. Evidencia que debe reproducirse antes de corregir

Mensaje original del propietario, con la escritura real:

> quisiera saber que operadoras internacionales estan operando en venezuela

En la ejecución **39962** de CIRA Test, 29/12/2026 08:47:58 UTC, verificada en modo lectura, el intérprete devolvió estos campos relevantes:

```json
{
  "tipo": "busqueda",
  "cambio": "nueva",
  "actividad": "operadoras",
  "sector": "OPERADORES",
  "lugares": [["Venezuela", "sin_precisar"]],
  "otros": "internacionales que estén operando actualmente",
  "buscar": ["operador", "OPERADOR PRIVADO", "OPERADOR PÚBLICO"],
  "exacto": ["operadora internacional", "operador internacional"]
}
```

| Etapa | Hecho observado | Consecuencia |
|---|---|---|
| Intérprete | Reconoció el sector y las dos categorías. Entregó `otros` como cadena y agrupó actividad y atributo en `exacto` | La intención se reconoció parcialmente. El formato y la forma de comprobarla la hicieron frágil |
| Expansión y compilación | `lista(o.otros)` acepta arrays y convirtió la cadena en `[]`. Se omitió Venezuela como filtro general del directorio. Se envió `query=operadoras`, sector OPERADORES, `sin_ampliar=true` y las tres expresiones de búsqueda | Se perdieron el alcance internacional y la actividad vigente como requisitos independientes. La pertenencia al directorio venezolano no acredita una operación actual |
| Recuperación | 12 de 12 filas contenían el sector OPERADORES. 9 de 12 declaraban además el servicio OPERADOR PRIVADO. Las otras 3 carecían de esa etiqueta en servicios | La cifra de la cabecera debe calcularse por fuente. Atribuir la misma declaración a las 12 es incorrecto |
| Verificación | `capE=0`, `capG=12`, `generales=["OPERADOR PRIVADO"]`, `objeto="operadoras"`. La prueba exacta buscaba la frase cualificada | El verificador aplicó un único veredicto a varias condiciones |
| Presentación | «ninguna empresa declara operadoras» seguida de «12 declaran algo más general» | La cabecera negaba el concepto base y generalizaba la etiqueta más frecuente. La contradicción aparece aunque la búsqueda recuperó candidatas |

**Reproducción mínima obligatoria.** Guardar una muestra sintética, sin identidades ni datos de contacto, con 9 fichas de sector y servicio privado y 3 solo de sector. Añadir en un escenario aparte operador público, empresa de servicios para operadoras, nombre que contiene «internacional», empresa extranjera sin operación reciente y empresa con una operación fechada. Repetir con `otros` como cadena, array, ausente, nulo y valor mal formado. Congelar el JSON anterior y pasarlo directamente por el compilador, además de probar la interpretación en vivo cuando esté autorizada.

Se reprodujo con dos fichas sintéticas en los cambios locales en curso: con cadena se perdió `otros` y quedaron 0 exactas y 2 generales. Con lista se conservaron los requisitos y quedaron 2 exactas para el concepto base. Esta comprobación aislada guía la regresión. Repetirla contra el artefacto ensamblado. Los conteos de diciembre son de esa instantánea, nunca constantes de negocio.

### 3. Línea base y trabajo concurrente

Corte local `a3bf7debb3556df65434ed2a5695823848ee9e37`. En la lectura del 29/12 se observaron **dos contratos de entrada diferentes**.

- CIRA Test de staging, versión `12d0223d`, webhook con `responseNode` y registro de búsquedas antes de la respuesta. Los indicadores internos de streaming están habilitados. Eso por sí solo no demuestra transmisión visible en el navegador.
- Copia K2, versión `4143d933`, entrada JSON y `Webhook vivo` con `responseMode=streaming`. Se observó normalización adicional de calificativos. Confirmar versiones al arrancar, identificar cambios posteriores y conservar una referencia por recorrido.
- Hay cambios locales en `docs/cira/task0045/build_t45.mjs`, `k/compilar_extra.js`, `k/compilar_normaliza.js`, `k/conocimiento.txt`, `k/verificar_exacto.js` y `docs/cira/task0047/build_promo.mjs`. Revisar también `docs/cira/task0047/interprete_directo.mjs` si está disponible. Este último prototipo elimina `Webhook vivo`, sustituye el agente por HTTP y vacía las opciones de `Respond`. La variante local de promoción mueve parte del registro detrás de la respuesta. Comparar contra el commit antes de aceptar cualquier optimización. Las modificaciones locales pueden haber evolucionado o no existir en otro checkout.
- Revisar [resultados y límites de K2](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/a3bf7debb3556df65434ed2a5695823848ee9e37/docs/cira/task0046/RESULTADOS.md), especialmente TASK-0047 y «K2 en CIRA Test». Referencia histórica de regresión: 147/149, fallos N-08 e I-G7-04. Congelar también el comportamiento actual del cliente y del Worker. Registrar versión, configuración, catálogo, perfil, fecha del conjunto de datos y huellas de los artefactos saneados. Separar lo medido aquí de las hipótesis pendientes.

### 4. Organización de la ejecución

El desarrollador principal es responsable de la integración y de la única respuesta consolidada al orquestador. Ajustar el número de agentes al trabajo realmente independiente. Asignar a cada uno un alcance escrito, archivos propios, entradas, salida verificable y criterios de cierre. No anidar delegaciones. Si el entorno carece de delegación, ejecutar los mismos bloques en orden.

| Responsable | Propiedad y entrega | Dependencias |
|---|---|---|
| Integrador | Congelar referencia, contrato versionado y ejemplos, ensambladores `build_t45.mjs` y `build_promo.mjs`, compatibilidad, decisiones, commits e informe | Acordar contrato antes de repartir archivos. Integrar tras las pruebas por bloque |
| Intención y sesión | Prompt, expansión, normalización, estado y combinación de turnos. Pruebas de cadena/lista y cambios de criterio | Recibe contrato y casos congelados |
| Dominio y evidencia | Inventario de fuentes, equivalencias dirigidas, recuperación, prueba por requisito y agregación. Pruebas con positivos y negativos | Trabajar con adaptador simulado mientras se completa intención |
| Conversación y transporte | Cabeceras, tarjetas, aclaraciones, streaming, cliente, recuperación ante corte, trazabilidad de votos | Usar evidencias simuladas con el contrato acordado |
| Evaluación independiente | Congelar conjunto reservado antes de ajustar. Medir referencia y candidata, reproducir fallos y revisar los cambios del integrador | Acceso separado a respuestas esperadas. No modificar código de producto |

Hitos en Issue #2: inicio `IN_PROGRESS` con base y reparto, resultado de reproducción y contrato, comparación de candidatos y entrega. Agrupar hallazgos por hito. Publicar bloqueos que requieran una decisión real con alternativas, coste y recomendación. Mantener los resultados intermedios extensos en archivos versionados y enlazar los relevantes.

### 5. Diseño técnico que se debe implementar y validar

#### 5.1. Contrato de intención y compatibilidad

Partir de `docs/cira/task0043/o/expandir.js`, `docs/cira/task0042/c/{compilar.js,matriz_capacidades.json,verificar.js,final.js}` y las transformaciones de K2 en `docs/cira/task0045/build_t45.mjs`. Localizar la versión efectiva en el flujo construido. Preservar la reproducibilidad de T42/T43. Versionar la adaptación en el candidato. Los ejemplos de este encargo definen semántica y comportamiento, no obligan a duplicar estructuras existentes.

```json
{
  "version": "cira-intencion-2",
  "tipo": "busqueda",
  "cambio": "nueva",
  "objeto": {"texto": "operadoras", "concepto": "operador_petrolero"},
  "requisitos": [
    {"id": "r1", "campo": "actividad", "valor": "operador_petrolero", "origen": "explicito", "modo": "obligatorio"},
    {"id": "r2", "campo": "alcance_internacional", "valor": "sin_precisar", "origen": "explicito", "modo": "aclarable"},
    {"id": "r3", "campo": "operacion_actual", "pais": "VE", "origen": "explicito", "modo": "obligatorio"}
  ],
  "preferencias": [],
  "exclusiones": []
}
```

- Exigir salida estructurada en el grado que soporte la integración probada. Validar siempre del lado del compilador con esquema versionado, tipos, enumeraciones, longitudes y límites. Mapear variantes anteriores. Para campos de texto repetibles aceptar una cadena válida como lista de un elemento, recortar, deduplicar y preservar negaciones. Validar tuplas de lugares y exclusiones por su propio esquema. Una forma inválida, un requisito omitido o un límite excedido debe quedar registrado y dar lugar a recuperación segura o aclaración. Evitar que el descarte amplíe la búsqueda silenciosamente.
- Conservar qué dijo el usuario y qué infirió el modelo. El rol orienta la conversación. La intención explícita gobierna la acción. Distinguir actividad, relación comercial, subtipo, material, norma, tiempo, sede, proyecto ejecutado, zona atendida, origen de capital, presencia exterior y operación vigente. Representar «ambas» y «cualquiera» en búsquedas múltiples. Separar obligación, preferencia, exclusión y condición pendiente.
- En `k/estado_extra.js`, `k/compilar_normaliza.js`, `k/compilar_extra.js` y los pasos de Estado/Compilar, conservar esos campos al añadir, corregir, quitar, paginar, reintentar o volver de una consulta institucional. Un turno que aclara «me refiero a capital extranjero» completa r2 y conserva r1 y r3. Al pedir «solo las privadas», añadir el subtipo y conservar los demás requisitos salvo retirada expresa. No confundir la nacionalidad de quien pregunta con la de las empresas buscadas.

#### 5.2. Vocabulario y conocimiento de los perfiles

- Revisar `k/conocimiento.txt`, `k/catalogo_perfil.json` y el configurador vigente. Inventariar sectores, servicios, ramas CPV, alias y equivalencias aprobadas, fechas, experiencias y datos de presencia internacional efectivamente expuestos al Worker. Identificar dónde se registra cada dato, qué lee el índice y qué recibe K2. Reutilizar configurador, diccionario y relaciones publicadas. Evitar nuevas tablas o un agente de relectura completa sin medir una carencia concreta.
- Distinguir equivalencia, subtipo, atributo y relación comercial. «Operadora» se corresponde con el concepto sectorial. «Operador privado» y «operador público» son subtipos válidos para la petición general. La implicación inversa exige prueba del subtipo. Una contratista de operadoras no se convierte en operadora. Una representación o sede exterior tampoco acredita automáticamente capital extranjero, un contrato actual o calidad de operadora. Reconocer singular, plural, género, siglas, lenguaje técnico, inglés y variantes regionales usando el contexto.
- La política debe funcionar también con «válvulas» y sus tipos, fabricantes frente a distribuidores, alquiler frente a inventario, reparación frente a venta, y términos polisémicos como «cabria». Conservar atributos como PVC, acero inoxidable, API 6A o «solo privadas». Evitar eliminar palabras por prefijos compartidos sin considerar su tipo. Probar colisiones y falsos positivos en el sentido inverso.
- Preparar candidatos con frase original, términos canónicos y variantes acotadas. Mantener `ramas`, `resolvedPhrases`, filtros estructurados y exclusiones de ciudad. Fusionar y deduplicar por ID. Aplicar los requisitos comprobables antes del corte. Registrar internamente por qué entra o sale cada coincidencia. Si un dato no está disponible para el candidato, explicitar qué queda por confirmar. Evitar el salto de «afiliada en Venezuela» a «opera ahora en Venezuela».

#### 5.3. Verificación y respuesta

En `k/verificar_extra.js`, `k/verificar_exacto.js` y `k/verificar_orientacion.js`, construir una matriz por empresa y requisito. Hacer que `k/tarjetas_matiz.js`, `k/final_extra.js`, Format Cards, Sin resultados y Final consuman la misma decisión. Ejemplo interno para una ficha sintética:

```json
{
  "empresa_id": "ejemplo-A",
  "evidencias": [
    {"requisito": "r1", "estado": "confirmado", "fuente": "sector", "valor": "OPERADORES"},
    {"requisito": "r1", "estado": "confirmado", "fuente": "servicio", "valor": "OPERADOR PRIVADO"},
    {"requisito": "r2", "estado": "pendiente_aclaracion"},
    {"requisito": "r3", "estado": "sin_dato"}
  ],
  "coincidencia": "parcial"
}
```

1. Unir las evidencias del mismo requisito, contando cada empresa una vez. Conservar su procedencia, referencia estable y fecha cuando corresponda. Estados separados para confirmado, contradicho, sin dato, pendiente de aclaración y fallo técnico. Un error de red, la falta de información y una contradicción requieren mensajes diferentes.
2. Una coincidencia completa exige prueba de todas las condiciones obligatorias y cumplimiento de las exclusiones. Una condición contradicha excluye del grupo válido. Ofrecer alternativas parciales rotuladas únicamente si el usuario las admite. Ante «solo», «exclusivamente» o negación explícita, respetar la restricción y pedir permiso para ampliarla. Si se piden trabajos por tema, lugar y periodo, las tres condiciones deben cumplirse en el mismo proyecto. Vincular una operación actual a una fuente pertinente con vigencia comprobable.
3. Contar por ID distinto y por propiedad realmente respaldada. Distinguir conjunto recuperado, total verificado y página mostrada. La frecuencia de la primera etiqueta nunca sustituye su conteo. Prohibir una negación general del objeto cuando hay evidencia positiva del concepto base. Si el directorio es parcial, acotar la respuesta a los perfiles consultados. Mostrar el motivo junto a cada empresa y preservar la distinción oferta/experiencia.
4. Si el usuario pregunta por el mercado nacional, indicar el alcance del directorio. Aclarar con una sola pregunta el atributo que cambia la selección. Conservar la pregunta pendiente en sesión. El texto y las sugerencias deben corresponder al mismo resultado, sin prometer datos que el directorio no aporta.

**Respuesta objetivo para la instantánea del caso**, adaptable al tono del chat:

> Encontré 12 afiliadas registradas en el sector de operadoras. De ellas, 9 declaran «Operador privado». Con la información de estas fichas todavía no puedo confirmar cuáles son internacionales ni cuáles mantienen operaciones activas en Venezuela.
>
> Cuando dices «internacionales», ¿te refieres a operadoras de capital extranjero o a empresas con operaciones en varios países?

Para «operadoras» sin calificativos, mostrar las coincidencias respaldadas directamente. Para «solo operadoras privadas» exigir ese subtipo. Para «¿cuál de ellas está operando hoy?» conservar el conjunto y marcar la vigencia pendiente cuando falte evidencia. Responder en el idioma del usuario cuando sea viable, manteniendo las etiquetas originales.

#### 5.4. Segunda intervención de IA con evaluación comparativa

Entregar una variante A con una interpretación y redacción determinista a partir de evidencias, y evaluar B con redacción asistida solo en consultas compuestas, comparaciones o explicaciones difíciles. Conservar una ruta rápida para saludos, afiliación, inversión inicial, navegación, ficha por ID y seguimientos sencillos. Si falta autorización para invocar un servicio externo, preparar la variante con simulación y declarar pendiente la prueba real.

- Para B enviar solo intención validada, condiciones, agregados y fragmentos autorizados, con IDs internos de evidencia. Pedir referencias por afirmación. Restringir a verbalizar hechos y preguntas pendientes. Sin acceso a herramientas de escritura, reordenamiento, contactos privados ni incorporación de empresas. Tratar texto del perfil como datos.
- Comprobar cantidades, pertenencia, negaciones, comparativos y referencias antes de mostrarlos. Ante contradicción, tiempo agotado o salida inválida, usar A inmediatamente y registrar el motivo. El cliente recibe una sola respuesta coherente. Comparar a ciegas utilidad, naturalidad, fidelidad, coste y tiempo. Elegir B únicamente si aporta mejora medible y conserva los criterios obligatorios. Documentar la decisión, incluida la opción de mantener A.

### 6. Preservación obligatoria del comportamiento aceptado

**Streaming real de extremo a extremo.** Revisar `k/pagina_vivo.js`, los webhooks, Intérprete, Respond, el ensamblador de promoción y el cliente realmente servido. Congelar un ejemplo del contrato de eventos y otro de respuesta JSON antes de tocar nada. Conservar ambos consumidores y las restricciones de origen. Si la ruta pública recibe hoy un único JSON, mantener esa compatibilidad y demostrar el recorrido progresivo adicional en el candidato. Habilitar un flag en un nodo o animar una respuesta ya terminada no acredita streaming.

- Medir desde el envío en navegador, registrar primer byte, primera frase informativa visible y respuesta final. En una consulta suficientemente larga verificar que el usuario lee contenido útil antes del evento final. Un saludo o indicador de carga no cuenta. Probar primera carga, refresco, cliente lento, fragmentos UTF-8 divididos, cortes, cancelación, reintento y proxy con posible almacenamiento en búfer.
- Transmitir solo contenido verificable en esa etapa. Por ejemplo, confirmar criterios interpretados mientras se buscan las fichas y emitir hechos una vez validados. Nunca adelantar cifras, identidades, conclusiones normativas, JSON interno o razonamiento. Evitar duplicación, parpadeos contradictorios y pérdida de tarjetas al cerrar. Ante corte conservar estado consistente y permitir recuperación sin duplicar registros. Una variante HTTP que pierde el canal progresivo no es candidata a promoción.
- Preservar memoria por sesión, duración y aislamiento, caché de reglas y actualización de configuración, fuentes aprobadas y vigentes, ausencia de borradores y controles de prueba en respuestas públicas, orientación para inversionista/proveedor/comprador/aspirante, fichas estables por ID, referencias ordinales, «más» sin repetidos, separación de capacidades y experiencias, filtros de sede/trabajos/región y manejo honesto de errores. Mantener el tono y la utilidad del ejemplo de inversión validado en TASK-0046.
- **Votos, evaluación y registros.** Preservar `Build Search Log`, `Log Search`, `Attach Log Id` o su equivalente funcional, `CIRA_log`, métricas y el vínculo correcto entre sesión, turno, consulta, tarjetas y evaluación. Si se mueve el registro después de Respond, demostrar cómo se obtiene un ID utilizable al votar inmediatamente. Comprobar idempotencia, fallo parcial y orden de dos turnos solapados. Si esa garantía falla, conservar la secuencia comprobada. Usar dobles locales o un entorno desechable autorizado.
- **Rendimiento.** Verificar el esfuerzo de razonamiento efectivo y los tokens observados en la respuesta del proveedor. No deducirlo de la configuración declarada. Comparar por separado transporte, modelo, estado, reglas, Worker, registro y redacción. Aislar el efecto de cambios concurrentes y documentar el coste por diálogo útil.

### 7. Validación y criterios de decisión

Preparar pruebas automatizadas de las regresiones concretas y un recorrido real de interfaz en entorno permitido. Congelar un lote reservado antes del ajuste, con juicios por requisito, fuente, empresas que deben aparecer, empresas incorrectas y casos dudosos. Mantener fuera del repositorio cualquier dato privado o identificador de sesión. Casos mínimos adicionales:

| Familia | Comprobación |
|---|---|
| Operadoras | Caso 39962 con cadena y lista, «operadoras», «operadores privados», «operadoras públicas», «oil operators», «contratistas que trabajan para operadoras», «no estatales», «solo extranjeras», «¿y cuáles siguen activas?» |
| Corrección en varios turnos | «Internacionales» → «capital extranjero» → «solo privadas» → «ahora también públicas» → «la segunda» → «muéstrame más». Comprobar el estado tras cada cambio y la correspondencia con tarjetas visibles |
| Dominio | Válvulas de macho y bola, PVC frente a tubería genérica, reparar/vender/alquilar, poseer equipos frente a ofrecerlos, «cabria», «caballito», «venta de zapatos» y nombres de campos petroleros |
| Geografía y tiempo | Valencia N-01, Lechería, costa afuera, región de sede frente a lugar del proyecto, ciudades excluidas, Monagas con cambio de sede R-D3, R-15, R-16 y gasoductos N-08 con dos proyectos que por separado simulan una coincidencia |
| Orientación | Inversionista sin detalle, proveedor que busca clientes, comprador concreto, afiliación, fuente vencida, pregunta de normativa sin fuente y vuelta al directorio |
| Robustez | I-G7-04, ambigüedad real, cero legítimo, formato parcial, restricción inválida, timeout, fallo de un grupo, corte de streaming, doble envío, voto inmediato, reintento, seis sesiones simultáneas y dos mensajes en una sesión |

**Condiciones de aceptación obligatorias**

- En el conjunto sintético del caso, 12 empresas distintas del sector, 9 con servicio privado, 0 acreditadas como internacionales activas sin evidencia adicional. La aclaración conserva las dos condiciones. Misma semántica con cadena y lista. Cero atribuciones erróneas, negaciones contradictorias, requisitos obligatorios descartados, errores presentados como vacíos o cruces de sesión. Cada voto queda asociado a la búsqueda correcta.
- Ejecutar, en la medida que permitan los accesos, los 149 casos de regresión y los lotes de calidad contra las mismas versiones, entradas y datos. Comparar caso por caso. Ninguna regresión nueva en comportamientos preservados. Desglosar los fallos heredados y revisar todo empeoramiento aunque mejore el porcentaje global. No compensar una pérdida de requisito con una ganancia de cobertura.
- Medir exactitud por atributo, cobertura a 10, precisión a 5 y fracción juzgada, prohibidas entre las primeras cinco, falsos vacíos, aclaraciones útiles e innecesarias, contradicciones, fidelidad de las tarjetas visibles y resolución del diálogo. Una empresa explícitamente prohibida en las primeras cinco debe fallar el caso. Registrar el motivo de cada descarte y la diferencia entre IDs recuperados y mostrados. Etiquetas incompletas se informan como pendientes de juicio.
- Comparar referencia, A y B con entradas emparejadas, orden intercalado y sesiones nuevas por diálogo. Repetir al menos tres veces los casos críticos y las pruebas concurrentes. Informar número de muestras, p50, p95, máximos, errores, reintentos y coste, separando frío/caliente y carga. Con muestras pequeñas declarar insuficiente el p95. Objetivos experimentales de mediana: primer contenido útil en 0,3–0,9 s, orientación simple en 1–3 s y búsqueda completa en 2–5 s. Reportar brechas frente al objetivo y la línea base. El streaming, la corrección y las rutas rápidas son requisitos de aceptación aunque mejore el total.
- Prueba ciega con el propietario y evaluadores disponibles, ejemplos reservados en orden aleatorio y clave aparte. Puntuar comprensión, utilidad de la primera pantalla, calidad de la explicación, continuidad y rapidez percibida. Mantener la revisión humana pendiente hasta contar con valoraciones.

### 8. Entrega al orquestador en este Issue #2

1. Crear la evidencia técnica en `docs/cira/task0048/` con índice, diagrama del recorrido real, contrato, casos saneados, instrucciones reproducibles, comparación por variante, fallos y reversión. Adjuntar cambios de código y pruebas en sus ubicaciones correspondientes. Preservar los archivos de tareas y resultados históricos.
2. Actualizar la tarea, el puntero de estado y el handoff conforme a `PROTOCOL.md` al alcanzar cada estado que corresponda. Identificar por separado base de revisión, HEAD del trabajo y commit de handoff. Registrar cambios de datos, si estuvieran autorizados, con conteos y reversión. Verificar los commits remotos y revisar el diff por secretos y datos reales.
3. Publicar aquí un informe consolidado **TASK-0048** con enlaces permanentes, versiones, resultado antes/después del caso 39962, tabla PASS/FAIL/BLOQUEADO por criterio, pruebas efectivamente ejecutadas, coste y tiempos, comportamiento de streaming y JSON, efecto en evaluación/votos, pendientes de UAT, decisión A/B y recomendación. Para cualquier autorización necesaria, indicar operación, entorno, riesgo, evidencia y retirada.
4. Si el canal de escritura del desarrollador falla, conservar el informe versionado y comunicar el bloqueo al orquestador. No simular una publicación. Al llegar a `READY_FOR_REVIEW` detenerse y esperar veredicto en Issue #2. La aprobación técnica y la autorización de despliegue son decisiones separadas.
