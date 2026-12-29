# TASK-0048 · CIRA: intención, evidencia por requisito, fuentes de la Cámara y respuesta progresiva

Estado al 29/12/2026: **candidato probado en aislamiento con modelo simulado**. Falta la medición con el modelo real, que requiere autorización.
No se ha cambiado staging, n8n compartido, el Worker compartido, las fuentes ni producción.

## Qué hay aquí

| Documento | Contenido |
|---|---|
| [ARQUITECTURA.md](ARQUITECTURA.md) | Recorrido de una consulta y de una sincronización, con diagramas |
| [CONTRATOS.md](CONTRATOS.md) | Formatos que intercambian los bloques |
| [FUENTES_Y_PERMISOS.md](FUENTES_Y_PERMISOS.md) | Qué puede leer y citar CIRA, y quién lo decide |
| [RESULTADOS.md](RESULTADOS.md) | Pruebas, antes y después, coste, cobertura, límites, riesgos y reversión |
| [DEMO.md](DEMO.md) | Conversación de siete turnos con datos inventados |
| [referencias/manifiesto.json](referencias/manifiesto.json) | Versiones congeladas al empezar |
| `casos/` | Lote reservado (66 casos, 72 turnos) y documentos sintéticos, fijados antes de escribir el candidato |

El código está en tres lugares:

| Pieza | Rama | Commit |
|---|---|---|
| Flujo candidato, página y pruebas | `fix/sec-01-r4-01-role-editor-preserve`, esta carpeta | El de esta entrega |
| Conector web y panel (Laravel) | `feat/t48-conector-web`, desde `4ded44a` | `a5bcc47` |
| Consulta de fuentes y votos (Worker) | `feat/t48-conocimiento`, desde `86d8a46` | `72f2e89` |

## Estado por criterio

PASS: comprobado en aislamiento. PARCIAL: comprobado salvo lo indicado. BLOQUEADO: necesita una autorización que no tenemos.

| Criterio | Estado | Evidencia |
|---|---|---|
| Caso 39962: 12 del sector, 9 privadas, 0 internacionales o activas acreditadas | PASS | Mismo resultado con cadena, lista, dato ausente, nulo o mal formado |
| Ningún requisito se pierde sin aviso; exclusiones y «solo» se respetan | PASS | `pruebas/candidato.mjs`, 60/60 |
| Texto, cifras y tarjetas salen del mismo dictamen | PASS | `candidato.mjs`, `n8n_real.mjs` |
| Regresión de 149 casos | PASS con interpretaciones grabadas | Referencia 147, candidato 147, sin regresiones. N-08 y N-14 fallan en ambos |
| Regresión de 149 casos con el modelo real y las instrucciones nuevas | BLOQUEADO | Necesita copia aislada en n8n |
| Respuesta progresiva real, misma respuesta que la entrada JSON | PASS | n8n 2.30.4 local y navegador, 14/14 en A y en B |
| Tiempos de respuesta con el modelo real | BLOQUEADO | Los tiempos locales usan un modelo simulado |
| Voto inmediato, registro demorado, números repetidos y turno siguiente | PASS | `n8n_real.mjs`, `cliente.mjs` y prueba del Worker |
| Permisos del módulo de evaluación | PASS | `CiraEvaluationModuleTest`, con datos desechables |
| Conector web incremental con panel, comando y programación | PASS con sitio inventado | Laravel 925 pruebas; no se ha recorrido el sitio de la Cámara |
| Prueba causal: página nueva, edición, retirada, misma sesión | PASS | `cadena.mjs`, 7/7, con conector, base, consulta y flujo reales |
| Recuperación del fragmento correcto | PARCIAL | 34 de 36 preguntas del lote reservado, sobre documentos sintéticos |
| Lote reservado completo (66 casos) | BLOQUEADO | Necesita el modelo real |
| Comparación a ciegas de A y B | BLOQUEADO | Necesita el modelo real y evaluadores |
| Autorización editorial para citar la web oficial | BLOQUEADO | Decisión de la Cámara. Ver FUENTES_Y_PERMISOS |

## Decisión A/B

Recomendación provisional: **A**. Una sola lectura del modelo; las cifras, los nombres y las conclusiones los escribe el flujo a partir de la evidencia.

B añade una segunda lectura solo cuando los fragmentos recibidos no bastan, y vuelve a A si falla o no aporta respaldo. Funciona en las
pruebas, pero suma una llamada al modelo y todavía no hay una medición que demuestre que responde mejor. La decisión final depende de la
comparación con el modelo real.

## Cómo reproducirlo

La exportación de CIRA Test, las direcciones y las grabaciones viven fuera del repositorio. `REF` es esa exportación.

```bash
node construir_t48.mjs REF cand_A.json --variante=A      # se detiene si REF no es la referencia congelada
node construir_t48.mjs REF cand_B.json --variante=B
node pruebas/reproduccion.mjs REF                         # fallos de la referencia; repetir con cand_A.json
node pruebas/candidato.mjs cand_A.json cand_B.json        # 60 casos
node pruebas/cliente.mjs                                  # 17 casos del cliente del chat
node pruebas/demo.mjs cand_A.json DEMO.md
node banco/n8n_real.mjs http://127.0.0.1:PUERTO REF CARPETA A INDEX_HTML   # n8n 2.30.4 local
CONECTOR='…' node pruebas/cadena.mjs REPO_WORKER POSTGRES_LOCAL cand_A.json
```

En el Worker: `node scripts/probar-t48.mjs REPO_LARAVEL casos/documentos_sinteticos.json POSTGRES_LOCAL`.
En Laravel: `php artisan test --filter='CiraSitioWeb|CiraEvaluationModule|CiraFuente'`.
Las pruebas con base de datos solo aceptan una base local desechable.
