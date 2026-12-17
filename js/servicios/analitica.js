/**
 * Módulo de Analítica (HU-73 y HU-74): reportes del catálogo y tablero institucional CADI.
 * Fuentes: E2 RF-CMA-REP-001 a 009 y RF-CMA-TAB-001 a 010 con sus reglas 1 a 7 (p. 14–18) [DOCUMENTADO].
 * Todo se calcula con los JSON cargados y la bitácora; ningún conteo es fijo (regla 6).
 * Cruces, definiciones de cobertura y de «versión desactualizada» son [PROPUESTA TÉCNICA] por validar.
 */
import * as repo from '../datos/repositorio.js';
import * as cac from './cac.js';

const regla = async (id, def) => (await repo.listar('reglas', { id }))[0]?.valor ?? def;

/* ------------------------------------------------------------------ */
/* Tablero institucional CADI (RF-CMA-TAB-001 a 010)                   */
/* ------------------------------------------------------------------ */

/** Filas por PAD único (unión de Académico y PAD CADI del CMA por código) y registros CADI 1.9 sin PAD. */
export async function baseTablero() {
  const [acad, pads, programas, facultades, historico, cursos, parametrizaciones, incluyeV20] = await Promise.all([
    repo.listar('padAcademico'), repo.listar('pads'), repo.listar('programas'), repo.listar('facultades'),
    repo.listar('historicoCadi'), repo.listar('cursosMoodle'), repo.listar('parametrizaciones'), regla('cobertura-incluye-v20', false)]);
  const tiposCadi = await repo.listar('tiposCadi');
  const prog = (id) => programas.find((p) => p.id === id);
  const nombreFac = (id) => facultades.find((f) => f.id === id)?.nombre || '—';
  const cadi = pads.filter((p) => p.tipoCampo === 'CADI');
  const codigos = new Map();
  acad.filter((a) => !a.tipoCampo || a.tipoCampo === 'CADI').forEach((a) => codigos.set(a.codigo, { acad: a }));
  cadi.forEach((p) => codigos.set(p.codigo, { ...(codigos.get(p.codigo) || {}), cma: p }));
  const semillas = new Set(parametrizaciones.map((p) => p.semilla?.codigo).filter(Boolean));

  const filas = [...codigos.entries()].map(([codigo, { acad: a, cma }]) => {
    const programa = prog(cma?.programa || a?.programa);
    const facultad = cma?.facultad || programa?.facultad || null;
    const c10 = historico.find((h) => h.version === '1.0' && h.codigoAcademico === codigo) || null;
    const c19 = historico.find((h) => h.version === '1.9' && h.codigoAcademico === codigo) || null;
    const curso = cursos.find((c) => c.codigoPad === codigo || (cma && c.pad === cma.id));
    const idMoodle = cma?.idMoodle || curso?.idCursoMoodle || '';
    const conCadi = !!(c10 || c19 || (incluyeV20 && cma));
    return {
      clave: codigo, codigo, conPad: true, pad: a?.nombre || cma?.campo || '', facultad, nombreFacultad: nombreFac(facultad),
      programa: programa?.id || null, nombrePrograma: programa?.nombre || '—', nivel: programa?.nivel || a?.modalidad || (cma?.tipo === 'CADI_POSGRADO' ? 'POSGRADO' : 'PREGRADO'),
      tipo: tiposCadi.find((t) => t.id === cma?.tipoCadi)?.nombre || cma?.tipoCadi || '—', semilla: semillas.has(codigo), ubicacion: a?.ubicacionSemestral ?? cma?.ubicacionSemestral ?? '', creditos: a?.creditos ?? cma?.creditos ?? '',
      idMoodle, c10, c19, v20: cma || null, conCadi, padCma: cma?.id || null,
    };
  });
  const sinPad = historico.filter((h) => h.version === '1.9' && !codigos.has(h.codigoAcademico)).map((h) => ({
    clave: h.id, codigo: h.codigoAcademico || '', conPad: false, pad: '', facultad: h.facultad || null, nombreFacultad: h.facultad ? nombreFac(h.facultad) : 'Sin código académico',
    programa: null, nombrePrograma: '—', nivel: null, tipo: '—', semilla: false, ubicacion: '', creditos: '', idMoodle: '', c10: null, c19: h, v20: null, conCadi: true,
  }));
  return { filas, sinPad, incluyeV20 };
}

