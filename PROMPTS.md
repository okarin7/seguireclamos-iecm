# Uso del agente (Antigravity / Codex)

## 1. Prompt inicial (versión 1)

```
Actúa como desarrollador web. Antes de escribir código, propón un plan breve (máximo 6 pasos) y espera mi confirmación.

Necesito una aplicación web estática (HTML, CSS y JavaScript puro, sin frameworks ni claves de API) llamada
"SeguiReclamos IECM". La usará un analista de Recursos Humanos para hacer seguimiento a reclamos de evaluación
de metas y saber cuáles superan el plazo de atención.

Requisitos:
1. Entrada: cargar un CSV con las columnas id, fecha_recepcion, gerencia, trimestre, tipo y fecha_atencion
   (la última puede estar vacía), registrar un reclamo con un formulario y un botón "Usar datos de ejemplo".
2. Parámetros: fecha de corte y plazo en días hábiles (por defecto, 5). Excluir sábados, domingos y una lista de feriados.
3. Acción: botón "Analizar plazos".
4. Resultado: indicadores (total, abiertos, vencidos y % atendidos en plazo), tabla con los días hábiles usados y el estado
   (Vencido, En plazo, Atendido en plazo, Atendido fuera de plazo), filtros por estado y gerencia,
   y un gráfico simple por gerencia.
5. Validación: mensajes claros si el archivo está vacío, faltan columnas o hay fechas con un formato distinto de AAAA-MM-DD.
6. Crea data/reclamos_ejemplo.csv con 20 registros ficticios (sin nombres ni datos personales) y un README.md
   que explique cómo ejecutar la aplicación.
```

## 2. Prompt de mejora (versión 2)

Lo que observé en la versión 1: la tabla solo indicaba si un reclamo estaba "Vencido" o "En plazo". Los reclamos a punto
de vencer aparecían como "En plazo" y no se distinguían del resto. Además, si una fila del CSV tenía un error, se rechazaba todo el archivo.

```
Revisé la versión 1 y encontré dos problemas:
(a) no avisa cuáles reclamos están a punto de vencer;
(b) si una fila tiene un error, se rechaza todo el CSV.

Haz esta mejora:
1. Agrega el estado "Por vencer" cuando los días hábiles restantes sean menores o iguales a un umbral configurable (por defecto, 2),
   con su indicador y un color ámbar.
2. Agrega un panel "Priorizar hoy" que muestre primero los vencidos y luego los que están por vencer, con los días de atraso o los días que quedan.
3. Ordena la tabla por urgencia y agrega el botón "Exportar vista (CSV)" para exportar lo que se ve con los filtros aplicados.
4. Valida cada fila por separado: procesa las válidas y muestra una tabla "Filas rechazadas"
   con el número de fila y el motivo (ID vacío o duplicado, fecha inválida, atención anterior a la recepción, tipo no permitido,
   recepción posterior al corte).
5. Valida que el umbral sea menor que el plazo.
No cambies las columnas del CSV. Actualiza el README y agrega pruebas en tests/pruebas.test.js.
```

## 3. Qué cambió
| Versión 1 | Versión 2 |
|---|---|
| Estados: Vencido / En plazo / Atendido | Se añade **Por vencer** (umbral configurable) |
| Sin priorización | Panel **Priorizar hoy** ordenado por urgencia |
| Un error de fila rechaza todo el CSV | Validación **por fila**, con el motivo de cada rechazo |
| Sin exportación | **Exportar vista (CSV)** según los filtros aplicados |
