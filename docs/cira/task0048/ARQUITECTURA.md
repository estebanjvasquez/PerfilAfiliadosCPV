# TASK-0048 · Cómo funciona

## Consulta

```mermaid
flowchart TD
  P[Página del chat] -->|JSON o progresiva| E[Pre y Estado: sesión y reglas]
  E --> K[Buscar conocimiento: fragmentos autorizados y vigentes]
  K --> C[Componer: mensaje, estado, fragmentos y títulos]
  C --> I[Intérprete: una lectura del modelo]
  I --> V[Compilar: valida intención, requisitos y afirmaciones con cita]
  V -->|entrada progresiva| A[Avance: criterios y parte documental ya validada]
  V -->|necesita empresas| B[Buscador del directorio]
  V -->|solo documental o conversación| F
  B --> D[Verificar: dictamen por empresa y requisito]
  D --> F[Final: texto, cifras y tarjetas del mismo dictamen]
  F --> G[Guardar estado] --> R[Respuesta]
  R --> L[Registro de búsqueda o de consulta documental]
```

- La consulta de fragmentos se hace antes de interpretar, y nunca visita la web.
- El modelo propone; «Compilar» decide qué se publica. Una afirmación sin cita válida, con una cifra ajena a la cita o con contenido que la cita no respalda se descarta, y se dice que ese dato no está.
- El avance muestra lo que se va a consultar y lo documental ya comprobado. Nunca cifras ni empresas del directorio, porque aún no se han buscado.
- El estado se guarda antes de responder, así que el turno siguiente siempre lo encuentra. El registro se escribe después; si alguien vota antes, el voto queda pendiente y se reintenta.
- **Variante B.** Si los fragmentos no bastan, pide una segunda consulta y una segunda lectura. Ante error, tiempo agotado o falta de respaldo, usa el resultado de A.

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