/** Criterios de «Análisis específico» (RF-CMA-TAB-002). */
export const ANALISIS = [
  { id: '', nombre: 'Todos los registros', f: () => true },
  { id: 'con-pad', nombre: 'Con PAD', f: (r) => r.conPad },
  { id: 'sin-pad', nombre: 'CADI 1.9 sin PAD', f: (r) => !r.conPad },
  { id: 'pad-con-cadi', nombre: 'PAD con CADI', f: (r) => r.conPad && !!(r.c10 || r.c19) },
  { id: 'pad-sin-cadi', nombre: 'PAD sin CADI 1.0 ni 1.9', f: (r) => r.conPad && !r.c10 && !r.c19 },
  { id: 'ambas', nombre: 'PAD con ambas versiones', f: (r) => r.conPad && !!r.c10 && !!r.c19 },
  { id: 'solo-10', nombre: 'PAD solo con CADI 1.0', f: (r) => r.conPad && !!r.c10 && !r.c19 },
  { id: 'solo-19', nombre: 'PAD solo con CADI 1.9', f: (r) => r.conPad && !r.c10 && !!r.c19 },
  { id: 'sin-moodle', nombre: 'PAD sin ID Moodle', f: (r) => r.conPad && !r.idMoodle },
  { id: 'cadi-sin-moodle', nombre: 'Con CADI pero sin ID Moodle', f: (r) => r.conPad && !!(r.c10 || r.c19) && !r.idMoodle },
  { id: 'v20', nombre: 'PAD versión 2.0', f: (r) => r.conPad && !!r.v20 },
];

/** Aplica los filtros del tablero (RF-CMA-TAB-001) a las filas con PAD y sin PAD. */
export function filtrar({ filas, sinPad }, { texto = '', nivel = '', facultad = '', analisis = '' } = {}) {
  const t = texto.trim().toLowerCase();
  const crit = ANALISIS.find((a) => a.id === analisis) || ANALISIS[0];
  return [...filas, ...sinPad].filter((r) => (!t || `${r.codigo} ${r.pad} ${r.c19?.codigoCadi || ''} ${r.c19?.nombre || ''}`.toLowerCase().includes(t))
    && (!nivel || r.nivel === nivel) && (!facultad || r.facultad === facultad) && crit.f(r));
}

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : 0);

/** Indicadores generales (RF-CMA-TAB-003) sobre los registros incluidos en la consulta (regla 2). */
export function indicadores(registros) {
  const p = registros.filter((r) => r.conPad);
  const con10 = p.filter((r) => r.c10).length; const con19 = p.filter((r) => r.c19).length;
  const ambas = p.filter((r) => r.c10 && r.c19).length; const cubiertos = p.filter((r) => r.conCadi).length;
  const moodle = p.filter((r) => r.idMoodle).length;
  return {
    total: p.length, con10, con19, ambas, sinCadi: p.length - cubiertos, sinPad: registros.filter((r) => !r.conPad).length,
    cobertura: pct(cubiertos, p.length), moodle, coberturaMoodle: pct(moodle, p.length), v20: p.filter((r) => r.v20).length,
    soloV10: p.filter((r) => r.c10 && !r.c19).length, soloV19: p.filter((r) => !r.c10 && r.c19).length,
    cadiConMoodle: p.filter((r) => r.conCadi && r.idMoodle).length, cadiSinMoodle: p.filter((r) => r.conCadi && !r.idMoodle).length,
    sinCadiConMoodle: p.filter((r) => !r.conCadi && r.idMoodle).length, sinCadiSinMoodle: p.filter((r) => !r.conCadi && !r.idMoodle).length,
  };
}

/** Comparativo por facultad (RF-CMA-TAB-005). Los CADI 1.9 sin código académico se excluyen (regla 4). */
export function porFacultad(registros, orden = 'pad') {
  const g = new Map();
  registros.filter((r) => r.conPad && r.facultad).forEach((r) => {
    const x = g.get(r.facultad) || { facultad: r.facultad, nombre: r.nombreFacultad, pad: 0, cadi: 0, moodle: 0 };
    x.pad += 1; if (r.conCadi) x.cadi += 1; if (r.idMoodle) x.moodle += 1; g.set(r.facultad, x);
  });
  const lista = [...g.values()].map((x) => ({ ...x, cobertura: pct(x.cadi, x.pad), coberturaMoodle: pct(x.moodle, x.pad) }));
  const cmp = { pad: (a, b) => b.pad - a.pad, cadi: (a, b) => a.cobertura - b.cobertura, moodle: (a, b) => a.coberturaMoodle - b.coberturaMoodle }[orden];
  return lista.sort((a, b) => cmp(a, b) || a.nombre.localeCompare(b.nombre, 'es'));
}

