(function () {
  'use strict';

  const Logic = window.SeguiReclamosLogic;
  const Sample = window.SeguiReclamosSample;

  const state = {
    registrosCrudos: [],
    fuente: '',
    resultado: null,
    visibles: [],
  };

  // DOM References
  const dom = {
    loadedCount: document.getElementById('loaded-count'),
    sourceLabel: document.getElementById('source-label'),
    dropzone: document.getElementById('csv-dropzone'),
    dropzoneLabel: document.getElementById('dropzone-label'),
    inputCsvFile: document.getElementById('input-csv-file'),
    tiposPermitidosTexto: document.getElementById('tipos-permitidos-texto'),

    btnUsarEjemplo: document.getElementById('btn-usar-ejemplo'),
    btnOnboardingEjemplo: document.getElementById('btn-onboarding-ejemplo'),
    btnAnalizar: document.getElementById('btn-analizar'),
    btnLimpiar: document.getElementById('btn-limpiar'),
    btnExportarCsv: document.getElementById('btn-exportar-csv'),
    btnFeriadosPeru: document.getElementById('btn-feriados-peru'),

    paramFechaCorte: document.getElementById('param-fecha-corte'),
    paramPlazo: document.getElementById('param-plazo'),
    paramUmbral: document.getElementById('param-umbral'),
    paramFeriados: document.getElementById('param-feriados'),

    tabCsv: document.getElementById('tab-csv'),
    tabForm: document.getElementById('tab-form'),
    panelCsv: document.getElementById('panel-csv'),
    panelForm: document.getElementById('panel-form'),

    formReclamo: document.getElementById('form-reclamo'),
    recId: document.getElementById('rec-id'),
    recFechaRecepcion: document.getElementById('rec-fecha-recepcion'),
    recGerencia: document.getElementById('rec-gerencia'),
    recTrimestre: document.getElementById('rec-trimestre'),
    recTipo: document.getElementById('rec-tipo'),
    recFechaAtencion: document.getElementById('rec-fecha-atencion'),
    gerenciasDatalist: document.getElementById('gerencias-datalist'),

    alertBanner: document.getElementById('alert-banner'),
    alertContent: document.getElementById('alert-content'),
    btnCloseAlert: document.getElementById('btn-close-alert'),

    emptyOnboarding: document.getElementById('empty-onboarding'),
    resultsSection: document.getElementById('results-section'),

    kpiTotal: document.getElementById('kpi-total'),
    kpiTotalMeta: document.getElementById('kpi-total-meta'),
    kpiAbiertos: document.getElementById('kpi-abiertos'),
    kpiAbiertosMeta: document.getElementById('kpi-abiertos-meta'),
    kpiVencidos: document.getElementById('kpi-vencidos'),
    kpiPorVencer: document.getElementById('kpi-por-vencer'),
    kpiPorVencerMeta: document.getElementById('kpi-por-vencer-meta'),
    kpiAtendidosPct: document.getElementById('kpi-atendidos-pct'),
    kpiAtendidosMeta: document.getElementById('kpi-atendidos-meta'),

    priorizarCount: document.getElementById('priorizar-count'),
    priorizarContainer: document.getElementById('priorizar-container'),
    chartGerencias: document.getElementById('chart-gerencias'),

    tableContextSubtitle: document.getElementById('table-context-subtitle'),
    filtroEstado: document.getElementById('filtro-estado'),
    filtroGerencia: document.getElementById('filtro-gerencia'),
    filtroBusqueda: document.getElementById('filtro-busqueda'),
    viewCounter: document.getElementById('view-counter'),
    tbodyReclamos: document.getElementById('tbody-reclamos'),

    rejectedSection: document.getElementById('rejected-section'),
    rejectedCountBadge: document.getElementById('rejected-count-badge'),
    tbodyReclamosRechazados: document.getElementById('tbody-rechazadas'),
  };

  function fechaHoyISO() {
    const ahora = new Date();
    const y = ahora.getFullYear();
    const m = String(ahora.getMonth() + 1).padStart(2, '0');
    const d = String(ahora.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function mostrarAlerta(tipo, titulo, detalles = []) {
    dom.alertBanner.className = `alert alert-${tipo}`;
    dom.alertContent.textContent = '';

    const strong = document.createElement('strong');
    strong.textContent = titulo;
    dom.alertContent.appendChild(strong);

    if (detalles.length === 1) {
      const span = document.createElement('span');
      span.textContent = ` ${detalles[0]}`;
      dom.alertContent.appendChild(span);
    } else if (detalles.length > 1) {
      const ul = document.createElement('ul');
      for (const item of detalles) {
        const li = document.createElement('li');
        li.textContent = item;
        ul.appendChild(li);
      }
      dom.alertContent.appendChild(ul);
    }

    dom.alertBanner.hidden = false;
  }

  function ocultarAlerta() {
    dom.alertBanner.hidden = true;
  }

  function claseBadgePorEstado(estado) {
    switch (estado) {
      case Logic.ESTADOS.VENCIDO:
        return 'badge badge-vencido';
      case Logic.ESTADOS.POR_VENCER:
        return 'badge badge-por-vencer';
      case Logic.ESTADOS.EN_PLAZO:
        return 'badge badge-en-plazo';
      case Logic.ESTADOS.ATENDIDO_EN_PLAZO:
        return 'badge badge-atendido-ok';
      case Logic.ESTADOS.ATENDIDO_FUERA_DE_PLAZO:
        return 'badge badge-atendido-late';
      default:
        return 'badge';
    }
  }

  function actualizarContadoresCarga() {
    dom.loadedCount.textContent = String(state.registrosCrudos.length);
    if (state.registrosCrudos.length === 0) {
      dom.sourceLabel.textContent = 'Sin archivo cargado todavía.';
    } else {
      dom.sourceLabel.textContent = `${state.fuente} (${state.registrosCrudos.length} filas en memoria)`;
    }
  }

  function leerParametrosUI() {
    return {
      fechaCorte: dom.paramFechaCorte.value.trim(),
      plazo: dom.paramPlazo.value.trim() === '' ? '' : Number(dom.paramPlazo.value),
      umbral: dom.paramUmbral.value.trim() === '' ? '' : Number(dom.paramUmbral.value),
      feriados: dom.paramFeriados.value,
    };
  }

  function ejecutarAnalisis(mostrarExito = false) {
    if (state.registrosCrudos.length === 0) {
      mostrarAlerta(
        'warning',
        'No hay reclamos cargados.',
        ['Carga un archivo CSV, registra un reclamo manualmente o haz clic en "Usar datos de ejemplo".']
      );
      return false;
    }

    const params = leerParametrosUI();
    const resultado = Logic.analizarReclamos(state.registrosCrudos, params);

    if (!resultado.ok) {
      mostrarAlerta('error', 'Revisa los parámetros de evaluación:', resultado.erroresParametros);
      return false;
    }

    state.resultado = resultado;
    dom.emptyOnboarding.hidden = true;
    dom.resultsSection.hidden = false;

    renderizarResultados(resultado);

    if (resultado.rechazados.length > 0) {
      mostrarAlerta(
        'warning',
        'Análisis completado con observaciones:',
        [
          `Se procesaron ${resultado.reclamos.length} filas válidas y se rechazaron ${resultado.rechazados.length} filas. Revisa la tabla "Filas rechazadas" al final.`,
        ]
      );
    } else if (mostrarExito) {
      mostrarAlerta(
        'success',
        'Análisis actualizado.',
        [
          `Se evaluaron ${resultado.reclamos.length} reclamos con fecha de corte ${resultado.parametros.fechaCorte}, plazo de ${resultado.parametros.plazo} días hábiles y umbral de ${resultado.parametros.umbral}.`,
        ]
      );
    } else {
      ocultarAlerta();
    }

    return true;
  }

  function renderizarResultados(resultado) {
    const { indicadores, parametros, priorizarHoy, porGerencia, reclamos, rechazados } = resultado;

    // 1. KPIs
    dom.kpiTotal.textContent = String(indicadores.total);
    dom.kpiTotalMeta.textContent =
      rechazados.length === 1
        ? '1 fila rechazada'
        : `${rechazados.length} filas rechazadas`;

    dom.kpiAbiertos.textContent = String(indicadores.abiertos);
    dom.kpiAbiertosMeta.textContent = `${indicadores.enPlazo} en plazo holgado`;

    dom.kpiVencidos.textContent = String(indicadores.vencidos);
    dom.kpiPorVencer.textContent = String(indicadores.porVencer);
    dom.kpiPorVencerMeta.textContent =
      parametros.umbral === 1
        ? '≤ 1 día hábil restante'
        : `≤ ${parametros.umbral} días hábiles restantes`;

    if (indicadores.porcentajeAtendidosEnPlazo === null) {
      dom.kpiAtendidosPct.textContent = 'N/A';
      dom.kpiAtendidosMeta.textContent = 'Sin reclamos atendidos';
    } else {
      dom.kpiAtendidosPct.textContent = `${indicadores.porcentajeAtendidosEnPlazo.toFixed(1)}%`;
      dom.kpiAtendidosMeta.textContent = `${indicadores.atendidosEnPlazo} de ${indicadores.atendidos} atendidos`;
    }

    // 2. Priorizar hoy
    renderizarPriorizarHoy(priorizarHoy);

    // 3. Gráfico por gerencia
    renderizarGraficoGerencias(porGerencia);

    // 4. Filtros y tabla principal
    dom.tableContextSubtitle.textContent = `Corte: ${parametros.fechaCorte} · Plazo: ${parametros.plazo} días hábiles · Umbral "Por vencer": ≤ ${parametros.umbral} · Feriados excluidos: ${parametros.feriados.size}`;
    poblarFiltroGerencias(reclamos);
    aplicarFiltrosYRenderizarTabla();

    // 5. Filas rechazadas
    renderizarFilasRechazadas(rechazados);
  }

  function renderizarPriorizarHoy(lista) {
    dom.priorizarCount.textContent =
      lista.length === 1 ? '1 alerta' : `${lista.length} alertas`;
    dom.priorizarContainer.textContent = '';

    if (lista.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const h3 = document.createElement('h3');
      h3.textContent = 'Sin reclamos vencidos ni por vencer';
      const p = document.createElement('p');
      p.textContent = 'Todos los reclamos abiertos se encuentran con margen holgado dentro del plazo.';
      empty.append(h3, p);
      dom.priorizarContainer.appendChild(empty);
      return;
    }

    const ul = document.createElement('ul');
    ul.className = 'priority-list';

    for (const item of lista) {
      const li = document.createElement('li');
      const esVencido = item.estado === Logic.ESTADOS.VENCIDO;
      li.className = `priority-item ${esVencido ? 'is-vencido' : 'is-por-vencer'}`;

      const main = document.createElement('div');
      main.className = 'priority-main';

      const top = document.createElement('div');
      top.className = 'priority-top';

      const idEl = document.createElement('span');
      idEl.className = 'priority-id';
      idEl.textContent = item.id;

      const badge = document.createElement('span');
      badge.className = claseBadgePorEstado(item.estado);
      badge.textContent = item.estado;

      top.append(idEl, badge);

      const meta = document.createElement('span');
      meta.className = 'priority-meta';
      meta.textContent = `${item.gerencia} · ${item.tipo} · Recibido ${item.fecha_recepcion}`;

      main.append(top, meta);

      const right = document.createElement('div');
      right.className = 'priority-right';

      const days = document.createElement('span');
      days.className = 'priority-days';
      days.textContent = item.detallePlazo;

      const usados = document.createElement('span');
      usados.className = 'field-hint';
      usados.textContent = `${item.diasHabilesUsados} d. hábiles usados`;

      right.append(days, usados);

      li.append(main, right);
      ul.appendChild(li);
    }

    dom.priorizarContainer.appendChild(ul);
  }

  function renderizarGraficoGerencias(porGerencia) {
    dom.chartGerencias.textContent = '';

    if (porGerencia.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const p = document.createElement('p');
      p.textContent = 'No hay reclamos válidos para graficar por gerencia.';
      empty.appendChild(p);
      dom.chartGerencias.appendChild(empty);
      return;
    }

    const maxTotal = Math.max(...porGerencia.map((g) => g.total), 1);

    for (const g of porGerencia) {
      const row = document.createElement('div');
      row.className = 'chart-row';

      const head = document.createElement('div');
      head.className = 'chart-row-head';

      const name = document.createElement('span');
      name.className = 'chart-gerencia';
      name.textContent = g.gerencia;

      const counts = document.createElement('span');
      counts.className = 'chart-counts';
      const alertas = g.vencidos + g.porVencer;
      counts.textContent =
        alertas > 0
          ? `${g.total} total (${g.vencidos} venc. · ${g.porVencer} por vencer)`
          : `${g.total} total`;

      head.append(name, counts);

      const track = document.createElement('div');
      track.className = 'chart-track';
      track.setAttribute(
        'title',
        `${g.gerencia}: ${g.vencidos} vencidos, ${g.porVencer} por vencer, ${g.enPlazo} en plazo, ${g.atendidosEnPlazo} atendidos en plazo, ${g.atendidosFueraPlazo} atendidos fuera de plazo`
      );

      const segmentos = [
        { count: g.vencidos, cls: 'seg-vencido', label: 'Vencido' },
        { count: g.porVencer, cls: 'seg-por-vencer', label: 'Por vencer' },
        { count: g.enPlazo, cls: 'seg-en-plazo', label: 'En plazo' },
        { count: g.atendidosEnPlazo, cls: 'seg-atendido-ok', label: 'Atendido en plazo' },
        {
          count: g.atendidosFueraPlazo,
          cls: 'seg-atendido-late',
          label: 'Atendido fuera de plazo',
        },
      ];

      for (const seg of segmentos) {
        if (seg.count <= 0) continue;
        const bar = document.createElement('div');
        bar.className = `chart-seg ${seg.cls}`;
        bar.style.width = `${(seg.count / maxTotal) * 100}%`;
        bar.setAttribute('title', `${seg.label}: ${seg.count}`);
        track.appendChild(bar);
      }

      row.append(head, track);
      dom.chartGerencias.appendChild(row);
    }
  }

  function poblarFiltroGerencias(reclamos) {
    const seleccionActual = dom.filtroGerencia.value;
    const gerencias = Array.from(new Set(reclamos.map((r) => r.gerencia))).sort((a, b) =>
      a.localeCompare(b, 'es')
    );

    dom.filtroGerencia.textContent = '';
    const optTodas = document.createElement('option');
    optTodas.value = 'Todas';
    optTodas.textContent = 'Todas las gerencias';
    dom.filtroGerencia.appendChild(optTodas);

    for (const g of gerencias) {
      const opt = document.createElement('option');
      opt.value = g;
      opt.textContent = g;
      dom.filtroGerencia.appendChild(opt);
    }

    if (gerencias.includes(seleccionActual)) {
      dom.filtroGerencia.value = seleccionActual;
    } else {
      dom.filtroGerencia.value = 'Todas';
    }
  }

  function aplicarFiltrosYRenderizarTabla() {
    if (!state.resultado) return;

    const filtrados = Logic.filtrarReclamos(state.resultado.reclamos, {
      estado: dom.filtroEstado.value,
      gerencia: dom.filtroGerencia.value,
      busqueda: dom.filtroBusqueda.value,
    });

    state.visibles = filtrados;
    dom.viewCounter.textContent = `Mostrando ${filtrados.length} de ${state.resultado.reclamos.length}`;
    dom.btnExportarCsv.disabled = filtrados.length === 0;

    dom.tbodyReclamos.textContent = '';

    if (filtrados.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 9;
      td.className = 'empty-state';
      td.textContent = 'No hay reclamos que coincidan con los filtros seleccionados.';
      tr.appendChild(td);
      dom.tbodyReclamos.appendChild(tr);
      return;
    }

    for (const r of filtrados) {
      const tr = document.createElement('tr');

      const tdId = document.createElement('td');
      tdId.className = 'cell-mono';
      tdId.textContent = r.id;

      const tdRec = document.createElement('td');
      tdRec.className = 'cell-mono';
      tdRec.textContent = r.fecha_recepcion;

      const tdGer = document.createElement('td');
      tdGer.textContent = r.gerencia;

      const tdTrim = document.createElement('td');
      tdTrim.className = 'cell-mono';
      tdTrim.textContent = r.trimestre;

      const tdTipo = document.createElement('td');
      tdTipo.textContent = r.tipo;

      const tdAtencion = document.createElement('td');
      tdAtencion.className = 'cell-mono';
      tdAtencion.textContent = r.fecha_atencion || '—';

      const tdDias = document.createElement('td');
      tdDias.className = 'cell-num';
      tdDias.textContent = String(r.diasHabilesUsados);

      const tdDetalle = document.createElement('td');
      tdDetalle.className = 'cell-detail';
      tdDetalle.textContent = r.detallePlazo;

      const tdEstado = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = claseBadgePorEstado(r.estado);
      badge.textContent = r.estado;
      tdEstado.appendChild(badge);

      tr.append(tdId, tdRec, tdGer, tdTrim, tdTipo, tdAtencion, tdDias, tdDetalle, tdEstado);
      dom.tbodyReclamos.appendChild(tr);
    }
  }

  function renderizarFilasRechazadas(rechazados) {
    dom.tbodyReclamosRechazados.textContent = '';

    if (rechazados.length === 0) {
      dom.rejectedSection.hidden = true;
      return;
    }

    dom.rejectedSection.hidden = false;
    dom.rejectedCountBadge.textContent =
      rechazados.length === 1 ? '1 rechazada' : `${rechazados.length} rechazadas`;

    for (const item of rechazados) {
      const tr = document.createElement('tr');

      const tdFila = document.createElement('td');
      tdFila.className = 'cell-mono';
      tdFila.textContent = `Fila ${item.fila}`;

      const tdId = document.createElement('td');
      tdId.className = 'cell-mono';
      tdId.textContent = item.id;

      const tdMotivos = document.createElement('td');
      if (item.motivos.length === 1) {
        tdMotivos.textContent = item.motivos[0];
        tdMotivos.style.color = 'var(--st-vencido-text)';
      } else {
        const ul = document.createElement('ul');
        ul.className = 'motivo-list';
        for (const m of item.motivos) {
          const li = document.createElement('li');
          li.textContent = m;
          ul.appendChild(li);
        }
        tdMotivos.appendChild(ul);
      }

      tr.append(tdFila, tdId, tdMotivos);
      dom.tbodyReclamosRechazados.appendChild(tr);
    }
  }

  async function cargarDatosDeEjemplo() {
    let textoCSV = Sample.CSV_EJEMPLO_FALLBACK;
    try {
      const resp = await fetch('data/reclamos_ejemplo.csv', { cache: 'no-store' });
      if (resp.ok) {
        const texto = await resp.text();
        if (texto.trim().length > 0) {
          textoCSV = texto;
        }
      }
    } catch (_err) {
      // Al abrir index.html con file:// el navegador puede bloquear fetch; usamos el respaldo idéntico.
    }

    const parsed = Logic.parsearCSV(textoCSV);
    if (!parsed.ok) {
      mostrarAlerta('error', 'No se pudieron cargar los datos de ejemplo.', [parsed.error]);
      return;
    }

    state.registrosCrudos = parsed.registros;
    state.fuente = 'Datos de ejemplo (data/reclamos_ejemplo.csv)';

    dom.paramFechaCorte.value = Sample.FECHA_CORTE_EJEMPLO;
    dom.paramPlazo.value = '5';
    dom.paramUmbral.value = '2';
    if (!dom.paramFeriados.value.trim()) {
      dom.paramFeriados.value = Sample.FERIADOS_POR_DEFECTO.join(', ');
    }

    dom.filtroEstado.value = 'Todos';
    dom.filtroGerencia.value = 'Todas';
    dom.filtroBusqueda.value = '';

    actualizarContadoresCarga();
    ejecutarAnalisis(true);
  }

  function procesarArchivoCSV(file) {
    if (!file) return;

    const lector = new FileReader();
    lector.onload = () => {
      const contenido = typeof lector.result === 'string' ? lector.result : '';
      const parsed = Logic.parsearCSV(contenido);
      if (!parsed.ok) {
        mostrarAlerta('error', `Error al leer "${file.name}":`, [parsed.error]);
        return;
      }

      state.registrosCrudos = parsed.registros;
      state.fuente = `Archivo: ${file.name}`;
      dom.dropzoneLabel.textContent = `Archivo cargado: ${file.name}`;
      dom.filtroEstado.value = 'Todos';
      dom.filtroGerencia.value = 'Todas';
      dom.filtroBusqueda.value = '';

      actualizarContadoresCarga();
      ejecutarAnalisis(true);
    };

    lector.onerror = () => {
      mostrarAlerta('error', 'No se pudo leer el archivo seleccionado.', [
        'Verifica los permisos del archivo e inténtalo nuevamente.',
      ]);
    };

    lector.readAsText(file, 'UTF-8');
  }

  function manejarRegistroManual(evento) {
    evento.preventDefault();

    const paramsCheck = Logic.validarParametros(leerParametrosUI());
    if (!paramsCheck.ok) {
      mostrarAlerta(
        'error',
        'Corrige primero los parámetros de evaluación antes de registrar el reclamo:',
        paramsCheck.errores
      );
      return;
    }

    const nuevoRegistro = {
      fila: state.registrosCrudos.length + 2,
      id: dom.recId.value.trim(),
      fecha_recepcion: dom.recFechaRecepcion.value.trim(),
      gerencia: dom.recGerencia.value.trim(),
      trimestre: dom.recTrimestre.value.trim(),
      tipo: dom.recTipo.value.trim(),
      fecha_atencion: dom.recFechaAtencion.value.trim(),
    };

    // Validamos el nuevo registro junto con los existentes para detectar IDs duplicados y todas las reglas
    const prueba = Logic.analizarReclamos(
      [...state.registrosCrudos, nuevoRegistro],
      leerParametrosUI()
    );

    const rechazoNuevo = prueba.rechazados.find((r) => r.registro === nuevoRegistro);
    if (rechazoNuevo) {
      mostrarAlerta('error', 'No se pudo registrar el reclamo:', rechazoNuevo.motivos);
      return;
    }

    state.registrosCrudos.push(nuevoRegistro);
    if (!state.fuente) {
      state.fuente = 'Registro manual';
    } else if (!state.fuente.includes('+ manual')) {
      state.fuente = `${state.fuente} + manual`;
    }

    dom.recId.value = '';
    dom.recFechaRecepcion.value = '';
    dom.recFechaAtencion.value = '';

    actualizarContadoresCarga();
    ejecutarAnalisis(false);
    mostrarAlerta('success', `Reclamo ${nuevoRegistro.id} agregado correctamente.`, [
      'Los indicadores y la tabla de urgencia se actualizaron.',
    ]);
  }

  function exportarVistaCSV() {
    if (!state.resultado || state.visibles.length === 0) return;

    const contenidoCSV = Logic.generarCSVExportacion(state.visibles);
    const blob = new Blob(['\uFEFF' + contenidoCSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `seguireclamos_vista_${state.resultado.parametros.fechaCorte}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  }

  function limpiarDatos() {
    state.registrosCrudos = [];
    state.fuente = '';
    state.resultado = null;
    state.visibles = [];
    dom.inputCsvFile.value = '';
    dom.dropzoneLabel.textContent = 'Arrastra tu archivo CSV aquí o haz clic para seleccionarlo';
    dom.resultsSection.hidden = true;
    dom.emptyOnboarding.hidden = false;
    ocultarAlerta();
    actualizarContadoresCarga();
  }

  function configurarTabs() {
    function activar(tab) {
      const esCsv = tab === 'csv';
      dom.tabCsv.setAttribute('aria-selected', String(esCsv));
      dom.tabForm.setAttribute('aria-selected', String(!esCsv));
      dom.panelCsv.hidden = !esCsv;
      dom.panelForm.hidden = esCsv;
    }

    dom.tabCsv.addEventListener('click', () => activar('csv'));
    dom.tabForm.addEventListener('click', () => activar('form'));
  }

  function obtenerAnioCorte() {
    const fecha = dom.paramFechaCorte.value.trim();
    if (Logic.esFechaISOValida(fecha)) {
      return Number(fecha.slice(0, 4));
    }
    return new Date().getFullYear();
  }

  function cargarFeriadosPeru(notificar = true) {
    const anio = obtenerAnioCorte();
    const lista = Logic.obtenerFeriadosPeru(anio);
    dom.paramFeriados.value = lista.map((f) => f.fecha).join(', ');

    if (notificar) {
      if (state.resultado) {
        ejecutarAnalisis(false);
      }
      mostrarAlerta(
        'info',
        `Feriados nacionales de Perú ${anio} cargados (${lista.length} fechas).`,
        ['Incluye los 14 feriados fijos de ley más Jueves Santo y Viernes Santo.']
      );
    }
  }

  function inicializar() {
    // Valores iniciales de parámetros
    dom.paramFechaCorte.value = fechaHoyISO();
    cargarFeriadosPeru(false);

    // Poblar tipos permitidos en guía y formulario
    dom.tiposPermitidosTexto.textContent = Logic.TIPOS_PERMITIDOS.join(' · ');
    for (const tipo of Logic.TIPOS_PERMITIDOS) {
      const opt = document.createElement('option');
      opt.value = tipo;
      opt.textContent = tipo;
      dom.recTipo.appendChild(opt);
    }

    // Poblar datalist de gerencias sugeridas
    for (const gerencia of Sample.GERENCIAS_SUGERIDAS) {
      const opt = document.createElement('option');
      opt.value = gerencia;
      dom.gerenciasDatalist.appendChild(opt);
    }

    configurarTabs();

    // Eventos de botones principales
    dom.btnUsarEjemplo.addEventListener('click', cargarDatosDeEjemplo);
    dom.btnOnboardingEjemplo.addEventListener('click', cargarDatosDeEjemplo);
    dom.btnAnalizar.addEventListener('click', () => ejecutarAnalisis(true));
    dom.btnLimpiar.addEventListener('click', limpiarDatos);
    dom.btnExportarCsv.addEventListener('click', exportarVistaCSV);
    dom.btnFeriadosPeru.addEventListener('click', () => cargarFeriadosPeru(true));
    dom.btnCloseAlert.addEventListener('click', ocultarAlerta);

    // Eventos de carga CSV (selector + drag and drop)
    dom.inputCsvFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) procesarArchivoCSV(file);
    });

    ['dragenter', 'dragover'].forEach((evt) => {
      dom.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dom.dropzone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'drop'].forEach((evt) => {
      dom.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dom.dropzone.classList.remove('is-dragover');
      });
    });

    dom.dropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) procesarArchivoCSV(file);
    });

    // Evento de registro manual
    dom.formReclamo.addEventListener('submit', manejarRegistroManual);

    // Eventos de filtros
    dom.filtroEstado.addEventListener('change', aplicarFiltrosYRenderizarTabla);
    dom.filtroGerencia.addEventListener('change', aplicarFiltrosYRenderizarTabla);
    dom.filtroBusqueda.addEventListener('input', aplicarFiltrosYRenderizarTabla);

    actualizarContadoresCarga();
  }

  inicializar();
})();
