# Perfil de Afiliados CPV · Plan de migración de MySQL a PostgreSQL

**30 de diciembre de 2026 · Propuesta para revisión · NO-GO para el corte.** Trabajo paralelo a TASK-0048. Este documento define la preparación, los ensayos y la decisión de salida. No hay fecha confirmada ni autorización para operar sobre bases, infraestructura o flujos reales.

**Recomendación.** Preparar una instalación nueva de producción basada en la versión aprobada de staging. Construirla por etapas, ensayarla aparte y cambiar aplicación y base de datos en una misma ventana controlada. Mantener un solo sistema con capacidad de aceptar escrituras de negocio. MySQL será la autoridad hasta el corte. PostgreSQL lo será desde la apertura del sistema nuevo.

**Material de trabajo** · [Matriz de las 35 tablas declaradas en origen](matriz-origen.csv) · [Acta de ensayo y decisión](acta.md). La matriz es una primera clasificación de esquema. La conciliación con las bases reales queda pendiente de un inventario autorizado.

## 1. Qué se migra y por qué

| Componente | Evidencia a 30/12 | Decisión propuesta |
|---|---|---|
| Sitio actual | [main 7948982](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/tree/7948982b90ed8acb40c9448860dc9156867918c9), Laravel 9.40.1, Filament 2.16.51, Livewire 2.10.7 y Shield 1.1.12 según el lock. Producción usa MySQL según el propietario | Confirmar SHA realmente servido, versión y motor por tabla, cambios manuales, procesos y archivos. Preservar el servicio y su ruta de vuelta |
| Versión de referencia | [feature/upgrade-filament-v3 4ded44a](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/tree/4ded44a38c01e02d60fa135f6ed2e900184cfae0), Laravel 12.69.0, Filament 3.3.55, Livewire 3.8.7 y Shield 3.9.10. El despliegue de staging usa Docker en Contabo y conexión pgsql | Fijar imagen y commit aprobados tras las pruebas. Configuración de producción separada. No conectar el nuevo sitio a la base utilizada por las pruebas |
| Datos nuevos | Taxonomía, diccionario, homologaciones, búsqueda, fuentes y controles de CIRA en PostgreSQL | Incorporar una exportación seleccionada y aprobada, con dependencias y procedencia. No arrastrar datos de ensayo por coincidencia de ID |
| CIRA | K2 de staging `149cf292` y Worker de prueba compartido `d2a37660` según la [tarea](../../orquestador/tasks/0048-cira-k2-intencion-evidencia-streaming.md). El flujo público de la web de la Cámara es un recorrido distinto | Inventariar el destino real de cada consumidor. Mantener el comportamiento público aprobado. Una nueva variante de CIRA requiere su propio veredicto |
| Fecha | [TASK-0034](../../orquestador/tasks/0034-staging-candidate-cutover-20270130.md) recoge el 30/01/2027 como objetivo | Usar esa fecha para ordenar el trabajo. Posponer si faltan controles. La Cámara y Esteban deciden la ventana |

Las versiones se contrastaron en GitHub y en los archivos de dependencias. No se consultaron datos, catálogos de bases en vivo ni el servidor de producción. Los recuentos de diciembre son antecedentes y nunca valores esperados del corte.

### Alternativas

| Alternativa | Beneficio | Riesgo y criterio |
|---|---|---|
| Preparación por etapas y cambio conjunto a v3 + PostgreSQL | Se ensaya el sistema que se va a abrir, se conserva v2 íntegro y se evita repartir escrituras | Requiere una ventana medida, una instalación paralela y reconstruir índices. Opción recomendada |
| Pasar primero a v3 conservando MySQL | Reduce el cambio inicial de datos | La versión actual consulta `pgsql` explícitamente en taxonomía, configuración y evaluación. Habría que diseñar un modo limitado con identidad y sincronización propias, probarlo y hacer dos cortes |
| Pasar primero v2 a PostgreSQL | Separa motores y presentación | Hay vistas y rutas de v2 específicas de MySQL. Exige una versión puente y repetir QA antes de v3 |
| Precarga y captura de cambios hasta el corte | Acorta la pausa si la carga completa resulta demasiado larga | Alternativa condicionada a un ensayo que pruebe captura fiable de actualizaciones y bajas. No habilitar doble escritura de la aplicación |