/** Distribución de estados (RF-CMA-TAB-006) para CADI 1.9 y para la versión 2.0 del CMA. */
export const ESTADOS_TABLERO = ['EN_EDICION', 'EN_REVISION', 'OBSERVADO', 'EN_REVISION_OBS', 'APROBADO', 'APROBADO_EFAD', 'APROBADO_FACULTAD', 'APROBADO_VIRTUALIZADO'];
export function distribucionEstados(registros, version = '1.9') {
  const estados = registros.map((r) => (version === '1.9' ? r.c19?.estadoCadi : r.v20?.estado)).filter(Boolean);
  const total = estados.length;
  const otros = [...new Set(estados.filter((e) => !ESTADOS_TABLERO.includes(e)))];
  return { total, filas: [...ESTADOS_TABLERO, ...otros].map((e) => ({ estado: e, n: estados.filter((x) => x === e).length, pct: pct(estados.filter((x) => x === e).length, total) })) };
}

/** Reporte de PAD por programa (RF-CMA-TAB-009 y 010). */
export async function reportePrograma(programa) {
  const base = await baseTablero();
  const filas = base.filas.filter((r) => r.programa === programa);
  const ind = indicadores(filas);
  return {
    filas, indicadores: { ...ind, semilla: filas.filter((r) => r.semilla).length },
    estados19: distribucionEstados(filas, '1.9'), estados20: distribucionEstados(filas, '2.0'),
    hallazgos: [
      ind.sinCadi ? `${ind.sinCadi} PAD del programa sin CADI 1.0 ni 1.9.` : '',
      filas.filter((r) => r.conCadi && !r.idMoodle).length ? `${filas.filter((r) => r.conCadi && !r.idMoodle).length} PAD con CADI sin identificador Moodle.` : '',
      filas.filter((r) => r.c19 && !r.v20).length ? `${filas.filter((r) => r.c19 && !r.v20).length} PAD con CADI 1.9 aún sin versión 2.0 en el CMA.` : '',
    ].filter(Boolean),
  };
}

