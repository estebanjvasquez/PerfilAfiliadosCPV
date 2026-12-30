# TASK-0048 · CIRA: intención, evidencia por requisito, fuentes de la Cámara y respuesta progresiva

Estado al 30/12/2026: **variante H, lista para revisión. No se pide despliegue.** Acierta más que K2 y responde antes en el conjunto de las pruebas, con el modelo
real y en copias temporales autorizadas por el propietario. Falta la evaluación a ciegas con personas. No se ha cambiado staging, el n8n compartido, el Worker compartido, las
fuentes ni producción.

## Documentos

| Documento | Contenido |
|---|---|
| [RESULTADOS.md](RESULTADOS.md) | Matriz de H frente a K2, casos ganados y perdidos, tiempos, fallos, consumo, límites y reversión |
| [ARQUITECTURA.md](ARQUITECTURA.md) | Recorrido de una consulta y de una sincronización, y variantes descartadas |
| [CONTRATOS.md](CONTRATOS.md) | Formatos que intercambian los bloques |
| [FUENTES_Y_PERMISOS.md](FUENTES_Y_PERMISOS.md) | Qué puede leer y citar CIRA, y quién lo decide |
| [DEMO.md](DEMO.md) | Conversación de siete turnos con datos inventados |
| [referencias/manifiesto.json](referencias/manifiesto.json) | Versiones congeladas al empezar |
| [fuentes/camara_oficial.json](fuentes/camara_oficial.json) | Borrador de la fuente sobre la Cámara, tomado de su web. Cargado en staging como borrador; sin aprobar |
| `casos/` | Lote reservado (66 casos, 72 turnos), segundo lote (25 casos, 29 turnos), casos críticos y documentos inventados |

El código está en tres lugares:

| Pieza | Rama | Commit |
|---|---|---|
| Flujo candidato, página y pruebas | `fix/sec-01-r4-01-role-editor-preserve`, esta carpeta | posterior a `457b069`, ver «Cambios posteriores a la entrega» (medido frente a K2: `07e8721`) |
| Conector web y panel (Laravel) | `feat/t48-conector-web`, desde `4ded44a` | `a5bcc47` |
| Consulta de fuentes y votos (Worker) | `feat/t48-conocimiento`, desde `86d8a46` | `813cb21` |

## Estado por criterio

PASS: comprobado en aislamiento. PARCIAL: comprobado salvo lo indicado. PENDIENTE: depende de personas o de una autorización.

| Criterio | Estado | Evidencia |
|---|---|---|
| K · Igualar o superar a K2 en aciertos, por familia | PASS en las familias con casos suficientes | [Matriz](RESULTADOS.md#matriz-comparativa) |
| K · Igualar o superar a K2 en tiempo, por familia | PASS en búsqueda, documentos, mixtas, fuera de alcance y seguimiento. INCONCLUSO en orientación y primera consulta en frío: pocos casos | [Por tipo de pregunta](RESULTADOS.md#por-tipo-de-pregunta) |
| L · G-45, G-54, G-63 y G-66 | PASS | Sin pérdidas en todas las vueltas |
| N · Evaluación a ciegas con personas | PENDIENTE | Página preparada; necesita evaluadores |
| R1.1 · Ningún hecho falso antes del primer evento, en los dos transportes | PASS | `pruebas/respaldo.mjs` |
| R1.2 · Tiempos por recorrido, evento y contenido útil por separado | PASS como medición | RESULTADOS |
| R1.3 · Casos pendientes, evaluador, cadena y regresiones sobre la versión final | PASS | RESULTADOS |
| Primer contenido en 0,3–0,9 s, objetivo inicial | NO CUMPLE | Unos 3,5 s cuando interviene el modelo |
| Regresión con el directorio real, 149 casos | PASS: empate con K2 en aciertos y H más rápida | Resultados con nombres, fuera del repositorio |
| Voto inmediato, registro demorado y turno siguiente | PASS | `banco/n8n_real.mjs`, `pruebas/cliente.mjs` y prueba del Worker |
| Conector web, panel y programación | PASS con sitio inventado | No se ha recorrido el sitio de la Cámara |
| Autorización editorial para citar la web oficial | PENDIENTE | Decisión de la Cámara. Ver FUENTES_Y_PERMISOS |

## Cómo reproducirlo

La exportación de CIRA Test, las direcciones y las grabaciones viven fuera del repositorio. `REF` es esa exportación.

```bash
node construir_t48.mjs REF cand_H.json --variante=H      # se detiene si REF no es la referencia congelada
node construir_t48.mjs REF cand_A.json --variante=A      # algunas pruebas comparan las dos formas de leer
node pruebas/candidato.mjs cand_A.json cand_H.json
node pruebas/dialogos.mjs cand_H.json cand_H.json        # con las salidas que dio el modelo real
node pruebas/respaldo.mjs cand_H.json cand_A.json        # R1.1
node pruebas/cliente.mjs
node pruebas/calificar_prueba.mjs                        # el evaluador
node banco/n8n_real.mjs http://127.0.0.1:PUERTO REF CARPETA H INDEX_HTML   # n8n 2.30.4 local
CONECTOR='…' node pruebas/cadena.mjs REPO_WORKER POSTGRES_LOCAL cand_H.json
```

Con el modelo real, y solo con autorización para crear las copias:

```bash
node banco/nube.mjs crear                                # copias de K2 y de H, tablas y Worker de prueba
node pruebas/en_vivo.mjs …                                 # parejas alternadas
node banco/navegador.mjs …                               # lo mismo, en la página
node pruebas/calificar.mjs CORRIDA --casos=…
node pruebas/comparar.mjs CORRIDA --casos=… --salida=INFORME.md
node pruebas/revision_ciega.mjs CORRIDA PAGINA CLAVE     # para evaluadores
node pruebas/revision_en_linea.mjs PAGINA SALIDA CLAVE   # la misma página, para publicarla en línea
node banco/nube.mjs borrar
```

En el Worker: `node scripts/probar-t48.mjs REPO_LARAVEL casos/documentos_sinteticos.json POSTGRES_LOCAL`.
En Laravel: `php artisan test --filter='CiraSitioWeb|CiraEvaluationModule|CiraFuente'`.
Las pruebas con base de datos solo aceptan una base local desechable.