Como punto de partida, mantener el mismo modelo operativo de PostgreSQL que en staging, en un proyecto de producción independiente. Comparar Supabase separado frente a PostgreSQL administrado en infraestructura propia usando conexión de Laravel, Worker/Hyperdrive, mantenimiento, recuperación ante pérdida de nodo, respaldo externo y soporte. El [ensayo anterior](../../cira/task0034/ACTA_TASK0034.md) aporta datos parciales. La ubicación final y el presupuesto siguen abiertos. Separar un eventual traslado de n8n del cambio de motor.

## 2. Lo que impide una copia directa

1. **El importador histórico requiere revisión.** [SyncMysqlToPgsql.php en 5df23fa](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/5df23fa9c5d0b93d5ccd0e155095a0e98726d6d0/app/Console/Commands/SyncMysqlToPgsql.php) pertenece a otra rama. Explora tablas por exclusión, prevé vaciado en cascada, suspende comprobaciones de sesión, usa `insertOrIgnore` y tolera una diferencia fija de cinco contactos. Su verificación parcial no detecta todas las actualizaciones y bajas. Prohibir omisiones tácitas, listados abiertos de tablas y límites históricos. Preparar un importador versionado y acotado al destino aislado.
2. **El historial de migraciones no crea por sí solo las vistas de informes.** [SkipMysqlOnlyViewMigrationsOnPgsql](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/4ded44a/app/Console/Commands/SkipMysqlOnlyViewMigrationsOnPgsql.php) registra como atendidas migraciones incompatibles. [El endurecimiento de vistas](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/4ded44a/database/migrations/2026_11_13_000001_harden_public_report_views.php) omite objetos ausentes. Un estado de migraciones limpio puede coexistir con informes inexistentes. Preparar DDL revisado de PostgreSQL y comparar las 13 vistas reales, incluidos propietarios y privilegios.
3. **La automatización de staging escribe en la base.** [deploy-contabo.yml](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/4ded44a/.github/workflows/deploy-contabo.yml) ejecuta migraciones, publica activos y abre la aplicación. Producir una ruta de publicación separada que permita parar antes de habilitar tráfico. Revisar también el despliegue de cPanel antes de cualquier integración en main.
4. **Los datos han divergido.** La Cámara retiró «X» y corrigió sectores en ambos entornos con cantidades distintas. [Los arreglos de diciembre](../../orquestador/PORT_STAGING_HOTFIXES_PRODUCCION_2026-12.md) incluyen claves de experiencia, completitud y seis columnas de enlaces de perfil. Verificar el esquema físico y el resultado actual. No volver a aplicar listados antiguos.
5. **Búsqueda y perfil requieren conciliaciones distintas.** La existencia de una ficha no garantiza que sus servicios o proyectos estén en el índice ni que un cambio posterior los actualice. Exigir una prueba de alta, edición, desactivación y retirada de un dato desde el panel hasta la respuesta de CIRA.

## 3. Autoridad de datos y tratamiento de conflictos

