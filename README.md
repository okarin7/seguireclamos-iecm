# SeguiReclamos IECM

Aplicación web estática (**HTML, CSS y JavaScript puro**, sin frameworks ni claves de API) diseñada para que analistas de Recursos Humanos hagan seguimiento a los plazos de atención de reclamos de evaluación de metas (IECM).

## Funcionalidades

- **Múltiples formas de entrada**:
  - Carga de archivos CSV (arrastrar y soltar o selector de archivo) manteniendo exactamente las columnas `id,fecha_recepcion,gerencia,trimestre,tipo,fecha_atencion`.
  - Registro manual de reclamos mediante formulario.
  - Botón **Usar datos de ejemplo** con 20 registros ficticios (sin nombres ni datos personales) listos para probar.
- **Parámetros configurables**:
  - **Fecha de corte** (`AAAA-MM-DD`).
  - **Plazo en días hábiles** (por defecto, `5`).
  - **Umbral "Por vencer"** en días hábiles restantes (por defecto, `2`), con validación estricta de que sea menor que el plazo.
  - **Lista de feriados** (`AAAA-MM-DD`), excluyendo automáticamente sábados, domingos y feriados.
- **Indicadores y priorización**:
  - Indicadores principales: **Total válidos**, **Abiertos**, **Vencidos**, **Por vencer** (en ámbar) y **% Atendidos en plazo**.
  - Panel **Priorizar hoy** ordenado primero por reclamos **Vencidos** (mayor atraso) y luego **Por vencer** (menor margen restante).
  - **Gráfico por gerencia** con distribución de estados.
- **Tabla ordenada por urgencia y exportación**:
  - Filtros por **estado**, **gerencia** y búsqueda rápida.
  - Botón **Exportar vista (CSV)** que descarga únicamente los registros visibles según los filtros activos.
- **Validación fila por fila**:
  - Valida archivo vacío y columnas faltantes a nivel general.
  - Procesa todas las filas válidas y separa los errores en la tabla **Filas rechazadas** indicando el número de fila y el motivo (ID vacío o duplicado, fecha inválida, atención anterior a la recepción, tipo no permitido, recepción posterior a la fecha de corte).

## Estructura del proyecto

```text
seguireclamos-iecm/
├── index.html                  # Interfaz principal
├── styles.css                  # Estilos y sistema visual
├── js/
│   ├── logic.js                # Lógica pura de cálculo, validación, ordenamiento y CSV
│   ├── sample-data.js          # Respaldo de datos de ejemplo y feriados por defecto
│   └── app.js                  # Controlador de interfaz y eventos del DOM
├── data/
│   └── reclamos_ejemplo.csv    # 20 registros ficticios sin datos personales
├── tests/
│   └── pruebas.test.js         # Pruebas automatizadas (Node.js)
├── PROMPTS.md                  # Historial de prompts y evolución (v1 -> v2)
└── README.md
```

## Formato del archivo CSV

El CSV de entrada debe incluir exactamente las siguientes 6 columnas:

| Columna | Obligatoria | Formato / Valores |
| --- | --- | --- |
| `id` | Sí | Identificador único del reclamo (ej. `REC-2026-001`) |
| `fecha_recepcion` | Sí | `AAAA-MM-DD` (no puede ser posterior a la fecha de corte) |
| `gerencia` | Sí | Nombre de la unidad orgánica o gerencia |
| `trimestre` | Sí | Periodo evaluado (ej. `2026-T1`) |
| `tipo` | Sí | Uno de los tipos permitidos indicados abajo |
| `fecha_atencion` | No | `AAAA-MM-DD` o vacío si el reclamo sigue abierto (`>= fecha_recepcion`) |

**Tipos de reclamo permitidos:**
- `Cálculo de cumplimiento`
- `Asignación de meta`
- `Ponderación`
- `Evidencia no valorada`
- `Recalificación`

## Reglas de cálculo de días hábiles y estados

- Se cuentan los días hábiles transcurridos desde el día siguiente a `fecha_recepcion` hasta `fecha_atencion` (si está cerrado) o hasta la `fecha_corte` (si está abierto), excluyendo sábados, domingos y los feriados configurados.
- **Estados posibles**:
  - **Vencido**: reclamo abierto con `días hábiles usados > plazo`.
  - **Por vencer**: reclamo abierto dentro del plazo con `días restantes <= umbral` (resaltado en ámbar).
  - **En plazo**: reclamo abierto con `días restantes > umbral`.
  - **Atendido en plazo**: reclamo cerrado con `días hábiles usados <= plazo`.
  - **Atendido fuera de plazo**: reclamo cerrado con `días hábiles usados > plazo`.

> **Nota sobre los datos de ejemplo:** `data/reclamos_ejemplo.csv` está calibrado para la fecha de corte `2026-04-15`, plazo `5`, umbral `2` y los 16 feriados nacionales del Perú de 2026 (incluyendo Jueves Santo `2026-04-02` y Viernes Santo `2026-04-03`).

## Feriados nacionales del Perú incluidos

La aplicación precarga automáticamente los **16 feriados nacionales oficiales del Perú** para el año de la fecha de corte (y permite recargarlos para cualquier año con el botón **Cargar feriados de Perú**, incluyendo el cálculo automático de Jueves Santo y Viernes Santo):

| Fecha (2026) | Feriado nacional |
| --- | --- |
| `2026-01-01` | Año Nuevo |
| `2026-04-02` | Jueves Santo |
| `2026-04-03` | Viernes Santo |
| `2026-05-01` | Día del Trabajo |
| `2026-06-07` | Batalla de Arica y Día de la Bandera |
| `2026-06-29` | Día de San Pedro y San Pablo |
| `2026-07-23` | Día de la Fuerza Aérea del Perú |
| `2026-07-28` | Fiestas Patrias |
| `2026-07-29` | Fiestas Patrias |
| `2026-08-06` | Batalla de Junín |
| `2026-08-30` | Santa Rosa de Lima |
| `2026-10-08` | Combate de Angamos |
| `2026-11-01` | Día de Todos los Santos |
| `2026-12-08` | Inmaculada Concepción |
| `2026-12-09` | Batalla de Ayacucho |
| `2026-12-25` | Navidad |

## Cómo ejecutar la aplicación

No requiere instalación ni compilación. Puedes elegir cualquiera de estas opciones:

### Opción 1: Abrir directamente en el navegador
Abre el archivo `index.html` con doble clic en Chrome, Edge, Firefox o Safari.

### Opción 2: Servir localmente (recomendado)
Desde la carpeta del proyecto:

```bash
python3 -m http.server 8000
```

Luego abre `http://localhost:8000` en tu navegador.

## Cómo ejecutar las pruebas

Las pruebas utilizan el ejecutor integrado de Node.js (Node 18+), sin dependencias externas:

```bash
node --test tests/pruebas.test.js
```