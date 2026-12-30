# TASK-0048 · Cómo funciona

## Consulta (variante H, la propuesta)

```mermaid
flowchart TD
  P[Página del chat] -->|JSON o progresiva| E[Pre y Estado: sesión, reglas y compuerta]
  E -->|puede necesitar documentos| K[Buscar conocimiento: fragmentos autorizados y vigentes]
  E -->|solo empresas| I
  K --> C[Componer]
  C -->|a la vez| I[Intérprete: qué pide la persona]
  C -->|a la vez| L[Lector: qué dicen los fragmentos, con cita]
  I --> F1{¿Era institucional y no se consultó?}
  F1 -->|sí, poco frecuente| K2[Buscar conocimiento y Lector]
  F1 -->|no| V
  K2 --> V
  L --> V[Compilar: valida intención, requisitos y afirmaciones]
  V -->|entrada progresiva| A[Avance: criterios y parte documental ya validada]
  V -->|necesita empresas| B[Buscador del directorio]
  V -->|solo documental o conversación| F
  B --> F[Final: dictamen por empresa, texto, cifras y tarjetas]
  F --> R[Respuesta]
  R --> G[Guardar estado]
  G --> LO[Registro de búsqueda o de consulta documental]
```

| Llamada | Cuándo | Razonamiento | Depende de |
|---|---|---|---|
| Intérprete | Todos los turnos, salvo los que resuelve una regla | Bajo si busca empresas o el mensaje es delicado; ninguno en preguntas solo documentales | Sesión y reglas |
| Lector | Solo si el mensaje puede necesitar documentos, a la vez que el Intérprete | Bajo | Fragmentos |
| Lector tardío | El Intérprete dice que es institucional y no se había consultado | Bajo | Intérprete |
| Buscador del directorio | Solo si se piden empresas | No usa modelo | Compilar |

- **Compuerta.** Unas reglas sin modelo deciden si hacen falta documentos y si el mensaje es delicado: más de 22 palabras, exclusiones, parte documental y empresas a la vez, o alusiones a empresas ya mostradas. Si la compuerta se equivoca, el lector tardío lo corrige.
- **El Intérprete no redacta hechos.** Propone la intención. El Lector propone afirmaciones con cita. «Compilar» comprueba ambas y decide qué se publica, antes del primer evento y en los dos transportes. Una segunda IA no cuenta como fuente.
- **El avance** muestra los criterios y lo documental ya comprobado. Nunca cifras ni empresas del directorio, porque aún no se han buscado.
- **El estado** se guarda justo después de responder. Si el turno siguiente llega antes, espera a que esté escrito: la página envía el número de turno y el flujo lo compara.
- **Turnos sin buscador.** Si no hay que buscar empresas, «Compilar» termina la respuesta y no se pasa por los nodos siguientes.
- **Llamada colgada.** El modelo tiene 7 segundos. Si no contesta, la llamada se corta y se repite, hasta tres intentos. K2 esperaría hasta 30 s.
- **Rechazo del servidor.** Si la petición se rechaza de inmediato (502, 503 o 504), la página la repite una vez.
- **Quien abre la conversación para invertir** recibe la bienvenida y las opciones de K2. Si además pregunta algo concreto y hay una guía de la Cámara, se añade con su cita; si no, no se leen documentos. Con las frases más habituales no interviene el modelo.
- **Fuera de alcance.** Un pedido ajeno (un poema, una receta) se rechaza y se ofrece buscar empresas. Lo que el modelo sepa por su cuenta no se publica.
- **Pregunta técnica sin fuente.** No se da explicación técnica: se dice que no hay fuente y para qué sirve el Perfil de Afiliados. El texto está en `k/objetivo.js`. Decisión del propietario, 30/12/2026.
- **Preguntas sobre la Cámara.** Se contestan con la web oficial, con cita, y terminan con la invitación a contactarla. El texto sale de las fuentes aprobadas del menú «Fuentes de conocimiento»; el borrador está en `fuentes/camara_oficial.json`. Sin fuente aprobada, solo se da el contacto.
- **Fragmentos vecinos.** De las tres páginas que mejor responden se entregan también hasta cuatro secciones hermanas, para no contestar con media página.

## Variantes medidas

Todas comparten la validación, el dictamen y la página. Cambia cómo y cuánto lee el modelo.

| Variante | Lecturas | Razonamiento | Prioridad del proveedor | Resultado |
|---|---|---|---|---|
| A | Una | Bajo | Normal | Descartada: más lenta que K2 |
| B | Una, y otra en serie si falta información | Bajo | Normal | Descartada: más lenta que A |
| C | Una | Bajo | Alta | Descartada: −0,14 s, no concluyente; pierde un acierto de K2 |
| D | Dos a la vez | Bajo en intención, ninguno en lector | Alta | Descartada: −0,20 s, no concluyente; pierde un acierto de K2 |
| E | Dos a la vez | Ninguno | Alta | Descartada: −0,81 s, pero pierde dos aciertos de K2 en mensajes delicados |
| F | Dos a la vez | Intención: solo en mensajes delicados. Lector: bajo | Alta | La más rápida; listas menos precisas en el directorio real |
| G | Como F | Lector sin razonar | Alta | Descartada: acierta como F y no es más rápida en la cola |
| **H** | **Dos a la vez** | **Intención: al buscar empresas y en mensajes delicados. Lector: bajo** | **Alta** | **Propuesta** |

## Qué se conserva de K2

El catálogo, las reglas editables, el buscador del directorio, la orientación previa sin modelo, los atajos (repetir, ampliar, ficha), las tarjetas, los votos,
la evaluación y la entrada JSON.

## Sincronización

```mermaid
flowchart TD
  H[Programación cada 15 min o botón del panel] --> Q{¿Sitio aprobado y con turno?}
  Q -->|no| Z[No hace nada]
  Q -->|sí| T[Bloqueo por sitio]
  T --> O[robots.txt]
  O -->|ilegible| X[Se detiene y conserva lo anterior]
  O --> M[Mapas y enlaces internos dentro del alcance]
  M --> W[Descarga con espera, límites y direcciones públicas comprobadas]
  W -->|304 o misma huella| S[Sin cambios]
  W -->|contenido nuevo| N[Extraer, limpiar, separar en fragmentos]
  N -->|sensible u órdenes al asistente| RV[Revisión humana; sigue el texto anterior]
  N --> LI[Versión lista, aún sin publicar]
  S --> FC[Fin del ciclo]
  LI --> FC
  FC --> PU[Publicación de todo el ciclo en una transacción]
  PU --> CO[Consultable en la siguiente pregunta]
```

- Si el recorrido se corta, continúa donde quedó. Hasta terminar el ciclo se responde con la versión anterior.
- Una página se retira al instante con 410, `noindex`, bloqueo o revocación. Un 404 necesita dos ciclos. Un fallo de red nunca retira nada.
- Si desaparecen de golpe más de cinco páginas y más de la mitad del sitio, no se retira ninguna y el panel avisa.
- Sin comprobación reciente, el contenido deja de citarse al vencer su vigencia (30 días de forma predeterminada).

## Por qué hacen falta tablas nuevas

Las fichas manuales guardan un texto por fuente. El conector necesita sitios con dos permisos, páginas, versiones, fragmentos, recorridos,
historial y preguntas sin respuesta: siete tablas, con reglas de acceso cerradas y migración reversible. Con 4.000 fragmentos la búsqueda tarda
1,5 ms en PostgreSQL y ocupa unos 3 MB, así que no hace falta otro motor.