| Conjunto | Regla |
|---|---|
| Identidades, RIF, estado, vínculos, contactos, sectores, servicios y módulos | Tomar de la foto MySQL final, incluidas empresas inactivas. Conservar PK, relaciones y fechas. Una baja en producción no reaparece por existir en staging |
| Empresas o usuarios presentes solo en staging | Excluir por defecto, conservar evidencia privada y clasificar. Si alguna alta es legítima, pedir aprobación individual y resolver identificadores antes de importar |
| Datos exclusivos de v3 sobre registros reales | Generar cruce privado de empresa por ID corroborado con RIF normalizado. Verificar usuarios por identidad y pertenencia, contactos por vínculo y atributos corroborados. Si difieren entidad, propietario o clave, detener ese cruce. No escoger automáticamente el más reciente |
| Contacto y usuario principal | `contact_empresa.is_principal` es explícito. Trasladar solo designaciones verificadas y vigentes, máximo una por empresa. Sin elección dejar sin marcar. [Empresa::principalUser](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/blob/4ded44a/app/Models/Empresa.php) usa la antigüedad de `empresa_user.created_at` y excluye al superadministrador. Revisar empates y efecto del mapeo de roles |
| Taxonomía CPV | Exportar catálogo e identificadores estables, traducciones, sinónimos, términos, fuentes, equivalencias revisadas, conceptos y relaciones aprobadas. Conservar decisiones reales verificadas sobre empresas, origen y categoría principal. Separar sugeridas de validadas. No publicar candidatos, «X» ni equivalencias sin revisión |
| Solicitudes, análisis, historial y auditoría | Clasificar por procedencia. Conservar el historial real que corresponda con actores correctamente mapeados o archivarlo bajo acceso restringido por decisión expresa. No confundir solicitudes abiertas con aprobadas ni reenviar correos |
| Configuración CIRA, reglas y fuentes | Llevar únicamente versiones autorizadas, vigentes y sus dependencias. Verificar fechas, aprobadores y baja de fuentes. La migración de fuentes iniciales crea borradores. No activar extracción web ni trasladar borradores al chat |
| Memorias, búsquedas, votos, evaluaciones, propuestas e invitaciones | Inventariar qué servicio ya recibe tráfico público y dónde persiste. Mantener los historiales reales separados de pruebas y enlazados a su búsqueda original. Archivar o migrar según decisión documentada. No trasladar conversaciones de ensayo ni reanudar sesiones de otro entorno |
| Archivos y secretos | Inventariar `storage`, discos configurados, archivos públicos, privados y objetos externos realmente utilizados. Copiar solo archivos necesarios por manifiesto de ruta lógica, tamaño y huella. Reconstruir cachés. Gestionar claves fuera del repositorio y comprobar dependencias de cifrado antes de decidir sobre `APP_KEY` |

**Regla de conflicto.** Producir por ejecución un registro privado con objeto, clave técnica, valor de origen protegido, alternativa, evidencia, responsable, decisión y fecha. No resolver colisiones por nombre de empresa, correo compartido o igualdad de ID aislada. Una decisión pendiente sobre titularidad, acceso, dato de negocio o validez del catálogo impide el corte.

## 4. Construcción y ensayo del destino

### 4.1 Antes de extraer

- Operaciones obtiene inventario autorizado de solo lectura de ambas estructuras. Comparar tablas, columnas, tipos, intercalaciones, valores por defecto, longitudes, índices, claves, vistas, disparadores, funciones, eventos, conexiones y tamaños. Incluir objetos sin migración, tablas de respaldo, `api_keys` y `category_entity` si siguen presentes. Clasificar toda diferencia frente al CSV.
- Registrar versión de MySQL, motor de cada tabla, zona horaria, modos SQL, codificación, volumen de archivos, tasa de cambios y tiempos de respaldo y restauración. Identificar todos los escritores, incluidos cron, colas, importaciones, webhooks y procesos externos. Mapear dónde escribe el chat público aunque esté fuera del sitio de afiliados.
- Acordar ventana máxima, pérdida admisible de transacciones y tiempo de recuperación. Para el corte programado se propone **cero escrituras confirmadas perdidas**. Determinar la duración con ensayos. Verificar respaldo restaurable de MySQL, contenidos y configuración de v2 antes de autorizar.
- Usar datos sintéticos en desarrollo. Para ensayos representativos, solicitar exportación autorizada y anonimizada de forma consistente, preservando integridad, longitudes, caracteres y distribución. Usar cuentas sintéticas para probar autenticación. Nunca enviar datos de pruebas a proveedores externos ni emitir correos reales sin autorización.

### 4.2 Esquema reproducible

