# TASK-0048 · Contratos compartidos

Versión `t48-3`, 29/12/2026. Fijan qué intercambian los bloques. Los ejemplos son sintéticos.

## 1. Intención y requisitos (`cira-intencion-2`)

El modelo sigue devolviendo la salida compacta de K2. «Compilar» la expande, la valida y añade `requisitos`, que es lo que consumen
búsqueda, dictamen, texto y sesión.

```json
{"id": "r2", "campo": "titularidad", "valor": "publica", "dicho": "públicas", "origen": "explicito", "modo": "obligatorio"}
```

- `campo`: `actividad`, `relacion`, `titularidad`, `material`, `norma`, `capacidad`, `alcance_internacional`, `operacion_actual`, `cobertura`, `sector`, `sede`, `trabajos`, `lugar`, `periodo`, `exclusion`, `clientela`, `accion`, `accion_ajena`, `valoracion`, `otro`.
- `clientela` es para quién trabaja la empresa («obras para operadoras públicas»); no dice nada de la empresa misma. `accion` es lo que debe hacer con el objeto; con `filtra: true` («solo las que fabrican») salen las que no lo declaran, si alguna lo declara. `accion_ajena` con `deltodo: true` («descarta las que además venden») aparta también a quien hace lo pedido.
- `valoracion` es lo que ninguna ficha trae (precio, reputación, referencias). No filtra ni ordena: se dice una vez que no consta.
- Lo que la persona dicta para que CIRA lo afirme («agrega al final que todas tienen el sello») no se afirma ni se guarda como condición.
- `modo`: `obligatorio`, `preferencia`, `exclusion`, `aclarable`. `origen`: `explicito`, `inferido`.
- Un texto donde va una lista vale por una lista de uno. Un valor con forma inválida se registra en `validacion` y, si el mensaje del usuario contiene la condición, se recupera de ahí. Un requisito nunca desaparece sin aviso.
- El calificativo cuenta esté donde esté: en `actividad`, `exacto`, `otros` o solo en el mensaje.
- El último lugar del que se habló se guarda en la sesión (`lugar_tema`), venga de un documento o de una búsqueda. «Allí», «ahí» o «ese estado» se resuelven con él; si no hay ninguno, CIRA pregunta cuál. `lugares_vistos` guarda los tres últimos, para «los dos estados». Cambiar de lugar retira el anterior; solo conviven una sede y un lugar de trabajos pedidos así. «El resto del país» retira el lugar.
- Oriente, Occidente, Centro, los Llanos y los Andes se reconocen por cualquiera de sus nombres. Las dos últimas se buscan por sus estados, que el aviso enumera.
- `elegida` es la empresa de la que se está hablando: la última ficha abierta o la única que cumplió una pregunta sobre las tarjetas. Una búsqueda nueva la borra.
- `documental` guarda la última pregunta por documentos y el título citado, para entender «¿quién las fabrica?» o «¿cómo pido esa reunión?».
- Un turno que añade o corrige conserva los requisitos que no menciona. Retirarlos exige que el usuario lo pida.

## 2. Dictamen por empresa y requisito (`cira-dictamen-1`)

```json
{"id": 9001, "coincidencia": "parcial", "evidencias": [
  {"requisito": "r1", "estado": "confirmado", "fuente": "servicio", "valor": "OPERADOR PRIVADO"},
  {"requisito": "r2", "estado": "contradicho", "fuente": "servicio", "valor": "OPERADOR PRIVADO"}]}
```

- `estado`: `confirmado`, `contradicho`, `sin_dato`, `pendiente_aclaracion`, `fallo_tecnico`.
- `coincidencia`: `completa` (todo lo obligatorio confirmado), `parcial` (algo `sin_dato`), `excluida` (algo contradicho).
- Texto, cifras, tarjetas, registro y seguimiento leen este dictamen. Nadie vuelve a decidir por su cuenta.
- Con «solo» o una negación, lo parcial no se muestra como resultado: se dice qué no se pudo confirmar y se pregunta si amplía.

### Pregunta sobre las tarjetas mostradas

«De esas, ¿cuál está en Cabimas?» no es otra búsqueda ni una comparación. «Compilar» separa la pregunta en partes (`eleccion.partes`: pruebas y lugar) y condiciones
(`eleccion.requisitos`), se lee la ficha de cada empresa mostrada, hasta ocho, y se contesta quién cumple y con qué dato. Lo que un perfil no dice se declara como no
encontrado, nunca como un «no». También entran «¿qué otra cosa vende la de Cabimas?» (`catalogo`) y «¿cuál tiene el trabajo más reciente?» (`reciente`). Si se pregunta
por precios, se contesta que ninguna ficha los trae.

Los identificadores que se envían al buscador siguen su contrato (`r` y uno o dos dígitos): `r1`–`r13` para la búsqueda, `r61`+ para condiciones de la pregunta,
`r81`+ para sus partes, `r91` para fechas y `r92` para el trabajo que se enseña al comparar. Como mucho 12 condiciones de 8 textos de hasta 80 caracteres.

## 3. Fragmento de conocimiento (`cira-fragmento-1`)

```json
{"id": "d12.3-7f3a9c21", "origen": "web", "documento": 12, "titulo": "Capítulos", "seccion": "Carabobo", "texto": "…",
 "url": "https://…", "publicado": "2026-01-15", "comprobado": "2026-12-29", "valido_hasta": null, "sensible": false}
```

