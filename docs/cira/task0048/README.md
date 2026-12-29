# TASK-0048 · CIRA: intención, evidencia por requisito, fuentes de la Cámara y respuesta progresiva

Estado al 29/12/2026: **candidato probado en aislamiento, también con el modelo real**, en copias temporales autorizadas por el propietario y con
empresas y documentos inventados. Faltan la comparación a ciegas con evaluadores y las decisiones que se indican abajo. No se ha cambiado staging, n8n compartido, el Worker compartido, las fuentes ni producción.

## Qué hay aquí

| Documento | Contenido |
|---|---|
| [ARQUITECTURA.md](ARQUITECTURA.md) | Recorrido de una consulta y de una sincronización, con diagramas |
| [CONTRATOS.md](CONTRATOS.md) | Formatos que intercambian los bloques |
| [FUENTES_Y_PERMISOS.md](FUENTES_Y_PERMISOS.md) | Qué puede leer y citar CIRA, y quién lo decide |
| [RESULTADOS.md](RESULTADOS.md) | Pruebas, antes y después, coste, cobertura, límites, riesgos y reversión |
| [DEMO.md](DEMO.md) | Conversación de siete turnos con datos inventados |
| [referencias/manifiesto.json](referencias/manifiesto.json) | Versiones congeladas al empezar |
| `casos/` | Lote reservado (66 casos, 72 turnos) y documentos sintéticos, fijados antes de escribir el candidato; segundo lote (25 casos, 29 turnos), fijado antes de corregir; casos críticos |

El código está en tres lugares:

| Pieza | Rama | Commit |
|---|---|---|
| Flujo candidato, página y pruebas | `fix/sec-01-r4-01-role-editor-preserve`, esta carpeta | El de esta entrega |
| Conector web y panel (Laravel) | `feat/t48-conector-web`, desde `4ded44a` | `a5bcc47` |
| Consulta de fuentes y votos (Worker) | `feat/t48-conocimiento`, desde `86d8a46` | `05d299a` |

## Estado por criterio

PASS: comprobado en aislamiento. PARCIAL: comprobado salvo lo indicado. BLOQUEADO: necesita una autorización que no tenemos.

| Criterio | Estado | Evidencia |
|---|---|---|
| Caso 39962: 12 del sector, 9 privadas, 0 internacionales o activas acreditadas | PASS | Mismo resultado con cadena, lista, dato ausente, nulo o mal formado |
| Ningún requisito se pierde sin aviso; exclusiones y «solo» se respetan | PASS | `pruebas/candidato.mjs`, 101/101; críticos con el modelo real, 54/54 |
| Texto, cifras y tarjetas salen del mismo dictamen | PASS | `candidato.mjs`, `n8n_real.mjs` |
| Regresión de 149 casos | PASS con interpretaciones grabadas | Referencia 147, candidato 147, sin regresiones. N-08 y N-14 fallan en ambos |
| Regresión de 149 casos con el modelo real | PASS en interpretación | A acierta 176 de 179 turnos comprobables; la referencia, 175. No mide si las empresas son las correctas: el directorio de prueba es inventado |
| Respuesta progresiva real, misma respuesta que la entrada JSON | PASS | n8n 2.30.4 local y navegador, 14/14 en A y en B |
| Tiempos de respuesta con el modelo real | NO CUMPLE el objetivo | Primer contenido 4,7 s (objetivo 0,3–0,9) y final 5,6 s (objetivo 2–5), medianas de A en el lote reservado |
| Voto inmediato, registro demorado, números repetidos y turno siguiente | PASS | `n8n_real.mjs`, `cliente.mjs` y prueba del Worker |
| Permisos del módulo de evaluación | PASS | `CiraEvaluationModuleTest`, con datos desechables |
| Conector web incremental con panel, comando y programación | PASS con sitio inventado | Laravel 925 pruebas; no se ha recorrido el sitio de la Cámara |
| Prueba causal: página nueva, edición, retirada, misma sesión | PASS | `cadena.mjs`, 7/7, con conector, base, consulta y flujo reales |
| Recuperación del fragmento correcto | PARCIAL | 34 de 36 preguntas del lote reservado, sobre documentos sintéticos |
| Lote reservado completo (66 casos, 72 turnos), modelo real | PARCIAL | Primera corrida, sin ajustes: referencia 25, A 57, B 56. Versión final: A 68, B 68. Tras la primera corrida el lote ya no es ciego |
| Casos críticos repetidos tres veces, seis chats a la vez | PASS | A 27/27, B 27/27, 54 turnos sin fallos de respuesta |
| Comparación a ciegas de A y B | BLOQUEADO | Necesita evaluadores |
| Autorización editorial para citar la web oficial | BLOQUEADO | Decisión de la Cámara. Ver FUENTES_Y_PERMISOS |

## Decisión A/B

Recomendación: **A**. Una sola lectura del modelo; las cifras, los nombres y las conclusiones los escribe el flujo a partir de la evidencia.

B añade una segunda lectura solo cuando los fragmentos recibidos no bastan, y vuelve a A si falla o no aporta respaldo. Con el modelo real acertó lo
mismo que A, tardó más y consumió más. Resuelve algún caso de recuperación que A no resuelve (G-12), pero no compensa. Conviene reconsiderarla cuando
el conjunto de documentos sea grande. La comparación a ciegas con personas puede cambiar esta recomendación.

## Cómo reproducirlo

La exportación de CIRA Test, las direcciones y las grabaciones viven fuera del repositorio. `REF` es esa exportación.

```bash
node construir_t48.mjs REF cand_A.json --variante=A      # se detiene si REF no es la referencia congelada
node construir_t48.mjs REF cand_B.json --variante=B
node pruebas/reproduccion.mjs REF                         # fallos de la referencia; repetir con cand_A.json
node pruebas/candidato.mjs cand_A.json cand_B.json        # 101 casos
node pruebas/cliente.mjs                                  # 17 casos del cliente del chat
node pruebas/demo.mjs cand_A.json DEMO.md
node banco/n8n_real.mjs http://127.0.0.1:PUERTO REF CARPETA A INDEX_HTML   # n8n 2.30.4 local
CONECTOR='…' node pruebas/cadena.mjs REPO_WORKER POSTGRES_LOCAL cand_A.json
```

Con el modelo real, y solo con autorización para crear las copias: `banco/nube.mjs crear`, `pruebas/en_vivo.mjs`, `pruebas/calificar.mjs`, `pruebas/intencion.mjs` y
`banco/nube.mjs borrar`. Las direcciones y claves quedan fuera del repositorio.

En el Worker: `node scripts/probar-t48.mjs REPO_LARAVEL casos/documentos_sinteticos.json POSTGRES_LOCAL`.
En Laravel: `php artisan test --filter='CiraSitioWeb|CiraEvaluationModule|CiraFuente'`.
Las pruebas con base de datos solo aceptan una base local desechable.