1. Crear un destino vacío por ensayo con credenciales, almacenamiento, caché, colas, dominio, Worker y tablas de estado exclusivos. Verificar identidad de origen y destino, negar escritura en origen y abortar si el destino coincide con staging, el servicio actual o un entorno sin identificar. Desactivar salidas de correo, programación, webhooks y consumidores.
2. Partir de una definición de esquema de aplicación revisada y sin datos extraída de la referencia aprobada. Incluir DDL fuera de migraciones y auditar `database/migrations/pgsql`, especialmente la evolución de `supplier_categories` a taxonomía. Excluir esquemas internos del proveedor. Versionar la base, dependencias, migraciones equivalentes y cambios posteriores. Probar restauración en vacío sin duplicar DDL ni copiar a ciegas la tabla `migrations`.
3. Verificar `vector`, `unaccent`, índices GIN/HNSW, búsqueda en español, secuencias, vistas, funciones, RLS y autorizaciones efectivas. Contrastar las vistas con `tests/Fixtures/pgsql_report_views` y con la versión real. Comprobar `security_invoker`, denegación a `anon` y `authenticated` y acceso legítimo por la aplicación para las 13 vistas.
4. Construir la imagen con dependencias bloqueadas, controlador PostgreSQL, extensiones exigidas, activos de Filament y rutas de almacenamiento. Verificar la configuración efectiva de `DB_CONNECTION=pgsql`, `DB_PGSQL_*` y posibles URL de conexión tras reconstruir cachés. Separar permisos de aplicación, lectura del Worker, escritura de registros y administración. No regenerar políticas ni asignar roles masivamente sin comparar la matriz efectiva.

### 4.3 Carga de negocio

1. Crear una instantánea coherente y un manifiesto de tablas, archivos y hora de corte. Comprobar que todas las tablas admiten el método elegido. Si existen motores no transaccionales o escritores no controlados, mantenerlos congelados durante la copia o detenerse. Probar restauración en una instancia MySQL aislada. El importador lee esa copia, sin conectarse a producción.
2. Cargar a un área intermedia restringida, fuera de las rutas públicas. Registrar `run_id`, versión de reglas, lote, conteos, huella y estado. Aplicar lista cerrada de tablas y columnas. Resolver el orden final por claves foráneas reales. El orden de la [matriz](matriz-origen.csv) es orientativo. Ante dependencias circulares, resolverlas en el área intermedia y verificar todas las restricciones antes de aceptar.
3. Cargar catálogos y geografía, identidades, empresas, contactos, vínculos y módulos. Usar escrituras controladas sin eventos de alta, mensajes ni observadores. En cada lote confirmar solo tras validar. Un reintento de la misma foto debe producir idéntico contenido de negocio. Para una foto distinta usar una carga limpia o aplicar altas, modificaciones **y bajas** verificables. No dar por copiada una fila ignorada por conflicto.
4. Preservar el hash de contraseña compatible sin volver a cifrarlo como texto. Ensayar autenticación con credenciales sintéticas de v2. Resolver incompatibilidades mediante recuperación controlada. Preservar el estado de verificación, invalidar sesiones y recuerdos anteriores y comprobar tokens, enlaces de recuperación, correo y credenciales de integraciones por separado.
5. Traducir Shield por nombre, guardia, modelo e identidad. Comparar permisos efectivos por persona y alcance de empresa. No copiar los IDs de permisos de v2. Verificar acceso nulo por defecto, separación entre afiliados, `administrador_perfil` y `super_admin`, y mantenimiento de permisos al editar un rol.
6. Aplicar únicamente los complementos y decisiones de v3 aprobados. Restablecer cada secuencia atendiendo a su valor máximo y al caso vacío. Ensayar inserciones nuevas sin colisiones, validar restricciones e índices y actualizar estadísticas del destino.

**Transformaciones obligatorias**

- Detectar duplicados por RIF normalizado como en la aplicación, por correo con diferencias de mayúsculas y por claves compuestas. Conservar ceros de teléfonos e identificadores, tildes y texto multibyte. Evitar recortes. No inventar nombres para contactos incompletos.
- Comprobar rango de enteros sin signo, `YEAR` en `ano_fund`, fechas cero, zona horaria, precisión, valores booleanos y estados. Registrar cada conversión de fecha inválida. Mantener el significado de `NULL`, cadena vacía, cero, falso y listas vacías.
- Conservar estructura y orden de listas JSON, claves de texto, campos desconocidos y valores en `customers_country`, recursos, gestión, presencia y `experiences.exp_year`. Comparar los proyectos individualmente. En `empresa_module_status` el subtipo vacío significa el módulo completo. No sustituirlo por nulo.
- Verificar multiplicidad de `contact_empresa`, `chamber_empresa` y `empresa_sector_service` sin suponer una PK artificial. Validar relaciones y cardinalidad por empresa. Separar los duplicados preexistentes de cualquier duplicado generado.

