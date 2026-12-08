(function (root) {
  'use strict';

  const FECHA_CORTE_EJEMPLO = '2026-04-15';
  const FERIADOS_POR_DEFECTO = [
    '2026-01-01', // Año Nuevo
    '2026-04-02', // Jueves Santo
    '2026-04-03', // Viernes Santo
    '2026-05-01', // Día del Trabajo
    '2026-06-07', // Batalla de Arica y Día de la Bandera
    '2026-06-29', // Día de San Pedro y San Pablo
    '2026-07-23', // Día de la Fuerza Aérea del Perú
    '2026-07-28', // Fiestas Patrias
    '2026-07-29', // Fiestas Patrias
    '2026-08-06', // Batalla de Junín
    '2026-08-30', // Santa Rosa de Lima
    '2026-10-08', // Combate de Angamos
    '2026-11-01', // Día de Todos los Santos
    '2026-12-08', // Inmaculada Concepción
    '2026-12-09', // Batalla de Ayacucho
    '2026-12-25', // Navidad
  ];

  const GERENCIAS_SUGERIDAS = [
    'Gerencia de Operaciones',
    'Gerencia Comercial',
    'Gerencia de Finanzas',
    'Gerencia de Tecnología',
    'Gerencia de Talento Humano',
  ];

  const CSV_EJEMPLO_FALLBACK = [
    'id,fecha_recepcion,gerencia,trimestre,tipo,fecha_atencion',
    'REC-2026-001,2026-03-30,Gerencia de Operaciones,2026-T1,Cálculo de cumplimiento,',
    'REC-2026-002,2026-04-01,Gerencia Comercial,2026-T1,Ponderación,',
    'REC-2026-003,2026-04-06,Gerencia de Tecnología,2026-T1,Evidencia no valorada,',
    'REC-2026-004,2026-04-07,Gerencia de Operaciones,2026-T1,Asignación de meta,',
    'REC-2026-005,2026-04-08,Gerencia de Finanzas,2026-T1,Recalificación,',
    'REC-2026-006,2026-04-09,Gerencia Comercial,2026-T1,Cálculo de cumplimiento,',
    'REC-2026-007,2026-04-09,Gerencia de Talento Humano,2026-T1,Evidencia no valorada,',
    'REC-2026-008,2026-04-10,Gerencia de Tecnología,2026-T1,Ponderación,',
    'REC-2026-009,2026-04-13,Gerencia de Finanzas,2026-T1,Asignación de meta,',
    'REC-2026-010,2026-04-14,Gerencia de Operaciones,2026-T1,Cálculo de cumplimiento,',
    'REC-2026-011,2026-04-15,Gerencia de Talento Humano,2026-T1,Recalificación,',
    'REC-2026-012,2026-03-23,Gerencia de Operaciones,2026-T1,Ponderación,2026-03-27',
    'REC-2026-013,2026-03-25,Gerencia Comercial,2026-T1,Evidencia no valorada,2026-03-31',
    'REC-2026-014,2026-03-31,Gerencia de Finanzas,2026-T1,Cálculo de cumplimiento,2026-04-08',
    'REC-2026-015,2026-04-01,Gerencia de Tecnología,2026-T1,Asignación de meta,2026-04-10',
    'REC-2026-016,2026-04-06,Gerencia de Talento Humano,2026-T1,Recalificación,2026-04-09',
    'REC-2026-017,2026-04-08,Gerencia Comercial,2026-T1,Asignación de meta,2026-04-13',
    'REC-2026-018,2026-03-20,Gerencia de Operaciones,2026-T1,Evidencia no valorada,2026-03-30',
    'REC-2026-019,2026-03-24,Gerencia de Tecnología,2026-T1,Cálculo de cumplimiento,2026-04-07',
    'REC-2026-020,2026-03-26,Gerencia de Finanzas,2026-T1,Ponderación,2026-04-08',
  ].join('\n');

  root.SeguiReclamosSample = {
    FECHA_CORTE_EJEMPLO,
    FERIADOS_POR_DEFECTO,
    GERENCIAS_SUGERIDAS,
    CSV_EJEMPLO_FALLBACK,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
