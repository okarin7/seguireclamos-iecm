'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Logic = require('../js/logic.js');

const FERIADOS_2026 = Logic.obtenerFeriadosPeru(2026).map((f) => f.fecha);

test('esFechaISOValida valida estrictamente AAAA-MM-DD y fechas reales del calendario', () => {
  assert.equal(Logic.esFechaISOValida('2026-04-15'), true);
  assert.equal(Logic.esFechaISOValida('2024-02-29'), true); // año bisiesto
  assert.equal(Logic.esFechaISOValida('2026-02-29'), false); // 2026 no es bisiesto
  assert.equal(Logic.esFechaISOValida('2026-02-30'), false);
  assert.equal(Logic.esFechaISOValida('2026-13-01'), false);
  assert.equal(Logic.esFechaISOValida('15/04/2026'), false);
  assert.equal(Logic.esFechaISOValida('2026-4-5'), false);
  assert.equal(Logic.esFechaISOValida(''), false);
});

test('contarDiasHabiles excluye sábados, domingos y feriados configurados', () => {
  const { feriados } = Logic.parsearFeriados(FERIADOS_2026);

  // Mismo día -> 0
  assert.equal(Logic.contarDiasHabiles('2026-04-15', '2026-04-15', feriados), 0);

  // Viernes 10 a lunes 13 -> sábado 11 y domingo 12 excluidos -> 1 día hábil
  assert.equal(Logic.contarDiasHabiles('2026-04-10', '2026-04-13', feriados), 1);

  // Miércoles 01 a lunes 06 -> jueves 02 y viernes 03 (feriados) + sábado 04 y domingo 05 -> 1 día hábil
  assert.equal(Logic.contarDiasHabiles('2026-04-01', '2026-04-06', feriados), 1);

  // Sin feriados, miércoles 01 a lunes 06 serían 3 días hábiles (02, 03 y 06)
  assert.equal(Logic.contarDiasHabiles('2026-04-01', '2026-04-06', new Set()), 3);

  // Martes 31 de marzo a miércoles 08 de abril -> 01, 06, 07, 08 -> 4 días hábiles
  assert.equal(Logic.contarDiasHabiles('2026-03-31', '2026-04-08', feriados), 4);
});

