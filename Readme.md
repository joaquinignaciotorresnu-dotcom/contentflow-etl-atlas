# ContentFlow – Pipeline ETL en MongoDB Atlas, Apache NiFi y Atlas Charts

Pipeline de procesamiento analítico para la plataforma **ContentFlow**, construido sobre **MongoDB Atlas (Tier M0)**, **MongoDB Compass / `mongosh`**, **Apache NiFi**, **Docker** y **MongoDB Atlas Charts**.

## Arquitectura y bases de datos

- **`contentflow` (capa origen / limpia):** almacena las colecciones base (`publicaciones`, `usuarios`, `comentarios`, `campanas`, `reacciones`) y la colección depurada `reacciones_limpias` (4.800 documentos tras deduplicación en NiFi).
- **`contentflow_analitica` (capa analítica):** almacena las colecciones transformadas consumidas por Atlas Charts:
  - `interacciones_publicacion` (600 documentos).
  - `actividad_usuario` (300 documentos).
  - `cumplimiento_campanas` (12 documentos).

## Transformaciones obligatorias (T1–T6)

| ID | Transformación | Implementación |
| :--- | :--- | :--- |
| **T1** | Eliminar reacciones duplicadas | Flujo en **Apache NiFi** (`reacciones` -> `reacciones_limpias`). |
| **T2** | Excluir comentarios vacíos | Filtrado en `actualizar.js` descartando comentarios nulos, inexistentes o en blanco. |
| **T3** | Normalizar el país | Limpieza de espacios y capitalización de texto en `actividad_usuario`. |
| **T4** | Convertir fechas de texto a fecha | Conversión de `fecha_publicacion` a tipo `Date` y extracción de `hora` (`0–23`). |
| **T5** | Cruzar colecciones | Relación entre publicaciones, reacciones limpias, comentarios, usuarios y campañas. |
| **T6** | Calcular métricas y estados | Totales de interacciones, `segmento` (`Alto`, `Medio`, `Bajo`, `Inactivo`), porcentajes de cumplimiento y `estado` (`Cumplida`, `Parcial`, `No cumplida`). |

> Nota técnica: debido a límites de red y tiempos de espera en clústeres **MongoDB Atlas M0**, las transformaciones **T2–T6** se ejecutan en `actualizar.js` mediante mapas en memoria y reemplazo idempotente (`deleteMany` + `insertMany`) sobre `contentflow_analitica`.

## Dashboard en Atlas Charts (`ContentFlow – Panel de interacción`)

- **KPIs:** total de interacciones (`K1`), promedio de interacciones por publicación (`K2`), usuarios activos en segmentos `Alto` y `Medio` (`K3`), y campañas en estado `Cumplida` (`K4`).
- **Visualizaciones:** interacciones por categoría (`V1`), distribución de publicaciones por tipo (`V2`), actividad por hora del día (`V3`), usuarios por segmento y país (`V4`), y cumplimiento de reacciones vs. comentarios por campaña (`V5`).
- **Interactividad y refresco:** filtro por `categoria` en los gráficos de publicaciones y actualización automática sujeta a los límites del tier M0 (sin refresco manual en plan gratuito).

## Ejecución

1. Carga inicial de datos y configuración de servicios (`docker-compose.yml` / scripts de carga).
2. Ejecución del flujo de **Apache NiFi** para generar `contentflow.reacciones_limpias`.
3. Ejecución de `actualizar.js` en `mongosh` (o shell integrado de MongoDB Compass) para poblar `contentflow_analitica`.
4. Visualización y validación en **Atlas Charts** sobre el dashboard **ContentFlow – Panel de interacción**.

> No se incluyen contraseñas ni cadenas de conexión `mongodb+srv://` con credenciales en este repositorio.