### 4.4 Proyecciones y continuidad del buscador

El código de referencia está en [app/Console/Commands](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/tree/4ded44a/app/Console/Commands). La siguiente tabla describe dependencias y riesgos. No constituye una secuencia para pegar en producción.

| Componente | Preparación exigida |
|---|---|
| `taxonomy:homologate-empresas` | Lee el vínculo de servicios desde `mysql` y equivalencias desde `pgsql`. Usar la misma foto o adaptar la lectura a los datos ya conciliados. Primero simular con `--dry-run`. Solo equivalencias revisadas y sugerencias separadas. Examinar vínculos obsoletos que el proceso aditivo no elimina |
| `empresas:sync-certifications` y `empresas:sync-sustainability` | Ambos leen MySQL y actualizan PostgreSQL. Validar certificaciones múltiples, correspondencia de área y semántica de `sust_status`. Reconciliar eliminaciones que un upsert no cubre |
| `empresas:sync-experiencias` | La implementación vacía dos tablas, reinicia identidades y llama a un Worker. Diseñar carga nueva por versión con referencias estables, prueba de fallo y publicación solo tras completar. No ejecutarla contra el servicio compartido. El comando omite entradas sin descripción y JSON que no reconoce. Contabilizarlos aparte y conservar el original íntegro. Verificar si existen referencias a IDs de proyectos. Usar solo datos y proveedor autorizados |
| Vectores | Confirmar modelo, dimensión y cobertura de servicios, categorías, términos y proyectos. Reutilizar únicamente con texto, modelo y versión coincidentes. Preparar antes del corte lo que sea inmutable. Probar cuotas, fallos y coste antes de incluir cálculo remoto en la ventana |
| `empresas:refresh-completion` | Recalcular tras cargar todos los módulos y vínculos sin cambiar `updated_at`. Incluso `--only-stale` escribe. Comparar diferencias con el cálculo funcional esperado |
| `empresas:build-search-documents` | Ejecutar al final de las proyecciones sobre destino aislado. Lee `status_id=1` y actualiza por ID. Exigir un documento por activa y ninguno huérfano o de inactiva. Invalidar cachés y comprobar visibilidad pública sin fuga de información |

**Después del corte** todos los cambios de negocio se originan en PostgreSQL. Demostrar cómo se propagan a documentos, proyecciones y vectores sin volver a leer el viejo MySQL. Si falta ese mecanismo, preparar actualización por empresa tras confirmar la transacción, con reintentos idempotentes, reconciliación periódica y alertas de retraso. El observador de completitud, por sí solo, no acredita actualización de búsqueda. Verificar el efecto de caché y el plazo de propagación acordado, incluida la retirada de una empresa.

### 4.5 Reversibilidad antes de abrir

Preparar y ensayar un registro duradero de cambios desde el instante de apertura, independiente de las fechas de edición. Incluir altas, modificaciones, eliminaciones, relaciones sin ID, cambios de acceso, referencias de archivos y efectos externos. Registrar orden transaccional, identificador único de operación y estado de aplicación sin exponer campos sensibles en logs. Verificar captura de escrituras fuera del ORM. Probar reanudación tras fallo y reproducción sin duplicados. Acordar qué campos exclusivos de v3 quedan preservados en un archivo protegido ante una vuelta a v2 y cuáles impiden el retorno. Si no se puede acreditar la captura completa y la recuperación, detener la apertura.

## 5. Ensayos y pruebas de aceptación

