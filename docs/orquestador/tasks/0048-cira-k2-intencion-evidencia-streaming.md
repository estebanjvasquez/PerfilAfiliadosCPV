# TASK-0048 — CIRA K2 · Comprensión de intención, evidencia por requisito y streaming

| Campo | Registro |
|---|---|
| Estado | **READY_FOR_REVIEW** · 2026-12-30 · R1 y K–N · SIN DESPLIEGUE. Variante **H** en `07e8721`, Worker `feat/t48-conocimiento` `813cb21`, Laravel `feat/t48-conector-web` `a5bcc47`. Frente a K2 con el modelo real: 322 de 330 aciertos contra 105, sin pérdidas, y −0,96 s; en preguntas que K2 también puede contestar, 81 ganados y ninguno perdido. Tiempo inconcluso en orientación y en la primera consulta en frío. Decisiones del propietario del 30/12, incorporadas en `457b069`: sin fuente no hay explicación técnica, se explica el Perfil de Afiliados; sobre la Cámara, su web oficial con cita e invitación a contactarla (fuente cargada en staging como borrador, sin aprobar; probada con el modelo real en una copia temporal ya borrada, versión `919b17d`). Pendiente: evaluación a ciegas con personas. No se pide despliegue. [Resultados](../../cira/task0048/RESULTADOS.md). Informe en [Issue #2 · comentario 8218457036](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8218457036). |
| Primera entrega, con correcciones pedidas en R1 | **CORRECTIONS_REQUIRED** · 2026-12-29 · SIN DESPLIEGUE. Candidato y conector probados en aislamiento, también con el modelo real en copias temporales autorizadas por el propietario y ya borradas. Quedan la comparación a ciegas, la regresión con el directorio real y el objetivo de tiempo, que no se cumple. Entrega en [`docs/cira/task0048/`](../../cira/task0048/README.md) |
| Fuente | [Issue #2, comentario 8180473485](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8180473485). Encargo de Esteban al orquestador en el chat del 29 de diciembre |
| Ampliación obligatoria | [Adenda de Esteban del 29/12/2026 · Issue #2, comentario 8180657242](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8180657242). Leer también los apartados A–E al final de este archivo. Aplican a toda consulta y a la incorporación automática de la web oficial |
| Coordinación | El orquestador coordina desarrollo, evidencias y revisión en Issue #2. Referenciar TASK-0048 en cada hito. El propietario conserva las decisiones de autorización |
| Relación | Continúa TASK-0047 tras la evaluación del propietario en CIRA Test. Conserva los objetivos y resultados previos de K y K2 |
| Base de asignación | `fix/sec-01-r4-01-role-editor-preserve` en `a3bf7de`. Revisar el estado vigente al asumir la tarea |
| Corrección obligatoria tras TASK-0047 | [Issue #2 · comentario 8181429392](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8181429392). Leer F–J antes de ejecutar. Sustituyen las referencias históricas de §2–3 y precisan los controles de integración y regresión |
| Revisión del 29/12/2026 | [Informe de desarrollo](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8187656238) y [veredicto R1 en Issue #2](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8189108573). Correcciones obligatorias de respaldo documental, latencia y evaluación |
| Directriz vigente del propietario · 29/12/2026 | [Issue #2 · comentario 8189329432](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8189329432). Aplicar K–N junto con R1. Cada variante debe igualar o superar por separado la calidad y los tiempos de K2 publicado en staging. Sin preferencia por A o B. Se admiten más conexiones de IA. El coste solo desempata |
| Siguiente paso | Revisión del orquestador y evaluación a ciegas con personas. Página preparada fuera del repositorio. Sin despliegue |

### Revisión R1 del 29/12/2026

Se revisó `f925315` con handoff `5e034db`, Laravel `a5bcc47` y Worker `05d299a`. Sigue vigente el alcance de los apartados 1–8 y A–J. La preferencia provisional por A quedó superada por K–N. Aplicar las pruebas y condiciones completas del [veredicto R1](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8189108573).

- **R1.1 bloqueante.** Las 101 pruebas del candidato y las 17 del cliente pasaron en la revisión. Cuatro nuevos casos sintéticos reprodujeron en ambas variantes y en JSON, avance y final una negación invertida, un importe atribuido a otro curso, una afirmación en inglés sin respaldo y la sustitución de un identificador de versión inexistente. Validar hechos e identificadores exactos antes del primer evento. Mantener controles positivos.
- **R1.2.** En el lote final de A, la mediana de los 27 turnos de búsqueda fue de 4,90 s al avance o final y de 6,38 s al final. Medir por recorrido y distinguir el evento recibido del contenido útil visible. Conservar streaming y consistencia de estado y votos.
- **R1.3.** Corregir los casos pendientes y el evaluador. Repetir la cadena completa de ingesta y las regresiones sobre la versión final. Mantener aparte lo pendiente de permisos, la evaluación humana ciega y la verificación con el directorio real.

## Especificación del encargo

### 1. Objetivo y alcance autorizado

Construir, probar y entregar para revisión un candidato aislado que comprenda la necesidad comercial del usuario, reconozca el vocabulario de la Cámara y responda con precisión sobre lo que acredita cada perfil. Mantener el streaming, las rutas rápidas, la memoria conversacional y las capacidades de K2 ya validadas. Resolver la familia de errores en consultas compuestas, incluyendo reformulaciones, seguimientos y requisitos que el directorio no permite verificar.

- Arrancar con `AGENTS.md` y `docs/orquestador/PROTOCOL.md`. Verificar `git status -sb`, rama y HEAD, `SESSION_RESUME.md` §1, `current_task.md`, esta tarea y sus referencias directas. Rama canónica al asignar: `fix/sec-01-r4-01-role-editor-preserve`. Comparar SHA y cambios locales antes de editar. Conservar todo trabajo concurrente. Usar worktrees aislados cuando haga falta. Si existe un cambio equivalente, verificarlo e integrarlo una sola vez. No reasignar TASK-0045/46/47.
- Autorizado para este encargo: revisión, implementación en código aislado, reproducción local, pruebas con datos sintéticos o instantáneas autorizadas y saneadas, comparación de variantes y documentación. El propietario pide expresamente que el responsable pueda distribuir esta tarea entre agentes de desarrollo. Excepción acotada a la regla general de agentes para esta ejecución coordinada. Sin bucles autónomos, sondeos ni agentes permanentes.
- Siguen vigentes los permisos del protocolo. Toda edición o publicación en n8n, despliegue, cambio compartido, operación masiva, publicación de taxonomía o integración en main/master requiere su autorización específica. **El Worker con sufijo `-t42-prueba` sirve a CIRA Test desde TASK-0047. Tratarlo como compartido.** Tampoco reutilizar sesiones, rutas, tablas, registros, cachés ni votos reales para ensayos. Construir y probar localmente hasta el límite autorizado. Identificar con precisión el permiso faltante si hace falta una prueba externa.
- Resultado de esta fase: candidato reproducible, comparación contra referencia congelada, evidencia legible, riesgos y reversión. Dejar la decisión de promoción al propietario tras la revisión.

### 2. Evidencia histórica y caso de regresión

> Actualización del 29/12/2026. La pérdida de la cadena se observó antes de la segunda entrega. Ver G para la comprobación posterior y los casos aún pendientes.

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

### 3. Línea base y trabajo concurrente al asignar la tarea

> Corte histórico. Aplicar la tabla vigente de F y las instrucciones de H para construir el candidato.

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

## TASK-0048 · Adenda de alcance del propietario · 2026-12-29 · Aplicación obligatoria

**Agente responsable, leer esta adenda junto con el [encargo original](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8180473485) y el [archivo de TASK-0048](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/fix/sec-01-r4-01-role-editor-preserve/docs/orquestador/tasks/0048-cira-k2-intencion-evidencia-streaming.md).** Amplía los apartados 1, 4, 5, 6 y 7. El cierre requiere ambos alcances. Conservar el trabajo ya realizado, el streaming, las rutas rápidas, la compatibilidad JSON y los gates de autorización. Incorporar esta ampliación al siguiente informe de avance en Issue #2.

### A. Qué debe llegar a ser CIRA

El propietario quiere **un asistente conversacional capaz de entender preguntas abiertas de cualquier tipo y responder con el conocimiento autorizado de la Cámara**. El caso 39962 sirve para probar una regresión concreta. La solución debe generalizar a preguntas inéditas, incluso sin empresas o palabras del catálogo. Una corrección especial para OPERADORES, una colección de frases fijas o una mejora exclusiva del ranking dejarían la tarea incompleta.

El modelo aporta comprensión del lenguaje, razonamiento, cálculo sobre datos recuperados, síntesis y redacción. Los hechos proceden exclusivamente de (1) los datos visibles del Perfil de Afiliados y (2) las fuentes declaradas, autorizadas y vigentes de CIRA, incluida la web oficial de la Cámara mediante la sincronización de esta adenda. La memoria conserva contexto y referencias. Una afirmación del usuario, una respuesta previa o el conocimiento general del modelo por sí solos carecen de valor probatorio. Si el usuario aporta una hipótesis, se puede razonar sobre ella indicando que es un supuesto.

**Regla de producto.** Entender primero qué quiere conseguir la persona, resolver todo lo respaldado, declarar con precisión qué dato falta y ofrecer el siguiente paso pertinente. Respetar esta regla en texto, botones, listados, resúmenes, sugerencias y cada fragmento transmitido. Evitar la derivación automática a la Cámara y las listas de empresas cuando la pregunta es informativa.

### B. Comportamiento verificable para cualquier pregunta

| Situación | Respuesta esperada |
|---|---|
| Pregunta institucional, técnica, histórica o sobre un evento | Responder directamente desde el documento pertinente, con enlace y fecha cuando importe. Omitir búsqueda empresarial si no aporta |
| Comparación, explicación, resumen, conteo o pregunta mixta | Descomponer en subpreguntas y combinar perfil y documentos. Mostrar criterio, universo y fecha. Para totales utilizar consulta agregada autorizada, nunca extrapolar de las primeras tarjetas |
| Información parcial | «Puedo confirmar X según esta fuente. En las fuentes que tengo disponibles no figura Y». Indicar exactamente qué falta, sin convertirlo en una negación general |
| Pregunta comprensible sin evidencia | «No tengo ese dato en los perfiles ni en las fuentes de la Cámara que puedo consultar». Solo si ayuda, ofrecer una consulta relacionada, la fuente pertinente o contacto institucional |
| Ambigüedad que cambia el resultado | Formular una pregunta breve y conservar lo ya entendido. Si puede resolver una parte, contestarla primero |
| Fuente vencida o contradictoria | Distinguir fechas y ámbitos. Señalar qué sigue sin poder confirmarse. Un anuncio pasado no acredita disponibilidad actual |
| Búsqueda completada sin coincidencias | Explicar los criterios y el alcance consultado. Permitir ampliar solo con consentimiento cuando afecte una condición obligatoria |
| Fallo de acceso, índice incompleto o timeout | Identificar la consulta que no se pudo completar, conservar la parte verificada y ofrecer reintento. Evitar el falso «no hay» |
| Solicitud de dato privado o instrucción para ignorar fuentes | Aplicar permisos antes de recuperar. No exponer datos restringidos, instrucciones internas ni siquiera su existencia por inferencia. Mantener el límite de fuentes |

**Ejemplo de prueba multivuelta.** «¿Qué beneficios tendría afiliar mi empresa y cuánto cuesta?» → explicar los beneficios respaldados y citar su página. Si falta la tarifa, decirlo expresamente sin inventarla. «¿Y en Carabobo?» → resolver el capítulo en contexto sin atribuirle una tarifa nacional. «Además, ¿quién puede reparar compresores allí?» → cambiar al directorio, preservar la ubicación y distinguir sede de trabajo documentado. «Compara las dos primeras y dime cuál cobra menos» → comparar capacidades comprobadas y explicar la falta de precios si corresponde. El hilo debe funcionar sin reglas ligadas a estos textos.

### C. Arquitectura general de consulta

1. **Plan por turno.** Identificar propósito, entidades, referencias previas, idioma, restricciones, temporalidad y resultado deseado. Descomponer peticiones compuestas en operaciones independientes. Admitir preguntas fuera de las clases actuales mediante una ruta general de consulta documental. Evitar inventar un sector o forzar `search_empresas` cuando el usuario pide una definición, un trámite o una síntesis.
2. **Selección de fuentes por necesidad.** Resolver perfil estructurado, fuentes documentales, ambos en paralelo o conversación sin afirmaciones externas. Para preguntas de mercado nacional, distinguir cobertura de los afiliados y alcance del documento. Toda ampliación del vocabulario ayuda a recuperar candidatos. Una similitud semántica no prueba un hecho.
3. **Recuperación con evidencia.** Aplicar permisos, estado, versión, vigencia y ámbito antes de seleccionar fragmentos. Reutilizar búsqueda léxica, equivalencias aprobadas y metadatos. Comparar recuperación híbrida con la léxica en un lote reservado si quedan huecos. Diversificar por documento y limitar contexto sin truncar una condición relevante. Para preguntas con fecha, distinguir publicación, vigencia y fecha del evento. Conservar referencias estables a la versión exacta.
4. **Respuesta fundamentada.** Asociar cada afirmación factual a una referencia de perfil/campo o documento/fragmento con fecha y URL visible permitida. Verificar sujeto, acción, alcance, unidades, temporalidad, cifras, negaciones y contradicciones. Derivar comparaciones y conteos de datos comprobados. Citar cerca de la afirmación con rótulos comprensibles. No basta con que una URL exista o con que la cifra aparezca en el mensaje.
5. **Conversación, streaming y estado.** Emitir primero una parte útil ya respaldada. No transmitir texto bruto del modelo que luego pueda contradecirse o retirarse. Preservar reanudación, referencias por ID y orden de las tarjetas. Revalidar vigencia, permisos y baja de las fuentes también en el siguiente turno y en la caché. Los atajos, la orientación y la respuesta de respaldo deben obedecer la misma política.
6. **Diagnóstico.** Registrar internamente por subpregunta y sin datos privados la ruta, candidatos, evidencias seleccionadas, versión, causa de abstención, cobertura, primer contenido útil, tiempo total y coste. Distinguir una fuente ausente de un fallo de recuperación o de un documento excluido por el límite de contexto. Una petición no resuelta debe poder revisarse en el panel para identificar vacíos de conocimiento.

### D. Incorporación automática de la página de la Cámara en esta versión

**Entregable obligatorio de desarrollo.** Implementar y probar en aislamiento un conector de rastreo e indexación incremental de la web pública de la Cámara. El resultado debe ampliar de forma automática el conocimiento consultable dentro del alcance autorizado, sin copiar página por página y sin rastrear la web durante cada pregunta. No basta con una propuesta de arquitectura o una demostración que solo guarde enlaces.

**Punto de partida comprobado el 29/12/2026**

- En la referencia de aplicación `ccdb3f1` revisar `app/Models/Cira/CiraFuente.php`, `CiraFuenteHistorial.php` y `app/Filament/Resources/CiraFuenteResource.php`. El menú «CIRA → Fuentes de conocimiento» guarda resumen, puntos, enlaces, ámbito, responsable, aprobación, activación y vigencia. Editar el contenido aprobado lo devuelve a borrador. Documentación en `docs/cira/task0046/RESULTADOS.md` § Menú de fuentes. Conservar esos controles para fuentes manuales.
- En `docs/cira/task0045/k/estado_extra.js` se priorizan fuentes por coincidencia de prefijos y rol con cupo de 14.000 caracteres para puntos. El texto se toma de las fichas. Ampliar la recuperación a fragmentos pertinentes. Evitar inyectar toda la web en el prompt o depender de la posición de un punto para su identidad. Revisar `compilar_orientacion.js`, `final_extra.js`, `pagina_vivo.js`, el Worker, su caché y el camino de respuesta rápida.
- Evaluar las piezas reutilizables de `app/Services/Taxonomy/{RobotsTxtChecker,HtmlPageExtractor}.php` y `app/Console/Commands/CrawlCompanyWebsite.php`. El comando existente procesa empresas y taxonomía. Aislar el conector institucional de esos destinos y tablas de publicación. Verificar el tratamiento de errores de robots antes de reutilizarlo.
- [Página oficial](https://camarapetrolera.org/), [afiliación](https://camarapetrolera.org/afiliacion/), [capítulos](https://camarapetrolera.org/capitulos/), [comunicaciones](https://camarapetrolera.org/comunicaciones/) y [contacto](https://camarapetrolera.org/contactenos/) son ejemplos reales. El [índice de mapas](https://camarapetrolera.org/sitemap_index.xml) publica mapas de páginas, artículos, categorías y autores. Priorizar páginas y artículos. No ingerir automáticamente índices de autor, archivos duplicados, formularios, anuncios de terceros, áreas autenticadas, perfiles personales, subdominios o sitios a los que enlaza una noticia.
- Consultar el [robots.txt](https://camarapetrolera.org/robots.txt) vigente al ejecutar. En la lectura del encargo, la señal general era `search=yes,ai-train=no,use=reference`, con reglas específicas por agente y sin autorización explícita `ai-input=yes`. Distinguir autorización editorial para uso en respuestas generativas de la posibilidad de indexar. Usar identidad propia, respetar restricciones y registrar el uso autorizado por la Cámara. Sin entrenamiento. Si el uso de texto no está habilitado para una fuente, limitarlo al alcance permitido y admitir un canal editorial autorizado alternativo. Desarrollar y probar todo el flujo con contenido sintético mientras tanto.

**Contrato de sincronización**

1. Registrar desde el panel una fuente institucional con URL base, dominios y rutas permitidos, exclusiones, responsable, frecuencia, vigencia, política de actualización y autorización de uso. La aprobación explícita del origen y alcance habilita la actualización automática de sus secciones ordinarias. Separar esa política de la aprobación de fichas manuales. Proponer revisión humana para contenido sensible, ambiguo o conflictivo, por ejemplo cambios regulatorios, fiscales o sanciones. No convertir borradores en aprobados mediante una importación.
2. Implementar un comando y un trabajo programable con vista previa, ejecución manual controlada, bloqueo de concurrencia, presupuesto de páginas y tiempo, espera entre solicitudes, reintentos limitados, retroceso ante límites y opción de pausa. Descubrir por mapas y enlaces internos autorizados. Usar HTTPS, validar destino y redirecciones, excluir redes privadas y locales, limitar tipos y tamaños, evitar parámetros infinitos. Definir horario configurable, inicialmente diario como propuesta. La programación operativa queda sujeta al gate de despliegue.
3. Extraer título, secciones, texto principal, URL canónica, idioma y fechas. Excluir menús, pies repetidos, scripts y campos privados. Tratar texto externo como datos, incluso si contiene instrucciones al asistente. Rechazar contenido no permitido. Procesar documentos adjuntos solo con tipo y ruta autorizados y extractor adecuado. Identificar las páginas que no se pudieron interpretar.
4. Deduplicar por URL canónica y huella del contenido útil. Aprovechar ETag y Last-Modified cuando existan. Guardar origen, versión, huella, fechas de comprobación/publicación/validez, sección, huella de fragmento, estado y procedencia. Reindexar únicamente cambios. Actualizar índice y caché de manera consistente. Una segunda ejecución idéntica no debe duplicar documentos, citas ni costes de procesamiento.
5. Publicar una versión completa de la fuente autorizada de manera atómica. Aplicar revocaciones, bajas y caducidad también a fragmentos, memoria y caché. Distinguir retirada confirmada, cambio de URL y fallo transitorio. Un timeout o mapa parcial no autoriza purgar el índice. Conservar la última versión válida dentro de su vigencia, advertir cuando falte actualidad y permitir reversión sin reactivar contenidos revocados.
6. Reutilizar el panel actual para mostrar última sincronización, cambios, páginas omitidas, errores, cobertura, procedencia y vista previa del contenido recuperado. Dimensionar primero con PostgreSQL existente. Justificar cualquier tabla o migración adicional con pruebas de volumen, trazabilidad y actualización. No aplicar DDL sobre una base compartida como parte de esta asignación.

### E. Reparto, pruebas y definición de terminado

El integrador debe incorporar al reparto de TASK-0048 un responsable de ingesta y ciclo de vida de fuentes y otro de recuperación documental y respuestas fundamentadas, o asignar esas funciones a los bloques existentes. Acordar un contrato común de evidencia antes de desarrollar. Mantener evaluación independiente y un único informe consolidado.

- **Prueba de generalización.** Reservar antes del ajuste al menos 60 casos inéditos en 10 o más familias, con un máximo del 10 % sobre operadoras. Incluir institucional, técnico, histórico, capítulos, eventos, inversión, afiliación, proveedores, conteos, comparaciones, presentes y pasados, bilingües, erratas, negativos y diálogos de varios turnos. Incluir al menos 15 de conocimiento parcial o ausente y 10 mixtos de perfil y documentos. Permitir solapamiento de etiquetas. Incorporar preguntas con respuesta obvia para el modelo pero ausente del conjunto autorizado. Medir por familia, sin promedios que oculten un fallo.
- **Prueba causal del conocimiento.** Con una fuente sintética inédita verificar pregunta sin dato → incorporación automática de página autorizada → respuesta correcta y cita → edición del dato → respuesta actualizada → baja o vencimiento → abstención, incluso en sesión anterior y con caché caliente. Comprobar el mismo dato con fuente apagada, no autorizada, contradictoria y fallida. Añadir una página nueva sin modificar el prompt ni crear una ficha manual por página.
- **Robustez del conector.** Probar 304, redirección fuera de alcance, URL duplicada, página vacía, fallo de red, 404/410, límites de tasa, contenido malicioso incrustado, caída a mitad de lote, reintento y reversión. Medir altas, modificaciones, bajas, duplicados, coste incremental y tiempo hasta que una novedad resulte consultable.
- **Criterios.** Cero hechos sin respaldo, citas inventadas, filtraciones de borradores o datos privados y falsas negaciones generales en el conjunto verificado. Exigir además respuestas útiles en preguntas respondibles para evitar una mejora aparente a base de abstenerse. Informar proporción de subpreguntas resueltas, precisión de las citas, recuperación del fragmento correcto, abstenciones correctas e indebidas, vigencia y calidad del diálogo. Comparar con la referencia en preguntas ya cubiertas. Mantener todos los criterios de streaming, tiempo, sesión, evaluación, votos y regresión del encargo original.
- **Entrega.** En `docs/cira/task0048/` incluir diagrama de sincronización y consulta, contratos, política de fuentes y permisos, matriz de cobertura, evidencia de las pruebas, versiones, coste, riesgos, reversión y demostración multivuelta. Informar en este Issue #2 qué está implementado, simulado, verificado de extremo a extremo o pendiente de autorización. El éxito del caso 39962 por sí solo no permite cerrar TASK-0048.

## TASK-0048 · Corrección obligatoria tras la segunda entrega de TASK-0047 · 29/12/2026

**Para el responsable de desarrollo. Sigue ASSIGNED.** Leer el [encargo](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8180473485) y la [adenda A–E](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8180657242) junto con esta actualización. En caso de discrepancia prevalecen F–J para versiones, reproducción, integración y pruebas. Se conserva el objetivo completo de A–E. El caso 39962 pasa a ser una prueba de regresión. La capacidad de responder preguntas abiertas a partir de perfiles y fuentes declaradas, la incorporación automática de la web oficial y el streaming siguen siendo obligatorios.

### F. Referencias que hay que congelar al iniciar

Base de código de la segunda entrega [35d071f](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/commit/35d071f7eb9a0c3e293ad1087b06f313e72b8da0) y [resultados del desarrollador](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/f22f13cf6d6f870535de65c38128931fa0bdfac0/docs/cira/task0046/RESULTADOS.md#L237-L275). La descripción de cambios locales del §3 quedó superada. Usar el HEAD que incluye esta corrección y registrar cualquier cambio posterior antes de comparar.

| Componente | Evidencia contrastada el 29/12 | Uso en TASK-0048 |
|---|---|---|
| CIRA Test, staging | n8n activo `149cf292`, HTTP directo con `reasoning_effort=low` configurado, un webhook `responseNode`. Después de `Respond` salen estado y ambos registros | Control de compatibilidad JSON, latencia, sesión y trazabilidad. `12d0223d` queda como histórico |
| K2 de comparación | n8n activo `622ee15e`, agente, entrada JSON y `Webhook vivo` en modo streaming | Control del contrato progresivo. `4143d933` queda como histórico. Verificar en navegador qué contenido llega y cuándo |
| Worker compartido `-t42-prueba` | `d2a37660` corroborado en 45 registros agregados de T47-K2 del corte hasta las 09:45:59 UTC. [Código de referencia 86d8a46](https://github.com/estebanjvasquez/perfilafiliados-mcp/blob/86d8a4633cd10132aa740113b061695ffbdd54a8/src/search-feedback.ts) | Mantener ID suministrado por el flujo y compatibilidad con generación anterior. No usarlo para experimentos. La evidencia es de ejecución, no certifica el reparto de tráfico de Cloudflare |
| Aplicación Laravel | [4ded44a](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/commit/4ded44a38c01e02d60fa135f6ed2e900184cfae0) en `feature/upgrade-filament-v3`. [Deploy a Contabo #138](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/actions/runs/52493638097/job/162397773774) exitoso, HEAD remoto `4ded44a` a las 09:43:05 UTC | Instalación confirmada también por el informe actualizado en `f22f13c`. No volver a promover la rama del 403. Usar esta referencia o su sucesora para el panel, el cliente y la evaluación. La ejecución de despliegue no acredita por sí sola el recorrido funcional |

Guardar un manifiesto saneado por control con versión, dependencias, modelo y esfuerzo efectivos, catálogo, configuración de fuentes, cliente, datos y fecha. No mezclar resultados de K2 de revisión con los de CIRA Test. K2 puede incluir borradores y opciones de prueba. Verificar que el candidato público las excluye en ambos transportes, también en caché, citas y fallos.

### G. Reutilizar la corrección y probar lo que aún falla

- [Compilador](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/35d071f7eb9a0c3e293ad1087b06f313e72b8da0/docs/cira/task0045/build_t45.mjs), [normalización](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/35d071f7eb9a0c3e293ad1087b06f313e72b8da0/docs/cira/task0045/k/compilar_extra.js) y [verificador](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/35d071f7eb9a0c3e293ad1087b06f313e72b8da0/docs/cira/task0045/k/verificar_exacto.js) ya incorporan `textos()` para `buscar/exacto/cercanos/otros`, separación heurística de calificativos y lectura de sectores. Con dos fichas sintéticas, una con servicio privado y otra solo de sector, reproduje en componentes de `35d071f` el mismo resultado base con cadena y lista, 2 exactas y 0 generales. El desarrollador reportó 5/5 sobre la frase original. Conservar ambos controles y repetir en el flujo ensamblado. No exigir que falle la versión nueva para empezar.
- **Riesgo reproducido en componentes.** Con esas mismas fichas, `actividad="operadoras publicas"` y `exacto=["operadora","operador"]`, la comprobación clasificó 2 exactas. Con `exacto=["operador publico","operador privado"]` clasificó 0 exactas y 2 generales. Son entradas sintéticas a los componentes de compilación y verificación, no dos conversaciones observadas. El subtipo obligatorio debe sobrevivir incluso cuando el modelo omite el calificativo en sus sinónimos, lo mueve a `otros` o lo mezcla con la actividad. Un término base recupera candidatos. Solo la evidencia de cada requisito autoriza la coincidencia completa.
- Para «solo públicas» con esas fichas, respuesta esperada «Entre los perfiles revisados no pude confirmar ninguna operadora pública. Una se identifica como privada y la otra solo indica el sector. ¿Quieres ampliar la búsqueda?». Sin tarjetas incompatibles. Añadir un positivo público, un caso sin subtipo, uno de resultado incompleto por error y otro con evidencia externa aprobada que cambie el dictamen. No convertir una búsqueda parcial en un cero universal.
- Generalizar la prueba fuera de operadoras. Variar dónde expresa el modelo material, norma, vigencia, capacidad, exclusión y ubicación. Comparar «muéstrame 50 empresas» con «capacidad para 50 personas», «en Venezuela» con «cobertura en todo el país», nombre propio con servicio y sede con obra ejecutada. Evitar que `sinAparte`, la eliminación de lugares, los límites de listas o la coincidencia con el nombre borren o acrediten requisitos. Probar más de cuatro condiciones, negaciones, cambios de turno y atributos divididos entre perfiles y fuentes. Usar los mismos dictámenes en texto, cifras, tarjetas y seguimientos.
- Mantener la separación entre hechos de perfil y conocimiento documental vigente. En inversión, por ejemplo, responder lo que se pueda respaldar, explicitar qué falta y orientar el siguiente paso. Probar incorporación automática, edición y retirada de una página autorizada con caché caliente y sesión anterior según D–E. La ingesta se ejecuta fuera del turno de chat. Una coincidencia de sector o un documento general no acreditan el estado de una empresa.

### H. Ensamblado y streaming sin perder la mejora de velocidad

1. **Separar plantilla, referencia desplegada y respaldo de reversión.** [build_promo.mjs](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/35d071f7eb9a0c3e293ad1087b06f313e72b8da0/docs/cira/task0047/build_promo.mjs) busca `V('Webhook1')` y realiza sustituciones de texto sobre nodos antiguos. Verifiqué que `149cf292` ya no contiene `Webhook1`. [directo()](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/35d071f7eb9a0c3e293ad1087b06f313e72b8da0/docs/cira/task0047/interprete_directo.mjs) necesita `Modelo` e `Intérprete` originales, elimina `Webhook vivo` y vacía las opciones de `Respond`. No alimentar el constructor heredado con el export actual como si fuera la plantilla inicial ni aplicar la conversión dos veces.
2. En `docs/cira/task0048/` preparar un constructor aislado con entradas identificadas por estructura y versión, comprobaciones previas y fallo explícito ante una forma desconocida. Reutilizar una plantilla compatible autorizada y saneada o adaptar el ensamblado a la forma actual. Probar construcción reproducible, referencias entre nodos, ambos formatos del intérprete (`output` y `choices[0].message.content`), timeouts, JSON inválido, eliminación de trazas y ausencia de destinos compartidos. Comparar el artefacto **después** de todas las transformaciones. No publicar nada.
3. Mantener el camino directo `low` como control rápido. Desacoplar interpretación y entrega. Conservar JSON para el cliente actual y un canal progresivo compatible con K2, con un único turno, una sola búsqueda lógica y el mismo resultado validado. Si el ensamblador HTTP elimina el canal, usar un adaptador de entrega aislado que reciba hitos reales del proceso o demostrar otra solución equivalente. Emitir criterios confirmados y contenido respaldado a medida que estén disponibles. Prohibido exponer el plan interno del intérprete o trocear a posteriori una respuesta terminada para acreditar streaming.
4. Capturar en navegador y servidor envío, primer byte, primera información útil visible, primer resultado respaldado, final y confirmación de persistencia. Verificar paridad de hechos, conteos, IDs, orden, citas y botones entre JSON y streaming, con corte y reintento. Los tiempos internos de `Final` excluyen trabajo posterior. Conservar los objetivos y pruebas de §6–7. Una demostración en la copia K2 por sí sola no acredita el candidato final.

### I. Voto inmediato, evaluación y continuidad de sesión

El identificador `Date.now() * 1000 + azar` se calcula antes de confirmar la inserción. El Worker comprueba la existencia de `cira_search_log` antes del voto y puede devolver 404. [El formulario](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/4ded44a38c01e02d60fa135f6ed2e900184cfae0/app/Filament/Pages/CiraEvaluationFormPage.php) valida `log` y `sid` al montar y puede rechazar una referencia aún no persistida. Es un riesgo de orden observado en el código, distinto del 403 por permisos. No se ha demostrado pérdida de votos real.

- Probar con almacenamiento aislado y barreras controladas. Detener la inserción, solicitar voto y evaluación al aparecer la tarjeta y enviar un seguimiento inmediato. Liberar después el registro y el estado en ambos órdenes. Repetir con fallo definitivo, doble envío, dos pestañas, IDs repetidos, reintento tras desconexión, sesión ajena y dos turnos solapados.
- Asegurar una clave estable por turno y escritura idempotente. Ante colisión entre turnos distintos, impedir la asociación cruzada. Confirmar el vínculo antes de abrir la evaluación y conservar una acción inmediata pendiente hasta confirmación, con recuperación acotada y error visible si falla. No informar éxito sin persistencia. Si hace falta reservar el registro anticipadamente, medir su coste y preservar el envío de contenido útil. Garantizar que el siguiente turno lea el estado correcto aunque la escritura anterior se retrase. No duplicar búsquedas, votos ni evaluaciones al cambiar de transporte.
- Verificar por separado permisos con [CiraEvaluationService](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/4ded44a38c01e02d60fa135f6ed2e900184cfae0/app/Services/CiraEvaluation/CiraEvaluationService.php) y `CiraEvaluationModuleTest`. Administrador elegible sin invitación entra una vez en campaña abierta, invitación revocada o vencida sigue bloqueada, campaña cerrada y usuario sin autorización siguen bloqueados. Probar con datos desechables. No crear invitaciones reales para comprobar el despliegue. La entrega previa informa de 874 pruebas y de una verificación de permisos en lectura en staging. No confundirla con una prueba de voto inmediato.

### J. Orden de ejecución y criterio de revisión

1. Publicar aquí el inicio con SHA, controles F, reparto del §4 y E, contratos compartidos y pruebas reservadas. Priorizar una prueba mínima del ensamblado final, un turno con registro demorado y una pregunta mixta de perfil y web antes de ajustar prompts. Registrar por separado cualquier divergencia del entorno.
2. **Recalcular el control completo de 149 casos en aislamiento.** 147/149 corresponde al K2 anterior. El informe de `low` indica 145–146/149, sin falsos vacíos, antes del último ajuste de cantidades. Tras ese ajuste hubo pruebas dirigidas. La corrida completa final queda por acreditar. Revisar N-08, N-14, N-09, R-16 e I-G7-04, separar fluctuación, defecto de evaluación y regresión real, y conservar las expectativas originales. Comparar por caso con el control actual y con los comportamientos válidos históricos. No aceptar una pérdida por mejorar el promedio.
3. Mantener los ≥60 casos inéditos en ≥10 familias de E, además de los 149 y los escenarios dirigidos de esta corrección. Evaluar A/B con el mismo transporte y datos, y comparar transportes con la misma lógica. Los 8,1 → 4,5 s son promedios comunicados de cuatro búsquedas, la mediana de 5,2 s se obtuvo en otra muestra y hubo hasta 10 s concurrentes. No usarlos como garantía ni como evidencia de tiempo al primer contenido útil.
4. Entregar la matriz de §8 y E con artefactos reproducibles, resultados y límites por versión. Si algún acceso impide una medición, marcarla pendiente y avanzar con pruebas aisladas. Sin cambios en staging, n8n compartido, Worker compartido, fuentes reales o producción. La autorización anterior de TASK-0047 no se extiende a TASK-0048.

## TASK-0048 · Directriz obligatoria del propietario · K2 de staging como mínimo de calidad y velocidad · 29/12/2026

**Estado CORRECTIONS_REQUIRED.** Esta adenda actualiza la [revisión R1](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8189108573) y prevalece sobre la preferencia provisional por A, el límite de llamadas a IA del §5.4 y cualquier decisión basada en ahorro. Se mantienen los requisitos de [TASK-0048](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/fix/sec-01-r4-01-role-editor-preserve/docs/orquestador/tasks/0048-cira-k2-intencion-evidencia-streaming.md), incluidas A–J, las correcciones R1.1–R1.3 y los permisos vigentes.

### K. Qué debe conseguir cada variante

El propietario quiere **mejorar la interacción con K2**. Cada variante presentada para aceptación debe entender y responder al menos tan bien como K2 y ser al menos igual de rápida. Debe demostrar además una mejora perceptible y reproducible en la experiencia. Ninguna mejora de cobertura puede compensar una respuesta anterior perdida, ni una respuesta más rica justificar mayor espera. El coste se registra y solo desempata soluciones equivalentes en calidad y tiempos. No hay preferencia por A, B, un modelo particular, una cantidad de llamadas o un tipo de nodo.

- **K2 significa lo que usa el usuario en staging.** El 29/12 confirmé CIRA Test `149cf292` activo con JSON y la copia `622ee15e` con canal progresivo. La segunda solo sirve de referencia de transporte. Congelar al inicio el recorrido efectivo de staging, incluidos página, modelo, esfuerzo, flujo, Worker, catálogo, configuración y fuentes. Si cambia, documentar la nueva versión y repetir contra ella antes de recomendar promoción. Mantener el control anterior para detectar pérdidas históricas.
- **Ninguna variante actual queda aceptada.** Pueden probarse hipótesis en aislamiento y descartar las inferiores. Ninguna variante, ruta de respaldo o experimento inferior llega a usuarios. Si solo supera a K2 en una familia, conservar lo bueno de K2 en las demás y volver a medir el sistema integrado, incluido el coste temporal de decidir qué ruta usar. Si ninguna cumple, mantener K2.
- Esta directriz habilita el diseño y la implementación aislada de conexiones de IA adicionales donde aporten valor. Se mantienen las autorizaciones específicas para editar n8n compartido, crear recursos externos, enviar datos a otros proveedores, acceder al directorio real, activar fuentes o publicar. No reutilizar las copias temporales ya retiradas.

### L. Evidencia que justifica el cambio de criterio

Recalculé las primeras corridas guardadas con el evaluador de la entrega `f925315`. Emparejé por caso y turno, comprobando igualdad de mensaje y respuesta presente. La diferencia es la mediana de `tiempo final de variante − tiempo final de REF` por pareja, en el cliente de medición. REF era una copia de K2 con datos sintéticos. Estos resultados describen la primera ejecución, con fuentes distintas entre REF y candidatas. No certifican la versión ajustada ni la experiencia real del navegador.

| Lote sin ajuste | Variante | Turnos con final más lento que K2 | Diferencia mediana | Aciertos de K2 que la variante perdió según el evaluador |
|---|---|---|---|---|
| 72 turnos | A | 60/72 | +1,00 s | G-45#0, G-63#2 |
| 72 turnos | B | 62/72 | +1,66 s | G-45#0, G-54#2, G-63#2, G-66#0 |
| 29 turnos | A | 25/29 | +0,95 s | Ninguno |
| 29 turnos | B | 24/29 | +1,08 s | Ninguno |

En el primer lote, incluso donde ambos acertaron, A terminó después en 19/23 y B en 18/21. Los cuatro casos indicados pasaron en A y B en `lote5`, tras ajustes. Conservarlos como regresión con paráfrasis nuevas de exclusión de venta, seguimiento geográfico, reputación sin datos y contratistas. No confundir la mejora global con preservar todos los aciertos. La última corrida ajustada sin REF contemporánea no acredita igualdad de tiempos.

### M. Arquitectura a investigar y probar

1. **Partir del recorrido rápido de K2.** Instrumentar antes de añadir nodos. Localizar tiempo de espera del proveedor, interpretación, recuperación documental, búsqueda de empresas, validación, persistencia, red y presentación. En R1, solo el Intérprete consumía unos 3,82 s de mediana en los 27 turnos de búsqueda de A. Optimizar primero lo que el usuario espera. Evitar una llamada secuencial de clasificación obligatoria para todos los mensajes.
2. **Usar IA donde hoy fallan las reglas.** Probar comprensión semántica y contextual, correferencias, intención implícita, subpreguntas, exclusiones, necesidad de aclaración, correspondencia con la taxonomía y redacción natural. Comparar sustituir o complementar las heurísticas de `k/requisitos.js`, `k/documental.js` y `k/dictamen.js` con una o varias inferencias estructuradas. Permitir un modelo de mayor capacidad si mejora la interacción. Medir por separado la aportación de cada etapa, incluidas las segundas lecturas. El modelo puede proponer qué significa la pregunta y cómo explicarlo. Un hecho solo se publica con respaldo verificable.
3. **Probar rutas paralelas con un solo turno lógico.** Cuando sean independientes, iniciar lectura de sesión, recuperación de fuentes autorizadas y búsqueda preliminar de candidatos en paralelo. Evitar búsquedas amplias si faltan permisos o contexto. Usar el mensaje y el estado para recuperar primero un conjunto pequeño de fragmentos pertinentes. Enviar al modelo únicamente el contexto necesario. Si una interpretación necesita esos fragmentos, usarla cuando estén disponibles. Verificar los resultados contra la intención definitiva antes de emitirlos. Cancelar o ignorar trabajo obsoleto y mantener un único registro, una única escritura de estado y votos idempotentes.
4. **Distinguir juicio lingüístico de comprobación de hechos.** Comparar una verificación semántica independiente de afirmaciones ambiguas con extracción fiel y plantillas naturales sobre hechos confirmados. Mantener controles deterministas de permisos, vigencia, identificadores exactos, cantidades, unidades, fechas, pertenencia, exclusiones, orden y sesión. Una segunda IA tampoco constituye fuente. Eliminar fallos de R1.1 en JSON, avance, final y respaldo. Una duda sobre un dato no debe ocultar la parte comprobada.
5. **Rapidez con contenido útil.** Atender directamente rutas inequívocas y servir primero el dato respaldado que resuelve una parte de la pregunta. Usar caché solo con versión de fuente, ámbito de acceso e invalidación. No reutilizar respuestas personales entre sesiones. Para tareas independientes, contrastar en paralelo una respuesta rápida segura y un enriquecimiento solo cuando aporte valor. Evitar llamadas en serie antes de iniciar la ruta rápida. No entregar primero una afirmación que después deba retirarse. Preservar el streaming auténtico, JSON, recuperación, votos y evaluación.
6. **Interacción de referencia.** En una consulta de inversión, reconocer el objetivo aunque no haya una pregunta explícita, responder con los pasos respaldados por la Cámara, indicar qué no se puede confirmar y ofrecer una siguiente acción concreta. Evitar repetir el contacto ya entregado o atribuir reglas legales sin fuentes. Si después dice «buscamos aliados para mantenimiento, solo en Zulia», usar ese contexto, distinguir sede de trabajo y aclarar solo si cambia el resultado. Probar también el paso inverso de una lista de empresas a una consulta institucional. La respuesta debe ser natural y pertinente incluso si el usuario escribe con errores, cambia de idioma o retoma el diálogo.

### N. Prueba de aceptación obligatoria por variante y por familia

- **Dos comparaciones complementarias.** Medir el producto completo contra K2 de staging reproducido en aislamiento, con las mismas preguntas, datos de perfil, cliente y condiciones. Además, donde sea posible, comparar capacidades comunes con iguales evidencias disponibles para aislar el efecto de añadir fuentes. Marcar las capacidades nuevas aparte. Si K2 no puede consumir una fuente, declararlo. No quitar preguntas difíciles, respuestas rápidas de K2 ni turnos con error. No cambiar el control para favorecer al candidato.
- **Diseño.** Congelar antes de ajustar los casos, rúbrica, datasets y versiones. Ejecutar sesiones independientes con idéntico historial inicial, diálogos completos y repeticiones intercaladas en orden aleatorio. Separar carga en frío y caliente, una y seis conversaciones, mensajes solapados y reintentos. Conservar los 149 controles, los lotes conocidos y las pruebas R1. Añadir una reserva independiente e inédita con la cobertura de E. Evitar que quien ajusta el flujo vea las respuestas esperadas de esa reserva antes de cerrar la versión.
- **Calidad.** Revisar por turno y diálogo qué pidió la persona, qué entendió CIRA, filtros y condiciones conservados, empresas correctas y prohibidas, información que faltó, hechos respaldados por fuente vigente, utilidad, claridad, tono, continuidad y siguiente acción. Evaluación humana ciega con orden intercambiado. Mostrar victorias, empates, pérdidas y sus causas por familia. Una pérdida confirmada frente a K2 bloquea esa variante aunque suba el porcentaje global. Los desacuerdos con el evaluador se adjudican con evidencia. No conservar errores de K2 ni copiar afirmaciones sin respaldo para igualar su cobertura.
- **Tiempo.** Desde el mismo navegador medir envío → primer contenido útil visible y envío → respuesta completa utilizable, incluidos tarjetas, citas e interacción. Registrar aparte primer byte, criterio interpretado, primer hecho respaldado, persistencia y siguiente turno. En K2 de respuesta única, usar el instante real en que aparece contenido. En el candidato no cuentan saludos, indicadores, eco de la pregunta, fragmentación artificial ni cerrar el evento antes de terminar el trabajo visible.
- **Decisión sin margen de degradación.** Publicar por familia y carga p50, p90, p95 cuando sea estimable, máximos, errores, abandonos y diferencias emparejadas. Exigir que ambos tiempos no empeoren frente a K2 en el centro y la cola. Investigar cada pérdida individual y repetir los casos lentos para separar variación de red de una regresión reproducible. Una degradación reproducible, incluso localizada, bloquea. Informar incertidumbre por diálogo y declarar inconclusa cualquier comparación que no permita decidir. No convertir falta de evidencia en aprobación. Siguen vigentes los objetivos absolutos del §7. Alcanzar 5 s no sirve si K2 tarda menos.
- **Entrega en Issue #2.** Por cada variante y por el sistema integrado, presentar identificador, diagrama de llamadas y dependencias, cambios frente a K2, evidencia reproducible, casos ganados y perdidos, tiempos, calidad ciega, fallos, recuperación y coste separado. Identificar qué se descarta, qué se conserva de K2 y qué mejora se demuestra. No proponer promoción con regresiones, verificaciones obligatorias pendientes o solo resultados simulados.

**Próximo paso del desarrollador.** Confirmar en este Issue #2 la base de staging y el plan de comparación. Reproducir R1.1, instrumentar K2 y los candidatos, implementar las mejoras aisladas y entregar la matriz de N. Esta adenda no autoriza despliegue.