/** Exporta filas a CSV (regla 7: corresponde a los filtros). Devuelve el texto. */
export function csv(columnas, filas) {
  const celda = (v) => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return `\ufeff${[columnas.map((c) => celda(c.titulo)).join(','), ...filas.map((f) => columnas.map((c) => celda(c.valor(f))).join(','))].join('\r\n')}`;
}
export function descargar(nombre, contenido, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------------------------------------------ */
/* Reportes del catálogo (RF-CMA-REP-002 a 008)                        */
/* ------------------------------------------------------------------ */

const dias = (iso, hoy = new Date()) => Math.floor((hoy - new Date(iso)) / 86400000);

/** Actividades de todas las planeaciones (CADI, CAI y CAC) con su PAD, para recursos y lugares. */
async function actividadesTodas() {
  const [planes, planesCac] = await Promise.all([repo.listar('planeaciones'), repo.listar('planeacionesCac')]);
  const out = [];
  planes.forEach((p) => {
    (p.actividades || []).forEach((a) => out.push({ pad: p.pad, tipoCampo: p.tipoCampo, act: a, fecha: a.fechaActualizacion || p.fechaActualizacion || p.fechaCreacion }));
    (p.momentos || []).forEach((m) => (m.actividades || []).forEach((a) => out.push({ pad: p.pad, tipoCampo: 'CAI', act: a, momento: m.nombre, fecha: p.fechaActualizacion || p.fechaCreacion })));
  });
  planesCac.forEach((p) => (p.momentos || []).forEach((m) => (m.experiencias || []).forEach((e) => (e.actividades || []).forEach((a) =>
    out.push({ pad: p.pad, tipoCampo: 'CAC', act: a, momento: m.nombre, experiencia: e.nombre, fecha: p.fechaActualizacion || p.fechaCreacion })))));
  return out;
}

/** Lugares de una actividad, en cualquiera de las formas de CADI (lugares), CAI (semanas) y CAC (sesiones). */
function lugaresDe(a) {
  const l = [...(a.lugares || [])];
  (a.semanas || []).forEach((s) => (s.lugares || (s.lugar ? [s.lugar] : [])).forEach((x) => l.push(x)));
  (a.sesiones || []).forEach((s) => (s.lugares || (s.lugar ? [s.lugar] : [])).forEach((x) => l.push(x)));
  return l.filter((x) => x && (x.grupo || x.opcion));
}

export async function generarReporte(id, params = {}) {
  const [pads, personas, estados] = await Promise.all([repo.listar('pads'), repo.listar('funcionarios'), repo.listar('estados')]);
  const nombre = (pid) => personas.find((p) => p.id === pid)?.nombreCompleto || pid || '—';
  const nEstado = (c) => estados.find((e) => e.codigo === c)?.nombre || c;
  const campo = (p) => `${p.codigo} · ${p.campo}`;
  switch (id) {
    case 'estado-edicion':
      return {
        columnas: [{ id: 'pad', titulo: 'PAD' }, { id: 'tipo', titulo: 'Campo' }, { id: 'estado', titulo: 'Estado' }, { id: 'creado', titulo: 'Creación' }, { id: 'actualizado', titulo: 'Última edición' }, { id: 'usuario', titulo: 'Usuario de la última edición' }],
        filas: pads.map((p) => ({ pad: campo(p), tipo: p.tipoCampo, estado: nEstado(p.estado), creado: p.fechaCreacion, actualizado: p.fechaActualizacion, usuario: nombre(p.usuarioActualizacion) })),
        fechas: ['creado', 'actualizado'],
      };
    case 'cgca-sin-enlace': {
      const [recursos, proveedores] = await Promise.all([repo.listar('recursosCgca'), repo.listar('proveedores')]);
      const sinUrl = recursos.filter((r) => !String(r.url || '').trim());
      const acts = await actividadesTodas();
      const filas = sinUrl.map((r) => ({ recurso: `${r.codigo || r.idOrigen} · ${r.titulo}`, proveedor: proveedores.find((p) => p.id === r.proveedor)?.nombre || '—', estado: r.estado, uso: 'Catálogo CGCA' }));
      acts.forEach(({ pad, act }) => (act.recursos || []).filter((x) => x.tipo === 'CGCA' && (!String(x.url || '').trim() || sinUrl.some((r) => r.id === x.ref))).forEach((x) => {
        const p = pads.find((y) => y.id === pad);
        filas.push({ recurso: x.nombre || x.ref, proveedor: '—', estado: '—', uso: `Actividad «${act.nombre || act.id}» de ${p ? campo(p) : pad}` });
      }));
      return { columnas: [{ id: 'recurso', titulo: 'Recurso' }, { id: 'proveedor', titulo: 'Proveedor' }, { id: 'estado', titulo: 'Estado' }, { id: 'uso', titulo: 'Dónde aparece' }], filas };
    }
    case 'campos-vacios': {
      const oblig = await regla('obligatorios-pad-cadi', []);
      const etiquetas = { tipo: 'Tipo de PAD', tipoCadi: 'Tipo de CADI', parametrizacion: 'Parametrización', campo: 'Nombre del campo', codigo: 'Código', facultad: 'Facultad', programa: 'Programa', creditos: 'Créditos', ubicacionSemestral: 'Ubicación semestral', responsable: 'Responsable' };
      const filas = [];
      pads.filter((p) => p.tipoCampo === 'CADI').forEach((p) => oblig.filter((k) => !(k === 'tipoCadi' && p.tipo === 'CADI_POSGRADO'))
        .filter((k) => p[k] === null || p[k] === undefined || p[k] === '').forEach((k) => filas.push({ pad: campo(p), estado: nEstado(p.estado), campo: etiquetas[k] || k })));
      return { columnas: [{ id: 'pad', titulo: 'PAD' }, { id: 'estado', titulo: 'Estado' }, { id: 'campo', titulo: 'Campo obligatorio vacío' }], filas, nota: 'Lista de obligatorios: regla de prueba «obligatorios-pad-cadi» (por validar).' };
    }
    case 'historial-estados': {
      const [bit] = await Promise.all([repo.listar('bitacora')]);
      const eds = repo.ediciones();
      const filas = pads.map((p) => {
        const cambios = bit.filter((b) => b.pad === p.id).sort((a, b) => a.fecha.localeCompare(b.fecha));
        return { pad: campo(p), estado: nEstado(p.estado), versiones: p.version || 1, cambios: cambios.length, ediciones: eds.filter((e) => e.pad === p.id).length,
          recorrido: cambios.map((c) => nEstado(c.estadoNuevo)).join(' → ') || '—' };
      });
      const periodos = {};
      bit.forEach((b) => { const k = (b.fecha || '').slice(0, 7); if (k) periodos[k] = (periodos[k] || 0) + 1; });
      return {
        columnas: [{ id: 'pad', titulo: 'PAD' }, { id: 'estado', titulo: 'Estado actual' }, { id: 'versiones', titulo: 'Versiones' }, { id: 'cambios', titulo: 'Cambios de estado' }, { id: 'ediciones', titulo: 'Ediciones en la sesión' }, { id: 'recorrido', titulo: 'Recorrido de estados' }],
        filas, periodos: Object.entries(periodos).sort().map(([periodo, n]) => ({ periodo, n })),
        nota: 'Las ediciones se cuentan desde el inicio de la sesión de demostración (no hay histórico de ediciones en los datos de prueba).',
      };
    }
    case 'sin-edicion': {
      const limite = Number(params.dias ?? await regla('dias-sin-edicion', 30));
      const filas = pads.map((p) => ({ pad: campo(p), estado: nEstado(p.estado), actualizado: p.fechaActualizacion, dias: dias(p.fechaActualizacion), responsable: nombre(p.responsable) }))
        .filter((f) => f.dias >= limite).sort((a, b) => b.dias - a.dias);
      return { columnas: [{ id: 'pad', titulo: 'PAD' }, { id: 'estado', titulo: 'Estado' }, { id: 'actualizado', titulo: 'Última edición' }, { id: 'dias', titulo: 'Días sin edición' }, { id: 'responsable', titulo: 'Responsable' }], filas, fechas: ['actualizado'], limite };
    }
    case 'version-desactualizada': {
      const acad = await repo.listar('padAcademico');
      const comparar = [['campo', 'nombre', 'Nombre'], ['creditos', 'creditos', 'Créditos'], ['ubicacionSemestral', 'ubicacionSemestral', 'Ubicación semestral'], ['prerrequisitos', 'prerrequisitos', 'Prerrequisitos']];
      const filas = [];
      pads.forEach((p) => {
        const a = acad.find((x) => x.codigo === p.codigo); if (!a) return;
        comparar.forEach(([kc, ka, et]) => {
          const vc = JSON.stringify(p[kc] ?? ''); const va = JSON.stringify(a[ka] ?? '');
          if (vc !== va) filas.push({ pad: campo(p), campo: et, cma: Array.isArray(p[kc]) ? p[kc].join(', ') : p[kc], academico: Array.isArray(a[ka]) ? a[ka].join(', ') : a[ka] });
        });
      });
      return { columnas: [{ id: 'pad', titulo: 'PAD' }, { id: 'campo', titulo: 'Campo' }, { id: 'cma', titulo: 'Valor en el CMA' }, { id: 'academico', titulo: 'Valor vigente en Académico' }], filas,
        nota: 'Interpretación del prototipo: un campo está desactualizado cuando difiere del PAD vigente en el Sistema Académico (por validar).' };
    }
    case 'lugares': {
      const variante = params.variante || 'V20';
      const anio = { CADI_2025: 2025, CADI_2026: 2026 }[variante];
      const acts = (await actividadesTodas()).filter((x) => !anio || String(x.fecha || '').startsWith(String(anio)));
      const grupos = await repo.listar('gruposLugar');
      const nGrupo = (g) => grupos.find((x) => x.id === g)?.nombre || g || '—';
      const filas = [];
      acts.forEach(({ pad, tipoCampo, act, momento, experiencia }) => lugaresDe(act).forEach((l) => {
        const p = pads.find((y) => y.id === pad);
        filas.push({ pad: p ? campo(p) : pad, tipo: tipoCampo, actividad: [momento, experiencia, act.nombre || act.id].filter(Boolean).join(' › '), grupo: nGrupo(l.grupo), lugar: l.opcion || l.nombre || '—' });
      }));
      const resumen = {};
      filas.forEach((f) => { const k = `${f.grupo} · ${f.lugar}`; resumen[k] = (resumen[k] || 0) + 1; });
      return { columnas: [{ id: 'pad', titulo: 'PAD' }, { id: 'tipo', titulo: 'Campo' }, { id: 'actividad', titulo: 'Actividad' }, { id: 'grupo', titulo: 'Grupo de lugar' }, { id: 'lugar', titulo: 'Lugar' }],
        filas, resumen: Object.entries(resumen).sort((a, b) => b[1] - a[1]).map(([lugar, n]) => ({ lugar, n })),
        nota: 'Las variantes CADI 2025 y CADI 2026 filtran por el año de la última edición de la planeación; su alcance exacto está por validar.' };
    }
    default: return null;
  }
}

/** Avance del CAC, reexportado para la guía de demostración. */
export const avanceCac = cac.avance;