| Etapa propuesta | Responsables | Salida que permite avanzar |
|---|---|---|
| 30/12–05/01 | Orquestación, propietario, DBA e infraestructura | Autoridad de datos, topología, inventario aprobado, accesos mínimos, copia restaurable y ventana máxima definida |
| 06/01–12/01 | Desarrollo de datos, Laravel y QA | Ensayo sintético desde vacío, repetición e interrupción intencional de lote. Roles, vistas y datos derivados correctos |
| 13/01–19/01 | DBA, operaciones y seguridad | Ensayo representativo autorizado, volumen y tiempos reales, recuperación completa de v2 y reconciliación tras una escritura de v3 en el clon |
| 20/01–26/01 | Cámara, QA y responsables de aplicación y CIRA | Ensayo general con versión congelada, UAT, comparativa de servicio y acta de reversión. Repetir si cambia código, esquema o transformación |
| 27/01–29/01 | Cámara, Esteban y guardia | Decidir GO o aplazamiento con evidencias y responsables de la ventana |
| 30/01/2027 | Solo tras aprobación explícita | Fecha objetivo condicional. Si no se alcanza la preparación, continúa v2 y se propone otra fecha |

**Criterios técnicos para firmar el acta**

- Conciliar conjuntos de claves en ambos sentidos y contenido canónico después de aplicar reglas firmadas. Para relaciones sin PK comparar multiconjuntos, para JSON comparar objetos y orden de listas y para proyecciones usar conteos derivados. La comparación cubre todas las filas. Evitar mostrar valores personales o huellas individuales en el repositorio.
- Cero pérdidas sin justificar, referencias huérfanas, duplicados añadidos, elevaciones de permisos, datos de prueba accesibles o incidencias críticas y altas abiertas. Toda excepción heredada tiene disposición firmada y prueba de que no afecta integridad ni acceso. Verificar distribución por estado, sector, módulo y año además del total.
- Repetir primer guardado, edición concurrente, verificación, recuperación por RIF y correo, controles de origen, descargas PDF/XLS con dos sesiones, contacto principal, experiencia, porcentajes y reportes. Revisar `FirstSaveAtomicityTest`, `FirstSaveModulesTest`, `ExperienceCompletionTest`, `RoleEditorPermissionPreservationTest` y `Sec03AccountRecoveryControlsTest`. Incluir pruebas en navegador y la [matriz de seguridad](../../preuat/E2_MATRIZ_SEGURIDAD_PREPRODUCCION.md).
- Para CIRA ensayar en copia el recorrido real del chat público y el de staging, incluidos acceso a datos correctos, sesiones, votos y respuesta ante fallos. Si se cambia de variante, aplicar [K–N del Issue #2](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-8189329432), controles de 149 casos, pruebas ciegas y verificación de fuentes. La migración del perfil puede avanzar con la versión pública anterior solo si conserva datos vigentes, permisos y comportamiento y se aprueba su compatibilidad.
- El ensayo debe caber en la ventana incluso con contingencia. Definir W como minutos permitidos, R como el peor retorno ensayado y S como reserva acordada. **Hora de abandono = inicio + W − R − S**. Si no se ha completado la validación antes de ese instante, volver con MySQL todavía intacto. Si no cabe una carga completa, probar precarga con posición de inicio consistente y diario ordenado de altas, cambios y bajas hasta la última posición congelada. No basarse solo en `updated_at`. Si no se puede demostrar continuidad, ampliar la ventana o aplazar.

## 6. Guion de la ventana

| Orden | Responsable | Operación y punto de parada |
|---|---|---|
| 1 | Esteban y Cámara | Confirmar [criterios de liberación](../../orquestador/PENDIENTES_CONSOLIDADO_2026-11-11.md), UAT completa, aceptación, cierre de riesgos críticos y altos y autorización exacta. Avisar a afiliados, fijar guardia, ruta de retorno y hora límite |
| 2 | Infraestructura | Congelar versiones, comprobar copia restaurada, certificados, dominio, correo, CAPTCHA, almacenamiento, cachés y secretos de cada entorno. Mantener v3 sin acceso público. Preparar cambio reversible en proxy o enrutamiento y comprobar que el origen antiguo no admite escrituras tardías |
| 3 | Operaciones y DBA | Poner v2 en mantenimiento, cerrar todos los canales de escritura, drenar trabajos y verificar transacciones en curso. Separar registros de CIRA si el chat continúa. Registrar última escritura, foto final y manifiesto de archivos. Si queda un escritor sin controlar, abortar |
| 4 | Datos | Importar la foto final o cerrar el delta ensayado. Rehacer comprobaciones de claves, contenidos, archivos, permisos, secuencias, proyecciones y buscador. Registrar duración real y comparar con la hora límite |
| 5 | QA y Cámara | Validar internamente v3 sin escritura pública con datos de control. Comprobar versión vista desde cada ruta, certificados, aislamiento entre cuentas, informes, correo controlado y destino real del Worker. Si falla algo bloqueante, volver antes de abrir |
| 6 | Esteban y operaciones | Registrar decisión final. Enrutar el sitio al nuevo servicio manteniendo mantenimiento hasta verificar la ruta externa. Invalidar caché necesaria. Habilitar un único escritor, reactivar una sola instancia de tareas y correo, probar una escritura controlada y verificarla de extremo a extremo |
| 7 | Guardia | Registrar primera escritura y su alcance, comprobar errores, colas, conexiones, latencia, nuevas altas y actualización del índice. Comunicar estado y mantener v2 y MySQL preservados y sin escrituras |

### Retorno y estabilización

**Antes de la primera escritura real en v3.** Cerrar v3 y detener sus procesos. Confirmar que no recibió escrituras de negocio ni generó efectos externos pendientes. Restaurar rutas, versión y configuración anteriores de todos los componentes cambiados. Verificar primero v2 y MySQL y después habilitar únicamente sus escritores. Preservar la evidencia de la causa.

**Después de aceptar una escritura.** Bloquear nuevas escrituras, preservar la foto de PostgreSQL, archivos, estado de envíos y registro ordenado de cambios. Priorizar la corrección en el sistema nuevo. Para volver a v2, reproducir en una copia restaurada de MySQL los cambios confirmados desde el corte, incluidas bajas, archivos, vínculos y cambios de acceso. Evitar repetir correos o acciones externas. Conciliar claves y contenido, resolver datos exclusivos de v3 con el propietario y validar la copia antes de cambiar rutas. Si no hay traducción segura, mantener mantenimiento y reparar v3. Nunca reabrir una copia desfasada. Ensayar esta rama antes del GO.

**Vigilancia propuesta.** A los 15 minutos, 1 h, 24 h, 72 h y día 7, comparar contra el ensayo y el servicio anterior la disponibilidad, errores de autenticación y guardado, retraso de colas, tiempos p50/p95, entrega de correo, consultas sin resultado, coherencia perfil–buscador, permisos y copias. Un acceso cruzado, pérdida de datos o escritura simultánea exige contención inmediata. Registrar alerta, responsable y decisión. Mantener el origen restringido durante el plazo aprobado. Verificar que se puede restaurar la nueva producción antes de autorizar la retirada de v2.

## 7. Decisiones para la siguiente reunión

1. Esteban e infraestructura definen alojamiento, capacidad y respaldo externo del PostgreSQL de producción, mecanismo de cambio de rutas y guardia.
2. La Cámara identifica los complementos legítimos de staging y firma reglas de catálogo, contacto principal, cuentas y conservación de históricos.
3. Esteban fija ventana, recuperación esperada, presupuesto y alcance de la siguiente autorización. Se propone comenzar por inventario de solo lectura y un ensayo sintético aislado.
4. El equipo documenta si el Worker y el chat público comparten hoy tablas con staging. Define qué debe cambiar de conexión en la misma ventana para mantener el directorio actualizado. La publicación de TASK-0048 se decide por separado.

**Entregable siguiente, sujeto a encargo.** Importador y comprobador versionados, definición reproducible de PostgreSQL, actas de ensayos, informe de diferencias, UAT y procedimiento de retorno cronometrado. Este plan no implementa herramientas, no crea una orden de despliegue y no modifica la tarea activa.