test('validarParametros exige que el umbral sea menor que el plazo y valida fechas y feriados', () => {
  const ok = Logic.validarParametros({
    fechaCorte: '2026-04-15',
    plazo: 5,
    umbral: 2,
    feriados: '2026-04-02, 2026-04-03',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.parametros.feriados.size, 2);

  // Umbral igual al plazo -> inválido
  const igual = Logic.validarParametros({
    fechaCorte: '2026-04-15',
    plazo: 5,
    umbral: 5,
    feriados: '',
  });
  assert.equal(igual.ok, false);
  assert.match(igual.errores.join(' '), /menor que el plazo/i);

  // Umbral mayor que el plazo -> inválido
  const mayor = Logic.validarParametros({
    fechaCorte: '2026-04-15',
    plazo: 4,
    umbral: 6,
    feriados: '',
  });
  assert.equal(mayor.ok, false);
  assert.match(mayor.errores.join(' '), /menor que el plazo/i);

  // Feriado con formato inválido -> inválido
  const feriadoMalo = Logic.validarParametros({
    fechaCorte: '2026-04-15',
    plazo: 5,
    umbral: 2,
    feriados: '02/04/2026',
  });
  assert.equal(feriadoMalo.ok, false);
  assert.match(feriadoMalo.errores.join(' '), /feriados con formato inválido/i);
});

test('parsearCSV reporta archivo vacío, columnas faltantes y archivo sin filas', () => {
  const vacio = Logic.parsearCSV('   \n  ');
  assert.equal(vacio.ok, false);
  assert.match(vacio.error, /vacío/i);

  const sinColumnas = Logic.parsearCSV('id,fecha_recepcion,gerencia\nREC-1,2026-04-10,Operaciones');
  assert.equal(sinColumnas.ok, false);
  assert.match(sinColumnas.error, /Faltan columnas requeridas/i);
  assert.match(sinColumnas.error, /trimestre/);
  assert.match(sinColumnas.error, /tipo/);
  assert.match(sinColumnas.error, /fecha_atencion/);

  const soloHeader = Logic.parsearCSV('id,fecha_recepcion,gerencia,trimestre,tipo,fecha_atencion\n');
  assert.equal(soloHeader.ok, false);
  assert.match(soloHeader.error, /no tiene filas/i);
});

test('analizarReclamos valida fila por fila sin rechazar todo el CSV y detalla cada motivo', () => {
  const csvMixto = [
    'id,fecha_recepcion,gerencia,trimestre,tipo,fecha_atencion',
    'REC-001,2026-04-08,Gerencia de Finanzas,2026-T1,Recalificación,', // Fila 2: válida (Por vencer)
    ',2026-04-09,Gerencia de Finanzas,2026-T1,Ponderación,', // Fila 3: ID vacío
    'REC-001,2026-04-10,Gerencia Comercial,2026-T1,Ponderación,', // Fila 4: ID duplicado
    'REC-002,10/04/2026,Gerencia Comercial,2026-T1,Ponderación,', // Fila 5: fecha recepción inválida
    'REC-003,2026-04-10,Gerencia Comercial,2026-T1,Ponderación,2026-04-08', // Fila 6: atención anterior a recepción
    'REC-004,2026-04-10,Gerencia Comercial,2026-T1,Motivo inventado,', // Fila 7: tipo no permitido
    'REC-005,2026-04-20,Gerencia Comercial,2026-T1,Ponderación,', // Fila 8: recepción posterior al corte
    'REC-006,2026-04-06,Gerencia de Operaciones,2026-T1,Cálculo de cumplimiento,', // Fila 9: válida (Vencido)
  ].join('\n');

  const parsed = Logic.parsearCSV(csvMixto);
  assert.equal(parsed.ok, true);

  const res = Logic.analizarReclamos(parsed.registros, {
    fechaCorte: '2026-04-15',
    plazo: 5,
    umbral: 2,
    feriados: FERIADOS_2026,
  });

  assert.equal(res.ok, true);
  assert.equal(res.reclamos.length, 2);
  assert.equal(res.rechazados.length, 6);

  const porFila = new Map(res.rechazados.map((r) => [r.fila, r.motivos.join(' | ')]));
  assert.match(porFila.get(3), /ID vacío/i);
  assert.match(porFila.get(4), /ID duplicado/i);
  assert.match(porFila.get(5), /Fecha de recepción inválida/i);
  assert.match(porFila.get(6), /anterior a la recepción/i);
  assert.match(porFila.get(7), /Tipo no permitido/i);
  assert.match(porFila.get(8), /posterior a la fecha de corte/i);
});

test('clasificación de estados, orden por urgencia y panel Priorizar hoy funcionan correctamente', () => {
  const registros = [
    // En plazo (2 días usados, 3 restantes)
    {
      fila: 2,
      id: 'REC-EN-PLAZO',
      fecha_recepcion: '2026-04-13',
      gerencia: 'Gerencia de Finanzas',
      trimestre: '2026-T1',
      tipo: 'Asignación de meta',
      fecha_atencion: '',
    },
    // Atendido en plazo (3 días usados)
    {
      fila: 3,
      id: 'REC-AT-OK',
      fecha_recepcion: '2026-04-06',
      gerencia: 'Gerencia de Finanzas',
      trimestre: '2026-T1',
      tipo: 'Ponderación',
      fecha_atencion: '2026-04-09',
    },
    // Por vencer con 2 días restantes (3 días usados)
    {
      fila: 4,
      id: 'REC-PV-2',
      fecha_recepcion: '2026-04-10',
      gerencia: 'Gerencia Comercial',
      trimestre: '2026-T1',
      tipo: 'Ponderación',
      fecha_atencion: '',
    },
    // Por vencer con 0 días restantes (5 días usados -> vence hoy)
    {
      fila: 5,
      id: 'REC-PV-0',
      fecha_recepcion: '2026-04-08',
      gerencia: 'Gerencia Comercial',
      trimestre: '2026-T1',
      tipo: 'Recalificación',
      fecha_atencion: '',
    },
    // Vencido por 1 día (6 días usados)
    {
      fila: 6,
      id: 'REC-VENC-1',
      fecha_recepcion: '2026-04-07',
      gerencia: 'Gerencia de Operaciones',
      trimestre: '2026-T1',
      tipo: 'Cálculo de cumplimiento',
      fecha_atencion: '',
    },
    // Vencido por 3 días (8 días usados -> más urgente)
    {
      fila: 7,
      id: 'REC-VENC-3',
      fecha_recepcion: '2026-04-01',
      gerencia: 'Gerencia de Operaciones',
      trimestre: '2026-T1',
      tipo: 'Evidencia no valorada',
      fecha_atencion: '',
    },
    // Atendido fuera de plazo (6 días usados)
    {
      fila: 8,
      id: 'REC-AT-LATE',
      fecha_recepcion: '2026-03-20',
      gerencia: 'Gerencia de Tecnología',
      trimestre: '2026-T1',
      tipo: 'Evidencia no valorada',
      fecha_atencion: '2026-03-30',
    },
  ];

  const res = Logic.analizarReclamos(registros, {
    fechaCorte: '2026-04-15',
    plazo: 5,
    umbral: 2,
    feriados: FERIADOS_2026,
  });

  assert.equal(res.ok, true);

  // Orden global por urgencia
  assert.deepEqual(
    res.reclamos.map((r) => r.id),
    [
      'REC-VENC-3',
      'REC-VENC-1',
      'REC-PV-0',
      'REC-PV-2',
      'REC-EN-PLAZO',
      'REC-AT-LATE',
      'REC-AT-OK',
    ]
  );

  // Panel "Priorizar hoy": primero vencidos (mayor atraso primero), luego por vencer (menor margen primero)
  assert.deepEqual(
    res.priorizarHoy.map((r) => r.id),
    ['REC-VENC-3', 'REC-VENC-1', 'REC-PV-0', 'REC-PV-2']
  );

  // Cambio de umbral a 1: REC-PV-2 (2 días restantes) pasa a "En plazo"
  const resUmbral1 = Logic.analizarReclamos(registros, {
    fechaCorte: '2026-04-15',
    plazo: 5,
    umbral: 1,
    feriados: FERIADOS_2026,
  });
  const pv2 = resUmbral1.reclamos.find((r) => r.id === 'REC-PV-2');
  assert.equal(pv2.estado, Logic.ESTADOS.EN_PLAZO);
  assert.deepEqual(
    resUmbral1.priorizarHoy.map((r) => r.id),
    ['REC-VENC-3', 'REC-VENC-1', 'REC-PV-0']
  );
});

test('data/reclamos_ejemplo.csv contiene 20 registros válidos y genera indicadores esperados', () => {
  const ruta = path.join(__dirname, '..', 'data', 'reclamos_ejemplo.csv');
  const contenido = fs.readFileSync(ruta, 'utf8');
  const parsed = Logic.parsearCSV(contenido);

  assert.equal(parsed.ok, true);
  assert.equal(parsed.registros.length, 20);

  const res = Logic.analizarReclamos(parsed.registros, {
    fechaCorte: '2026-04-15',
    plazo: 5,
    umbral: 2,
    feriados: FERIADOS_2026,
  });

  assert.equal(res.ok, true);
  assert.equal(res.rechazados.length, 0);
  assert.equal(res.indicadores.total, 20);
  assert.equal(res.indicadores.abiertos, 11);
  assert.equal(res.indicadores.vencidos, 4);
  assert.equal(res.indicadores.porVencer, 4);
  assert.equal(res.indicadores.enPlazo, 3);
  assert.equal(res.indicadores.atendidos, 9);
  assert.equal(res.indicadores.atendidosEnPlazo, 6);
  assert.equal(res.indicadores.atendidosFueraPlazo, 3);
  assert.equal(res.indicadores.porcentajeAtendidosEnPlazo, 66.7);
  assert.equal(res.priorizarHoy.length, 8);
});

test('filtrarReclamos y generarCSVExportacion exportan únicamente la vista filtrada', () => {
  const ruta = path.join(__dirname, '..', 'data', 'reclamos_ejemplo.csv');
  const parsed = Logic.parsearCSV(fs.readFileSync(ruta, 'utf8'));
  const res = Logic.analizarReclamos(parsed.registros, {
    fechaCorte: '2026-04-15',
    plazo: 5,
    umbral: 2,
    feriados: FERIADOS_2026,
  });

  const filtrados = Logic.filtrarReclamos(res.reclamos, {
    estado: Logic.ESTADOS.POR_VENCER,
    gerencia: 'Gerencia Comercial',
  });

  assert.equal(filtrados.length, 1);
  assert.equal(filtrados[0].id, 'REC-2026-006');

  const csvExportado = Logic.generarCSVExportacion(filtrados);
  const lineas = csvExportado.split('\r\n');
  assert.equal(lineas.length, 2); // cabecera + 1 fila filtrada
  assert.equal(
    lineas[0],
    'id,fecha_recepcion,gerencia,trimestre,tipo,fecha_atencion,dias_habiles_usados,estado,detalle_plazo'
  );
  assert.match(lineas[1], /^REC-2026-006,2026-04-09,Gerencia Comercial,2026-T1,Cálculo de cumplimiento,,4,Por vencer,/);
});

test('obtenerFeriadosPeru devuelve los 16 feriados nacionales oficiales del Perú para cualquier año', () => {
  const feriados2026 = Logic.obtenerFeriadosPeru(2026).map((f) => f.fecha);
  assert.equal(feriados2026.length, 16);
  assert.deepEqual(feriados2026, [
    '2026-01-01',
    '2026-04-02',
    '2026-04-03',
    '2026-05-01',
    '2026-06-07',
    '2026-06-29',
    '2026-07-23',
    '2026-07-28',
    '2026-07-29',
    '2026-08-06',
    '2026-08-30',
    '2026-10-08',
    '2026-11-01',
    '2026-12-08',
    '2026-12-09',
    '2026-12-25',
  ]);

  // Semana Santa móvil en otros años: 2025 (17 y 18 abril) y 2027 (25 y 26 marzo)
  const f2025 = Logic.obtenerFeriadosPeru(2025).map((f) => f.fecha);
  assert.equal(f2025.includes('2025-04-17'), true);
  assert.equal(f2025.includes('2025-04-18'), true);

  const f2027 = Logic.obtenerFeriadosPeru(2027).map((f) => f.fecha);
  assert.equal(f2027.includes('2027-03-25'), true);
  assert.equal(f2027.includes('2027-03-26'), true);

  // Verifica exclusión en Fiestas Patrias (28 y 29 de julio) y 8-9 de diciembre 2026
  const set2026 = new Set(feriados2026);
  // Lunes 27 julio a jueves 30 julio: 28 y 29 feriados -> solo jueves 30 cuenta = 1 día hábil
  assert.equal(Logic.contarDiasHabiles('2026-07-27', '2026-07-30', set2026), 1);
  // Lunes 7 diciembre a jueves 10 diciembre: 8 y 9 feriados -> solo jueves 10 cuenta = 1 día hábil
  assert.equal(Logic.contarDiasHabiles('2026-12-07', '2026-12-10', set2026), 1);
});
