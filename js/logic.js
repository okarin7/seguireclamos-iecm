(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SeguiReclamosLogic = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const COLUMNAS_REQUERIDAS = Object.freeze([
    'id',
    'fecha_recepcion',
    'gerencia',
    'trimestre',
    'tipo',
    'fecha_atencion',
  ]);

  const TIPOS_PERMITIDOS = Object.freeze([
    'Cálculo de cumplimiento',
    'Asignación de meta',
    'Ponderación',
    'Evidencia no valorada',
    'Recalificación',
  ]);

  const ESTADOS = Object.freeze({
    VENCIDO: 'Vencido',
    POR_VENCER: 'Por vencer',
    EN_PLAZO: 'En plazo',
    ATENDIDO_EN_PLAZO: 'Atendido en plazo',
    ATENDIDO_FUERA_DE_PLAZO: 'Atendido fuera de plazo',
  });

  const PRIORIDAD_ESTADO = Object.freeze({
    [ESTADOS.VENCIDO]: 1,
    [ESTADOS.POR_VENCER]: 2,
    [ESTADOS.EN_PLAZO]: 3,
    [ESTADOS.ATENDIDO_FUERA_DE_PLAZO]: 4,
    [ESTADOS.ATENDIDO_EN_PLAZO]: 5,
  });

  const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

  /**
   * Valida estrictamente una fecha en formato AAAA-MM-DD (incluyendo calendario real).
   */
  function esFechaISOValida(valor) {
    if (typeof valor !== 'string') return false;
    const texto = valor.trim();
    const match = ISO_DATE_REGEX.exec(texto);
    if (!match) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (month < 1 || month > 12 || day < 1 || day > 31) return false;

    const fecha = new Date(Date.UTC(year, month - 1, day));
    return (
      fecha.getUTCFullYear() === year &&
      fecha.getUTCMonth() === month - 1 &&
      fecha.getUTCDate() === day
    );
  }

  function parseFechaUTC(fechaISO) {
    const [, y, m, d] = ISO_DATE_REGEX.exec(fechaISO.trim());
    return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  }

  function formatearFechaUTC(fecha) {
    const y = fecha.getUTCFullYear();
    const m = String(fecha.getUTCMonth() + 1).padStart(2, '0');
    const d = String(fecha.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /**
   * Calcula el Domingo de Pascua gregoriano (algoritmo Meeus/Jones/Butcher) para un año dado.
   */
  function calcularDomingoPascua(anio) {
    const a = anio % 19;
    const b = Math.floor(anio / 100);
    const c = anio % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31);
    const dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(anio, mes - 1, dia));
  }

  /**
   * Devuelve los 16 feriados nacionales oficiales del Perú para el año indicado
   * (14 fechas fijas por ley + Jueves Santo y Viernes Santo), ordenados cronológicamente.
   */
  function obtenerFeriadosPeru(anio) {
    const y = Number(anio);
    if (!Number.isInteger(y) || y < 1900 || y > 2999) {
      return [];
    }

    const pascua = calcularDomingoPascua(y);
    const juevesSanto = new Date(pascua.getTime());
    juevesSanto.setUTCDate(juevesSanto.getUTCDate() - 3);
    const viernesSanto = new Date(pascua.getTime());
    viernesSanto.setUTCDate(viernesSanto.getUTCDate() - 2);

    const lista = [
      { fecha: `${y}-01-01`, nombre: 'Año Nuevo' },
      { fecha: formatearFechaUTC(juevesSanto), nombre: 'Jueves Santo' },
      { fecha: formatearFechaUTC(viernesSanto), nombre: 'Viernes Santo' },
      { fecha: `${y}-05-01`, nombre: 'Día del Trabajo' },
      { fecha: `${y}-06-07`, nombre: 'Batalla de Arica y Día de la Bandera' },
      { fecha: `${y}-06-29`, nombre: 'Día de San Pedro y San Pablo' },
      { fecha: `${y}-07-23`, nombre: 'Día de la Fuerza Aérea del Perú' },
      { fecha: `${y}-07-28`, nombre: 'Fiestas Patrias' },
      { fecha: `${y}-07-29`, nombre: 'Fiestas Patrias' },
      { fecha: `${y}-08-06`, nombre: 'Batalla de Junín' },
      { fecha: `${y}-08-30`, nombre: 'Santa Rosa de Lima' },
      { fecha: `${y}-10-08`, nombre: 'Combate de Angamos' },
      { fecha: `${y}-11-01`, nombre: 'Día de Todos los Santos' },
      { fecha: `${y}-12-08`, nombre: 'Inmaculada Concepción' },
      { fecha: `${y}-12-09`, nombre: 'Batalla de Ayacucho' },
      { fecha: `${y}-12-25`, nombre: 'Navidad' },
    ];

    return lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  /**
   * Parsea una lista de feriados (string separado por comas/saltos de línea o array).
   */
  function parsearFeriados(entrada) {
    const tokens = Array.isArray(entrada)
      ? entrada.map((item) => String(item || '').trim()).filter(Boolean)
      : String(entrada || '')
          .split(/[\n,;]+/)
          .map((item) => item.trim())
          .filter(Boolean);

    const invalidos = [];
    const set = new Set();

    for (const token of tokens) {
      if (!esFechaISOValida(token)) {
        invalidos.push(token);
      } else {
        set.add(token);
      }
    }

    return { feriados: set, invalidos };
  }

  /**
   * Valida los parámetros de análisis (fecha de corte, plazo, umbral y feriados).
   */
  function validarParametros({ fechaCorte, plazo, umbral, feriados }) {
    const errores = [];

    const fechaCorteLimpia = String(fechaCorte || '').trim();
    if (!fechaCorteLimpia) {
      errores.push('La fecha de corte es obligatoria (formato AAAA-MM-DD).');
    } else if (!esFechaISOValida(fechaCorteLimpia)) {
      errores.push('La fecha de corte debe tener un formato válido AAAA-MM-DD.');
    }

    const plazoNum = Number(plazo);
    const plazoValido =
      plazo !== '' &&
      plazo !== null &&
      plazo !== undefined &&
      Number.isInteger(plazoNum) &&
      plazoNum >= 1;
    if (!plazoValido) {
      errores.push('El plazo en días hábiles debe ser un número entero mayor o igual a 1.');
    }

    const umbralNum = Number(umbral);
    const umbralValido =
      umbral !== '' &&
      umbral !== null &&
      umbral !== undefined &&
      Number.isInteger(umbralNum) &&
      umbralNum >= 0;
    if (!umbralValido) {
      errores.push('El umbral de "Por vencer" debe ser un número entero mayor o igual a 0.');
    }

    if (plazoValido && umbralValido && umbralNum >= plazoNum) {
      errores.push(
        `El umbral de "Por vencer" (${umbralNum}) debe ser menor que el plazo en días hábiles (${plazoNum}).`
      );
    }

    const { feriados: feriadosSet, invalidos: feriadosInvalidos } = parsearFeriados(feriados);
    if (feriadosInvalidos.length > 0) {
      errores.push(
        `Hay feriados con formato inválido (use AAAA-MM-DD): ${feriadosInvalidos.join(', ')}.`
      );
    }

    if (errores.length > 0) {
      return { ok: false, errores };
    }

    return {
      ok: true,
      parametros: {
        fechaCorte: fechaCorteLimpia,
        plazo: plazoNum,
        umbral: umbralNum,
        feriados: feriadosSet,
      },
    };
  }

  /**
   * Cuenta los días hábiles transcurridos desde fechaInicio (exclusivo) hasta fechaFin (inclusivo),
   * excluyendo sábados, domingos y las fechas contenidas en feriadosSet.
   */
  function contarDiasHabiles(fechaInicio, fechaFin, feriadosSet = new Set()) {
    if (fechaFin <= fechaInicio) return 0;

    const inicio = parseFechaUTC(fechaInicio);
    const fin = parseFechaUTC(fechaFin);
    let conteo = 0;

    const cursor = new Date(inicio.getTime());
    cursor.setUTCDate(cursor.getUTCDate() + 1);

    while (cursor <= fin) {
      const diaSemana = cursor.getUTCDay();
      const esFinDeSemana = diaSemana === 0 || diaSemana === 6;
      if (!esFinDeSemana && !feriadosSet.has(formatearFechaUTC(cursor))) {
        conteo += 1;
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return conteo;
  }

  /**
   * Parsea una línea CSV respetando comillas dobles y comas internas.
   */
  function parsearLineaCSV(linea) {
    const campos = [];
    let actual = '';
    let enComillas = false;

    for (let i = 0; i < linea.length; i += 1) {
      const ch = linea[i];
      if (enComillas) {
        if (ch === '"') {
          if (linea[i + 1] === '"') {
            actual += '"';
            i += 1;
          } else {
            enComillas = false;
          }
        } else {
          actual += ch;
        }
      } else if (ch === '"') {
        enComillas = true;
      } else if (ch === ',') {
        campos.push(actual.trim());
        actual = '';
      } else {
        actual += ch;
      }
    }

    campos.push(actual.trim());
    return campos;
  }

  /**
   * Parsea texto CSV completo, valida que no esté vacío y verifica columnas requeridas.
   * Conserva el número de fila real (1-based) para reportar rechazos con precisión.
   */
  function parsearCSV(textoCSV) {
    if (typeof textoCSV !== 'string') {
      return { ok: false, error: 'El archivo CSV está vacío.' };
    }

    const sinBOM = textoCSV.replace(/^\uFEFF/, '');
    if (sinBOM.trim().length === 0) {
      return { ok: false, error: 'El archivo CSV está vacío.' };
    }

    const lineasCrudas = sinBOM.split(/\r\n|\n|\r/);
    let indiceCabecera = -1;

    for (let i = 0; i < lineasCrudas.length; i += 1) {
      if (lineasCrudas[i].trim().length > 0) {
        indiceCabecera = i;
        break;
      }
    }

    if (indiceCabecera === -1) {
      return { ok: false, error: 'El archivo CSV está vacío.' };
    }

    const cabeceras = parsearLineaCSV(lineasCrudas[indiceCabecera]).map((col) =>
      col.trim().toLowerCase()
    );

    const faltantes = COLUMNAS_REQUERIDAS.filter((col) => !cabeceras.includes(col));
    if (faltantes.length > 0) {
      return {
        ok: false,
        error: `Faltan columnas requeridas en el CSV: ${faltantes.join(', ')}. Columnas esperadas: ${COLUMNAS_REQUERIDAS.join(', ')}.`,
      };
    }

    const indices = {};
    for (const col of COLUMNAS_REQUERIDAS) {
      indices[col] = cabeceras.indexOf(col);
    }

    const registros = [];
    for (let i = indiceCabecera + 1; i < lineasCrudas.length; i += 1) {
      if (lineasCrudas[i].trim().length === 0) {
        continue;
      }
      const valores = parsearLineaCSV(lineasCrudas[i]);
      registros.push({
        fila: i + 1,
        id: valores[indices.id] !== undefined ? valores[indices.id] : '',
        fecha_recepcion:
          valores[indices.fecha_recepcion] !== undefined ? valores[indices.fecha_recepcion] : '',
        gerencia: valores[indices.gerencia] !== undefined ? valores[indices.gerencia] : '',
        trimestre: valores[indices.trimestre] !== undefined ? valores[indices.trimestre] : '',
        tipo: valores[indices.tipo] !== undefined ? valores[indices.tipo] : '',
        fecha_atencion:
          valores[indices.fecha_atencion] !== undefined ? valores[indices.fecha_atencion] : '',
      });
    }

    if (registros.length === 0) {
      return {
        ok: false,
        error: 'El archivo CSV contiene encabezados pero no tiene filas de reclamos.',
      };
    }

    return { ok: true, registros };
  }

  /**
   * Formatea texto humano para los días de atraso o margen restante.
   */
  function describirDetallePlazo(estado, diasHabilesUsados, plazo) {
    const plural = (n) => (n === 1 ? '1 día hábil' : `${n} días hábiles`);
    const diferencia = plazo - diasHabilesUsados;

    if (estado === ESTADOS.VENCIDO) {
      return `${plural(Math.abs(diferencia))} de atraso`;
    }
    if (estado === ESTADOS.POR_VENCER) {
      if (diferencia === 0) return 'Vence hoy (0 días)';
      return diferencia === 1 ? 'Queda 1 día hábil' : `Quedan ${diferencia} días hábiles`;
    }
    if (estado === ESTADOS.EN_PLAZO) {
      return diferencia === 1 ? 'Queda 1 día hábil' : `Quedan ${diferencia} días hábiles`;
    }
    if (estado === ESTADOS.ATENDIDO_FUERA_DE_PLAZO) {
      return `Atendido con ${plural(Math.abs(diferencia))} de atraso`;
    }
    return `Atendido dentro del plazo (${plural(diasHabilesUsados)})`;
  }

  /**
   * Ordena los reclamos evaluados por nivel de urgencia:
   * 1. Vencido (mayor atraso primero)
   * 2. Por vencer (menos días restantes primero)
   * 3. En plazo (menos días restantes primero)
   * 4. Atendido fuera de plazo (mayor atraso primero)
   * 5. Atendido en plazo (más días usados primero)
   */
  function ordenarPorUrgencia(reclamos) {
    return [...reclamos].sort((a, b) => {
      const rankDiff = PRIORIDAD_ESTADO[a.estado] - PRIORIDAD_ESTADO[b.estado];
      if (rankDiff !== 0) return rankDiff;

      if (a.estado === ESTADOS.VENCIDO || a.estado === ESTADOS.ATENDIDO_FUERA_DE_PLAZO) {
        if (b.diasAtraso !== a.diasAtraso) return b.diasAtraso - a.diasAtraso;
      } else if (a.estado === ESTADOS.POR_VENCER || a.estado === ESTADOS.EN_PLAZO) {
        if (a.diasRestantes !== b.diasRestantes) return a.diasRestantes - b.diasRestantes;
      } else if (b.diasHabilesUsados !== a.diasHabilesUsados) {
        return b.diasHabilesUsados - a.diasHabilesUsados;
      }

      if (a.fecha_recepcion !== b.fecha_recepcion) {
        return a.fecha_recepcion.localeCompare(b.fecha_recepcion);
      }

      return a.id.localeCompare(b.id, 'es');
    });
  }

  /**
   * Valida fila por fila, evalúa los reclamos válidos, calcula indicadores,
   * priorización para hoy y desglose por gerencia.
   */
  function analizarReclamos(registros, configuracion) {
    const validacionParams = validarParametros(configuracion);
    if (!validacionParams.ok) {
      return { ok: false, erroresParametros: validacionParams.errores };
    }

    const { fechaCorte, plazo, umbral, feriados } = validacionParams.parametros;
    const tiposPermitidosMap = new Map(
      TIPOS_PERMITIDOS.map((tipo) => [tipo.toLowerCase(), tipo])
    );

    const idsVistos = new Set();
    const validos = [];
    const rechazados = [];

    registros.forEach((crudo, idx) => {
      const fila = crudo.fila || idx + 2;
      const id = String(crudo.id || '').trim();
      const fechaRecepcion = String(crudo.fecha_recepcion || '').trim();
      const gerencia = String(crudo.gerencia || '').trim();
      const trimestre = String(crudo.trimestre || '').trim();
      const tipoRaw = String(crudo.tipo || '').trim();
      const fechaAtencion = String(crudo.fecha_atencion || '').trim();

      const motivos = [];

      if (!id) {
        motivos.push('ID vacío');
      } else {
        const claveId = id.toUpperCase();
        if (idsVistos.has(claveId)) {
          motivos.push(`ID duplicado (${id})`);
        } else {
          idsVistos.add(claveId);
        }
      }

      const recepcionValida = esFechaISOValida(fechaRecepcion);
      if (!fechaRecepcion) {
        motivos.push('Fecha de recepción vacía');
      } else if (!recepcionValida) {
        motivos.push(`Fecha de recepción inválida ("${fechaRecepcion}", use AAAA-MM-DD)`);
      }

      let atencionValida = true;
      if (fechaAtencion) {
        atencionValida = esFechaISOValida(fechaAtencion);
        if (!atencionValida) {
          motivos.push(`Fecha de atención inválida ("${fechaAtencion}", use AAAA-MM-DD)`);
        }
      }

      if (recepcionValida && fechaRecepcion > fechaCorte) {
        motivos.push(
          `Recepción (${fechaRecepcion}) posterior a la fecha de corte (${fechaCorte})`
        );
      }

      if (recepcionValida && fechaAtencion && atencionValida && fechaAtencion < fechaRecepcion) {
        motivos.push(
          `Fecha de atención (${fechaAtencion}) anterior a la recepción (${fechaRecepcion})`
        );
      }

      if (!gerencia) {
        motivos.push('Gerencia vacía');
      }

      if (!trimestre) {
        motivos.push('Trimestre vacío');
      }

      const tipoNormalizado = tiposPermitidosMap.get(tipoRaw.toLowerCase());
      if (!tipoRaw) {
        motivos.push('Tipo vacío');
      } else if (!tipoNormalizado) {
        motivos.push(`Tipo no permitido ("${tipoRaw}")`);
      }

      if (motivos.length > 0) {
        rechazados.push({
          fila,
          id: id || '(sin ID)',
          motivos,
          registro: crudo,
        });
        return;
      }

      const esAbierto = !fechaAtencion;
      const fechaEvaluacion = esAbierto ? fechaCorte : fechaAtencion;
      const diasHabilesUsados = contarDiasHabiles(fechaRecepcion, fechaEvaluacion, feriados);

      let estado;
      let diasRestantes = null;
      let diasAtraso = 0;

      if (esAbierto) {
        diasRestantes = plazo - diasHabilesUsados;
        if (diasHabilesUsados > plazo) {
          estado = ESTADOS.VENCIDO;
          diasAtraso = diasHabilesUsados - plazo;
          diasRestantes = 0;
        } else if (diasRestantes <= umbral) {
          estado = ESTADOS.POR_VENCER;
        } else {
          estado = ESTADOS.EN_PLAZO;
        }
      } else if (diasHabilesUsados <= plazo) {
        estado = ESTADOS.ATENDIDO_EN_PLAZO;
      } else {
        estado = ESTADOS.ATENDIDO_FUERA_DE_PLAZO;
        diasAtraso = diasHabilesUsados - plazo;
      }

      validos.push({
        fila,
        id,
        fecha_recepcion: fechaRecepcion,
        gerencia,
        trimestre,
        tipo: tipoNormalizado,
        fecha_atencion: fechaAtencion,
        esAbierto,
        diasHabilesUsados,
        diasRestantes,
        diasAtraso,
        estado,
        detallePlazo: describirDetallePlazo(estado, diasHabilesUsados, plazo),
      });
    });

    const ordenados = ordenarPorUrgencia(validos);
    const indicadores = calcularIndicadores(ordenados);
    const priorizarHoy = obtenerPriorizarHoy(ordenados);
    const porGerencia = resumirPorGerencia(ordenados);

    return {
      ok: true,
      parametros: validacionParams.parametros,
      reclamos: ordenados,
      rechazados,
      indicadores,
      priorizarHoy,
      porGerencia,
    };
  }

  function calcularIndicadores(reclamos) {
    let vencidos = 0;
    let porVencer = 0;
    let enPlazo = 0;
    let atendidosEnPlazo = 0;
    let atendidosFueraPlazo = 0;

    for (const r of reclamos) {
      switch (r.estado) {
        case ESTADOS.VENCIDO:
          vencidos += 1;
          break;
        case ESTADOS.POR_VENCER:
          porVencer += 1;
          break;
        case ESTADOS.EN_PLAZO:
          enPlazo += 1;
          break;
        case ESTADOS.ATENDIDO_EN_PLAZO:
          atendidosEnPlazo += 1;
          break;
        case ESTADOS.ATENDIDO_FUERA_DE_PLAZO:
          atendidosFueraPlazo += 1;
          break;
        default:
          break;
      }
    }

    const abiertos = vencidos + porVencer + enPlazo;
    const atendidos = atendidosEnPlazo + atendidosFueraPlazo;
    const porcentajeAtendidosEnPlazo =
      atendidos > 0 ? Math.round((atendidosEnPlazo / atendidos) * 1000) / 10 : null;

    return {
      total: reclamos.length,
      abiertos,
      vencidos,
      porVencer,
      enPlazo,
      atendidos,
      atendidosEnPlazo,
      atendidosFueraPlazo,
      porcentajeAtendidosEnPlazo,
    };
  }

  function obtenerPriorizarHoy(reclamosOrdenados) {
    return reclamosOrdenados.filter(
      (r) => r.estado === ESTADOS.VENCIDO || r.estado === ESTADOS.POR_VENCER
    );
  }

  function resumirPorGerencia(reclamos) {
    const mapa = new Map();

    for (const r of reclamos) {
      if (!mapa.has(r.gerencia)) {
        mapa.set(r.gerencia, {
          gerencia: r.gerencia,
          total: 0,
          vencidos: 0,
          porVencer: 0,
          enPlazo: 0,
          atendidosEnPlazo: 0,
          atendidosFueraPlazo: 0,
        });
      }
      const item = mapa.get(r.gerencia);
      item.total += 1;
      if (r.estado === ESTADOS.VENCIDO) item.vencidos += 1;
      else if (r.estado === ESTADOS.POR_VENCER) item.porVencer += 1;
      else if (r.estado === ESTADOS.EN_PLAZO) item.enPlazo += 1;
      else if (r.estado === ESTADOS.ATENDIDO_EN_PLAZO) item.atendidosEnPlazo += 1;
      else if (r.estado === ESTADOS.ATENDIDO_FUERA_DE_PLAZO) item.atendidosFueraPlazo += 1;
    }

    return Array.from(mapa.values()).sort((a, b) => {
      if (b.vencidos !== a.vencidos) return b.vencidos - a.vencidos;
      if (b.porVencer !== a.porVencer) return b.porVencer - a.porVencer;
      if (b.total !== a.total) return b.total - a.total;
      return a.gerencia.localeCompare(b.gerencia, 'es');
    });
  }

  function filtrarReclamos(reclamos, { estado = 'Todos', gerencia = 'Todas', busqueda = '' } = {}) {
    const termino = String(busqueda || '').trim().toLowerCase();
    return reclamos.filter((r) => {
      if (estado && estado !== 'Todos' && r.estado !== estado) return false;
      if (gerencia && gerencia !== 'Todas' && r.gerencia !== gerencia) return false;
      if (termino) {
        const coincide =
          r.id.toLowerCase().includes(termino) ||
          r.gerencia.toLowerCase().includes(termino) ||
          r.tipo.toLowerCase().includes(termino) ||
          r.trimestre.toLowerCase().includes(termino);
        if (!coincide) return false;
      }
      return true;
    });
  }

  function escaparCeldaCSV(valor) {
    const texto = String(valor === null || valor === undefined ? '' : valor);
    if (/[",\r\n]/.test(texto)) {
      return `"${texto.replace(/"/g, '""')}"`;
    }
    return texto;
  }

  /**
   * Genera el contenido CSV de la vista actualmente filtrada, manteniendo las 6 columnas
   * originales seguidas de las columnas calculadas de seguimiento.
   */
  function generarCSVExportacion(reclamosFiltrados) {
    const encabezados = [
      ...COLUMNAS_REQUERIDAS,
      'dias_habiles_usados',
      'estado',
      'detalle_plazo',
    ];

    const filas = [encabezados.map(escaparCeldaCSV).join(',')];

    for (const r of reclamosFiltrados) {
      filas.push(
        [
          r.id,
          r.fecha_recepcion,
          r.gerencia,
          r.trimestre,
          r.tipo,
          r.fecha_atencion || '',
          r.diasHabilesUsados,
          r.estado,
          r.detallePlazo,
        ]
          .map(escaparCeldaCSV)
          .join(',')
      );
    }

    return filas.join('\r\n');
  }

  return {
    COLUMNAS_REQUERIDAS,
    TIPOS_PERMITIDOS,
    ESTADOS,
    esFechaISOValida,
    obtenerFeriadosPeru,
    parsearFeriados,
    validarParametros,
    contarDiasHabiles,
    parsearCSV,
    ordenarPorUrgencia,
    analizarReclamos,
    calcularIndicadores,
    obtenerPriorizarHoy,
    resumirPorGerencia,
    filtrarReclamos,
    generarCSVExportacion,
  };
});
