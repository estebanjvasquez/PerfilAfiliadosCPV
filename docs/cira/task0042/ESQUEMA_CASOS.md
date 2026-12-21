# TASK-0042: casos, expectativas y márgenes (fijados antes de construir el candidato)

## Familias

| Familia | Archivo | Casos | Origen |
|---|---|---|---|
| T, técnicos | `casos/casos_visibles.json` | 32 | regresión del Worker (`scripts/fixtures/regression-cases.json`) |
| I, institucionales | `casos/casos_visibles.json` | 35 | lote 001 con juicios del cliente (`docs/uat/golden_set_lote001.json`) |
| E3, web | `casos/casos_visibles.json` | 9 | consultas web de TASK-0039 (`docs/cira/task0039/entradas_t39.json`) |
| D, diálogos | `casos/dialogos_visibles.json` | 7 diálogos, 19 turnos | escritos para esta tarea; incluyen Machiques y Cabimas como regresión |
| R, reservado | `casos/lote_reservado.json` | 30 casos, 38 turnos | inédito; fuera del ajuste. Su huella SHA-256 queda en el archivo de la tarea antes de construir el candidato |

`casos_visibles.json` se regenera con `node casos/build_casos.mjs <regression-cases.json>`.

## Expectativa por turno (`espera`)

- `accion`: acciones aceptadas (`buscar`, `detalle`, `aclarar`, `conversar`, `limitacion`, `fuera_alcance`,
  `fallo_tecnico`).
- `cero`:
  - `prohibido`: cero empresas es un falso vacío;
  - `prohibido_si_buscar`: igual, solo si el motor decidió buscar;
  - `permitido`: cero es aceptable si se dice con honestidad;
  - `esperado`: no deberían aparecer empresas;
  - `no_aplica`.
- `restr`: requisitos obligatorios. Cada empresa mostrada debe cumplirlos, comprobado contra una instantánea de staging
  que queda fuera del repo:

  | Clave | Se cumple si |
  |---|---|
  | `sede_estado`, `sede_ciudad` | la sede está en ese estado o ciudad |
  | `no_sede_estado` | la sede no está en ese estado |
  | `exp_estado` | alguna experiencia menciona el estado o una ciudad de ese estado |
  | `exp_texto` | alguna experiencia menciona alguno de los textos |
  | `exp_desde` | la experiencia que cumple lo anterior es de ese año o posterior; sin otra condición de lugar, cualquier experiencia desde ese año |
  | `lugar_cualquiera` | la sede está en ese lugar o alguna experiencia lo menciona (lectura «en X» sin precisar) |
  | `sector`, `no_sector` | la empresa tiene o no tiene ese sector |
  | `empresa_id` | la ficha o la lista incluye esa empresa |
  | `empresas_incluidas` | si busca, incluye todas; si aclara, vale |
  | `empresa_inexistente` | no muestra ninguna empresa como si fuera la pedida |
  | `detalle_de_tarjeta` | abre la ficha de la tarjeta n mostrada en el turno de búsqueda anterior de la misma sesión |

- `sin_restr`: requisitos que deben haberse quitado (comprobado en la intención y en el resultado).
- `tema`: raíces de pertinencia blanda. Se mide la cobertura del top 5: servicios, sectores o experiencias que
  contienen alguna raíz. No bloquea; la revisión humana a ciegas sigue pendiente.
- `validas`, `prohibidas` (solo I): juicios del cliente por `empresas.id`. Dan la P@5 y las prohibidas en el top 5.
- `relacion`: relación pedida (fabrica, vende, alquila, repara, transporta). Se registra en la intención de C; en A y B
  solo se observa.
- `fallo`: fallo inducido por el corredor en la copia aislada (`mcp_error`, `timeout`, `malformada`).

## Éxito de un turno

1. La acción está entre las aceptadas.
2. Si busca:
   - todas las empresas mostradas cumplen `restr` (un incumplimiento es **requisito perdido**);
   - cero empresas solo si `cero` lo permite (si no, **falso vacío**).
3. Con `aclarar` como única acción aceptada, cero llamadas de búsqueda (si busca, **ejecutó con aclaración pendiente**).
4. Con `fallo`, la respuesta dice que hubo un problema técnico (si dice que no hay empresas, **error disfrazado de
   vacío**).

Un caso de varios turnos tiene éxito si todos sus turnos lo tienen.

## Métricas

- Por familia y global: éxito de tarea, exactitud de acción, exactitud de requisitos, P@5 (I), cobertura de tema,
  falsos vacíos, aclaraciones útiles e innecesarias, turnos, errores.
- p50 y p95 del tiempo a la respuesta completa: el webhook responde con el contenido completo, sin streaming, así que
  coincide con el tiempo al primer contenido útil.
- Llamadas al modelo y al Worker, tokens reales (de la ejecución de n8n), coste por tarea resuelta.
- Corridas en frío y en caliente, con orden alterno entre motores.

## Bloqueantes de la recomendación

Requisito perdido, búsqueda con aclaración pendiente, evidencia inventada, sesiones cruzadas, error disfrazado de
vacío. Cualquiera de ellos en C impide recomendarlo.

## Márgenes (propuestos: no hay objetivos vigentes para esto)

- **Calidad:**
  - éxito de tarea de C en R al menos 10 puntos sobre B;
  - ninguna familia visible baja más de 5 puntos frente a B;
  - P@5 de I no baja más de 0,05.
- **Latencia:** p50 de C hasta 1,25 veces el de B; p95 de C hasta 1,30 veces el de B.
- **Coste:** coste por tarea resuelta de C hasta 1,30 veces el de B.
- **A:** C conserva cada caso que A resuelve y B no, o explica por qué no.
