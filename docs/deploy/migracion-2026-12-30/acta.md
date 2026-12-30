# Acta de ensayo y autorización del corte

**Plantilla sin ejecutar.** Crear una copia por ensayo y por corte en el espacio restringido de operaciones. Adjuntar en el Issue #2 solo conclusiones y referencias saneadas. No incluir identificadores de afiliados, rutas privadas, claves, capturas de fichas ni volcados. Completar junto con el [plan](README.md) y la [matriz de origen](matriz-origen.csv).

## 1. Identificación

| Campo | Valor a completar |
|---|---|
| Ejecución, tipo, fecha, zona horaria y responsable de guardia | Pendiente |
| Ventana máxima W, tiempo de retorno R, reserva de seguridad S y hora límite de abortar | Pendiente |
| MySQL, aplicación v2, hora lógica de la foto, última escritura y evidencia de bloqueo | Pendiente |
| Destino PostgreSQL, versión, extensiones, región y prueba de aislamiento | Pendiente |
| Artefactos de aplicación, esquema, importador y manifiesto de transformación | Pendiente |
| Catálogo aprobado, Worker, flujos y clientes incluidos o excluidos | Pendiente |
| Copias de BD, ficheros, imagen, rutas y configuración. Restauración ensayada y validada por | Pendiente |
| Responsables de datos, infraestructura, seguridad, UAT, aprobación de Cámara y propietario | Pendiente |

## 2. Conciliación por tabla y conjunto

Duplicar una línea por tabla real, vista, relación sin PK, catálogo aprobado y proyección. Para transformaciones uno a muchos, comparar la cardinalidad derivada esperada, no el número de padres.

| Objeto | Regla y versión | Filas origen | Exclusión aprobada | Esperadas | Destino | Faltan / sobran | Contenido distinto | Huérfanas | Excepciones firmadas | Veredicto |
|---|---|---:|---:|---:|---:|---|---:|---:|---|---|
| Por completar | — | — | — | — | — | — | — | — | — | PENDIENTE |

- [ ] Inventario cubre el 100 % del esquema real, incluidos objetos fuera de migraciones. Cada diferencia tiene regla y responsable.
- [ ] Misma instantánea en todas las extracciones. Segunda carga reproducible, sin cambios de negocio. Fallo intermedio y reanudación ensayados.
- [ ] Sin pérdida de identidades, empresas, contactos, vínculos, fechas o proyectos. Secuencias y restricciones verificadas. Bajas y cambios desde el ensayo contabilizados.
- [ ] Ficheros y objetos conciliados por referencia, tamaño, huella y acceso. Sesiones, enlaces y tokens antiguos gestionados.
- [ ] Sin datos de prueba, sugerencias tratadas como confirmaciones, accesos cruzados ni envíos pendientes duplicados.

## 3. Pruebas y dependencias

Anotar **PASS / FAIL / PENDIENTE / EXCLUIDO CON FIRMA**, artefacto y responsable por línea. Una casilla marcada indica que existe evidencia.

- [ ] 13 vistas con nombres y permisos correctos. Filtros, agregados, nulos, PDF, Excel, JoinViews y separación entre dos afiliados tras caché.
- [ ] Acceso de afiliado, usuario sin empresa, perfil de administración, superadministrador y anónimo. Verificación, alta y recuperación por email y RIF con buzones controlados.
- [ ] Crear primer perfil, editar y releer cada módulo, No Aplica, experiencia con clave de texto, sector, enlaces largos, contacto principal, completitud y fecha de actualización.
- [ ] Permisos de panel, editor de roles, sesiones, colas, tareas programadas, correo, CAPTCHA, redirecciones, enlaces firmados, origen, certificados y navegación móvil.
- [ ] Empresa sintética de alta, cambio y baja visible correctamente en búsqueda. Revisión de resultados y prohibidas. Comparación de tiempo y calidad de CIRA contra la referencia si cambia su recorrido.
- [ ] Base e índice consistentes en el camino público. El chat y el Worker se mantienen aislados de las pruebas, sin fuentes o votos de ensayo.
- [ ] Restauración de origen y retorno de rutas probados. Prueba separada de conciliación después de una escritura en PostgreSQL.
- [ ] Incidencias críticas y altas cerradas, UAT completa, aceptación de Cámara y autorización explícita de Esteban para el alcance exacto.

## 4. Cronómetro y decisión

| Hito | Responsable | Hora inicio y fin | Duración | Evidencia y decisión |
|---|---|---|---|---|
| Bloqueo de escritores y drenaje | Operaciones | — | — | — |
| Copia final y verificación | DBA | — | — | — |
| Importación y conciliación | Datos | — | — | — |
| Proyecciones, permisos y archivos | Desarrollo | — | — | — |
| Pruebas internas, sin escritura pública | QA y Cámara | — | — | — |
| Decisión previa a abrir escritura | Esteban | — | — | — |
| Cambio de rutas y apertura controlada | Operaciones | — | — | — |
| Primera escritura y verificación | Datos y QA | — | — | — |
| Retorno o estabilización | Guardia | — | — | — |

**Decisión inicial NO-GO.** Mantenerla si hay evidencia pendiente, el retorno excede el presupuesto o falta una aprobación. Registrar hora de la primera escritura real, última transacción segura, incidencias, decisión de corrección hacia adelante o retorno y conciliación de efectos externos. Completar controles a los 15 minutos, 1 h, 24 h, 72 h y 7 días. La retirada del sistema antiguo requiere una decisión posterior documentada.