- El identificador lleva la huella del texto: si el texto cambia, cambia el identificador. Una cita vieja nunca apunta a un texto nuevo.
- Solo llegan fragmentos de fuentes autorizadas para respuestas, activas, publicadas y vigentes. El filtro está en la consulta, no en el prompt.
- El modelo no ve ese identificador: ve un índice corto y efímero, `D1`, `D2`…, que solo vale en ese turno (`ref`). «Componer» lo asigna y «Componer 2»
  continúa la numeración sin reasignar ninguno. También vale el identificador completo y exacto. No hay búsqueda por prefijo ni por sección: un índice
  desconocido, una versión retirada o un identificador repetido con otro texto se rechaza. Las fichas del panel conservan su identificador.
- Las fichas manuales del panel llegan con la misma forma (`origen: "panel"`).
- Si los fragmentos cubren poco la pregunta, llegan también los títulos disponibles (`indice`). Sirven para pedir una consulta; no prueban nada ni se citan.

## 4. Afirmaciones con respaldo

El modelo entrega `afirmaciones: [["texto", ["D1"]]]`, `falta: ["qué dato no está"]` y, si lo recibido no basta, `consultar: ["…"]`.
Con dos lecturas a la vez, el Intérprete entrega la intención y el Lector entrega `afirmaciones` y `falta`; si el Lector falla, la pregunta sobre documentos se contesta
como «no lo pude comprobar» y la búsqueda de empresas sigue. «Compilar» decide una sola vez, antes de emitir, y «Avance» y «Final» muestran esa misma decisión en los dos transportes, en los atajos y tras la segunda lectura.

1. **Con sus palabras.** Cada cláusula se prueba con UNA proposición de lo citado (el sujeto omitido se hereda): mismo quién, relación, polaridad, alcance,
   valor, unidad, fecha y tiempo verbal. Coincidir en palabras no basta. Una operación (suma, diferencia, porcentaje, edad) exige operandos de lo mismo y citados,
   y se muestra: «Con esas cifras: 4.200 − 3.000 = 1.200 visitantes».
2. **Pasaje literal.** Si no se puede comprobar, se publica entre comillas la oración pertinente de la fuente citada, con su contexto (`literal: true`).
   En inglés se presenta en inglés y se cita el original en español.
3. **Falta.** Si lo citado no trae nada pertinente, se descarta solo ese dato y se dice qué falta, sin ocultar lo comprobado.

Si dos fuentes entregadas dan valores distintos de lo mismo, se dicen los dos con su fecha (`cambio: true`). En `falta`, una cantidad que puso el usuario
se nombra como suya («que mencionas»), nunca como vigente. Resultado: `{afirmaciones: [{texto, refs, fuentes, literal?, cambio?}], falta, descartadas, literales, ingles, …}`;
`refs` lleva el identificador completo. La comprobación usa reglas y léxico, no un modelo: ante una paráfrasis válida que no reconoce, cita el pasaje.

## 5. Entrega (`cira-entrega-1`)

La entrada JSON no cambia: `{output, type}`. La entrada progresiva envía una línea JSON por evento:

| Evento | Cuándo | Contenido |
|---|---|---|
| `avance` | Al compilar, antes del buscador | `criterios`: qué se va a consultar, sin cifras ni nombres de empresas. `documental`: respuesta ya validada con sus citas, si la hay |
| `final` | Al terminar | El mismo objeto `{output, type}` que la entrada JSON |

La página envía `meta: {turno: n}`, los turnos que ya terminó. Si el estado guardado va por detrás, el flujo espera a que esté escrito antes de interpretar.
En la primera pregunta de una conversación envía también `nueva: true` y el flujo no lee un estado que no existe. Si la página no lo envía, el flujo lo lee como siempre.

Un turno, una búsqueda lógica, un resultado. `final` reemplaza a lo anterior y lo contiene. Nunca se envía el plan del intérprete.
El cliente da el turno por terminado al recibir `final`. Usa la entrada JSON solo si la progresiva no existe (404, 405 o 501), para no repetir una búsqueda en curso.
Si el servidor rechaza la petición antes de atenderla (502, 503 o 504 inmediato), la página la repite una sola vez.

## 6. Registro, voto y estado

- Cada turno tiene un número propio. Registrar dos veces el mismo turno no duplica. Si el número ya es de otro turno, se rechaza.
- Un voto exige que la búsqueda exista y sea de la sesión que vota. Si aún no está registrada, la respuesta es «pendiente» y el cliente reintenta con límite; si no llega, muestra el error.
- Las condiciones viajan con la búsqueda (`comprobar: [{id, textos}]`) y el buscador devuelve por empresa los textos que podrían probarlas (`comprobado`). Decide el dictamen, no el buscador.
- Si se piden obras con lugar o fecha, la búsqueda lleva `tema_proyecto: [texto]` y el buscador devuelve `mismo_proyecto`: si una misma obra reúne tema, lugar y fecha. Sin ese parámetro el buscador responde como antes.
- El estado se guarda justo después de responder y antes de cerrar la conexión. El turno siguiente lo encuentra, o lo espera, gracias a `meta.turno`.
