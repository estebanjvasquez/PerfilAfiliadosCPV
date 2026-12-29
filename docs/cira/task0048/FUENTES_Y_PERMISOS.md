# TASK-0048 · Fuentes y permisos

## Qué puede afirmar CIRA

| Origen | Uso |
|---|---|
| Perfil de afiliados visible | Hechos sobre una empresa |
| Ficha manual aprobada, activa y vigente (menú «Fuentes de conocimiento») | Hechos institucionales, con cita |
| Página web de un sitio aprobado **y** autorizado para respuestas | Hechos institucionales, con cita, enlace y fecha |
| Lo que dice la persona, respuestas anteriores, conocimiento propio del modelo | Contexto. No prueban nada |

Los borradores, lo vencido, lo bloqueado y lo no autorizado se excluyen en la consulta a la base de datos. El modelo no los recibe.

## Dos permisos separados por sitio

1. **Aprobar origen y alcance.** Permite recorrer e indexar las rutas indicadas. Cambiar el alcance exige aprobar de nuevo.
2. **Autorizar el uso en respuestas.** Permite que CIRA cite ese contenido. Sin él, el contenido se guarda y no se usa.

Ambos los da una persona con permiso en el panel «Sitios web» y quedan en el historial. Retirarlos tiene efecto en la siguiente pregunta,
también en conversaciones abiertas. Importar una página no aprueba ninguna ficha manual.

## Qué va a revisión humana

Cambios sobre leyes, impuestos o sanciones, y textos que contienen órdenes dirigidas al asistente. Mientras alguien decide, se mantiene la versión anterior.

## La web oficial de la Cámara

- Su `robots.txt`, según el encargo del 29/12/2026, declara `search=yes, ai-train=no, use=reference` y no declara `ai-input=yes`.
- Lectura aplicada: se puede indexar y enlazar; no se entrena con el contenido; el uso del texto en respuestas generadas **no está autorizado de forma expresa**.
- Por eso el segundo permiso existe y nace apagado. Para encenderlo hace falta el visto bueno de la Cámara, con responsable y fecha. La alternativa es seguir con fichas manuales aprobadas.
- El conector **no ha recorrido** el sitio de la Cámara. Las pruebas usan un sitio inventado.

## Cómo se comporta el conector

- Se identifica como `CamaraPetroleraCIRA/1.0`, respeta `robots.txt` y la espera que pida el sitio.
- Solo HTTPS, dentro de los dominios y rutas aprobados. Rechaza direcciones internas, certificados inválidos y redirecciones fuera de alcance.
- No envía formularios, no entra en zonas con acceso y omite autores, etiquetas, duplicados y direcciones con parámetros.
- No interpreta PDF ni otros adjuntos: los lista como omitidos con el motivo.

## Datos de las personas

Las preguntas sobre la Cámara van a un registro propio, visible solo con permiso, para detectar vacíos de conocimiento. El panel no muestra la
sesión. Las direcciones, las credenciales y las preguntas reales no están en este repositorio.
