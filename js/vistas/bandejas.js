/**
 * HU-40. Bandeja de revisión por nivel (Facultad, Posgrados, EFAD) y HU-45 CA1, bandeja de Virtualidad.
 * Se muestran en «Mis campos» para esos perfiles (menú E2: «Responsable de Campos y bandejas de revisión»).
 * Fuentes: E2 RF-CMA-CONF-001; RF-CMA-REV-001 a 003 y 005; E5 00:01:56.
 */
import * as repo from '../datos/repositorio.js';
import { filtrarPorAmbito } from '../nucleo/permisos.js';
import { perfilActivo, persona } from '../nucleo/sesion.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { catalogo } from '../flujo/maquina-estados.js';
import * as ui from '../componentes/ui.js';
import { NIVEL } from './campo-comun.js';
import { nivelRevisor, NOMBRE_NIVEL, disponibleParaNivel, pendienteDeVirtualizar, instanciaMoodle, NOMBRE_INSTANCIA } from '../servicios/revision.js';
import { TIPOS_CAI } from '../servicios/cai.js';

async function filasBase(pads) {
  const [programas, bitacora] = await Promise.all([repo.listar('programas'), repo.listar('bitacora')]);
  return pads.map((pad) => {
    const cambios = bitacora.filter((b) => b.pad === pad.id).sort((a, b) => String(b.fecha).localeCompare(a.fecha));
    return {
      ...pad, nivel: pad.tipoCampo === 'CAI' ? `CAI ${TIPOS_CAI[pad.tipoCAI] || ''}`.trim() : NIVEL(pad), nombrePrograma: pad.tipoCampo === 'CAI' ? (pad.programa === 'TRANSVERSAL' ? 'Transversal' : pad.oficina ? 'Oficina a cargo' : programas.find((x) => x.id === pad.programa)?.nombre || '—') : programas.find((x) => x.id === pad.programa)?.nombre || '—',
      nombreResponsable: persona(pad.responsable)?.nombreCompleto || pad.responsable || '—',
      ultimoCambio: cambios[0]?.fecha || pad.fechaActualizacion,
    };
  });
}

const kpis = (lista) => `<div class="rejilla rejilla--3" style="margin-bottom:16px">${lista.map(([ic, t, n]) =>
  `<div class="tarjeta tarjeta--compacta kpi"><span class="enc-campo__icono" style="width:48px;height:48px">${icono(ic, 24)}</span><div><p class="kpi__titulo">${t}</p><div class="kpi__valor">${n}</div></div></div>`).join('')}</div>`;

const columnasComunes = [
  { id: 'estado', titulo: 'Estado', ordenable: true, render: (f) => ui.chipEstado(f.estado) },
  { id: 'campo', titulo: 'Campo', ordenable: true, render: (f) => `<b>${esc(f.campo)}</b><br><small class="texto-3">${esc(f.codigo)} · ${esc(f.nivel)}</small>` },
  { id: 'nombrePrograma', titulo: 'Programa', ordenable: true },
  { id: 'nombreResponsable', titulo: 'Responsable', ordenable: true },
  { id: 'fechaAsignacion', titulo: 'Asignación', ordenable: true, render: (f) => fmtFecha(f.fechaAsignacion, false) },
  { id: 'ultimoCambio', titulo: 'Último cambio', ordenable: true, render: (f) => fmtFecha(f.ultimoCambio) },
];

/** HU-40: bandeja del revisor. */
export async function revision(cont) {
  const p = perfilActivo();
  const nivel = nivelRevisor(p);
  const pads = filtrarPorAmbito((await repo.listar('pads')).filter((x) => (x.tipoCampo || 'CADI') === 'CADI'));
  const disp = [];
  for (const pad of pads) if (await disponibleParaNivel(pad, nivel)) disp.push(pad);
  const filas = await filasBase(disp);
  cont.innerHTML = `${ui.migas([{ texto: 'Mis campos' }, { texto: 'Bandeja de revisión' }])}
    <header style="margin-bottom:16px"><h1 class="titulo-seccion" style="margin:0">Bandeja de revisión · nivel ${esc(NOMBRE_NIVEL[nivel] || '—')}</h1>
      <p class="subtitulo">${nivel === 'EFAD' ? 'PAD aprobados por el primer nivel, para revisar su estructura.' : nivel === 'POSGRADOS' ? 'CADI de Posgrado enviados a revisión.' : 'CADI de Pregrado enviados a revisión.'}
      ${ui.marca('DOCUMENTADO', 'E2 RF-CMA-CONF-001; RF-CMA-REV-001 a 003 y 005')} Orden de niveles Facultad → EFAD ${ui.marca('PROPUESTA_TECNICA', 'F-Q-01')}</p></header>
    ${kpis([['lupa', 'Por revisar', filas.length], ['historial', 'Reenviados tras observación', filas.filter((f) => f.estado === 'EN_REVISION_OBS').length], ['capas', 'Del ámbito del perfil', pads.length]])}
    <section class="tarjeta"><div id="tabla"></div></section>`;
  const estados = catalogo().filter((e) => filas.some((f) => f.estado === e.id));
  ui.montarTabla(cont.querySelector('#tabla'), {
    busqueda: { campos: ['campo', 'codigo', 'nombrePrograma', 'nombreResponsable'], placeholder: 'Buscar por campo, código, programa o responsable' },
    filtros: [
      { id: 'estado', etiqueta: 'Estado', opciones: estados.map((e) => ({ valor: e.id, texto: e.nombre })) },
      { id: 'nivel', etiqueta: 'Tipo', opciones: [...new Set(filas.map((f) => f.nivel))].map((n) => ({ valor: n, texto: `CADI ${n}` })) },
    ],
    columnas: [...columnasComunes,
      { id: 'acc', titulo: '', render: (f) => `<a class="btn btn--primario btn--sm" href="#/campos/${esc(f.id)}/revision">${icono('lupa', 15)}Revisar</a>` }],
    filas,
    vacio: `No hay PAD pendientes de revisión en el nivel ${NOMBRE_NIVEL[nivel] || ''}.`,
  });
}

/** HU-45 CA1 y CA2: bandeja de Virtualidad. */
export async function virtualidad(cont) {
  const [todos, correspondencias] = await Promise.all([repo.listar('pads'), repo.listar('correspondencias')]);
  const pads = filtrarPorAmbito(todos);
  const pend = [];
  for (const pad of pads) if (await pendienteDeVirtualizar(pad, correspondencias)) pend.push(pad);
  const virtualizados = pads.filter((x) => x.estado === 'APROBADO_VIRTUALIZADO');
  const filas = (await filasBase(pend)).map((f) => ({ ...f, instancia: f.tipoCampo === 'CAI' ? (NOMBRE_INSTANCIA[instanciaMoodle(f)] || 'Por seleccionar (CAI)') : instanciaMoodle(f) === 'POSGRADO' ? 'Moodle Posgrado' : 'Moodle Pregrado' }));
  cont.innerHTML = `${ui.migas([{ texto: 'Mis campos' }, { texto: 'Bandeja de Virtualidad' }])}
    <header style="margin-bottom:16px"><h1 class="titulo-seccion" style="margin:0">Bandeja de Virtualidad</h1>
      <p class="subtitulo">PAD aprobados pendientes de montar en Moodle y de registrar el ID del curso. ${ui.marca('DOCUMENTADO', 'E5 00:01:56; 00:15:29–00:15:56; RF-CMA-TAB-004, 005 y 008')}
      Responsable del registro ${ui.marca('REQUIERE_VALIDACION', 'F-Q-07')}</p></header>
    ${kpis([['enviar', 'Por virtualizar', filas.length], ['checkCirculo', 'Virtualizados', virtualizados.length], ['capas', 'Total del ámbito', pads.length]])}
    <section class="tarjeta"><div id="tabla"></div></section>`;
  ui.montarTabla(cont.querySelector('#tabla'), {
    busqueda: { campos: ['campo', 'codigo', 'nombrePrograma'], placeholder: 'Buscar por campo, código o programa' },
    filtros: [{ id: 'instancia', etiqueta: 'Instancia', opciones: [...new Set(filas.map((f) => f.instancia))].map((v) => ({ valor: v, texto: v })) },
      { id: 'tipoCampo', etiqueta: 'Tipo de campo', opciones: [{ valor: 'CADI', texto: 'CADI' }, { valor: 'CAI', texto: 'CAI (por validar, F-Q-20)' }] }],
    columnas: [...columnasComunes.slice(0, 4),
      { id: 'instancia', titulo: 'Instancia de destino', ordenable: true, render: (f) => `${ui.chip(f.instancia, f.instancia.endsWith('Posgrado') ? 'lila' : 'verde-claro')}${f.tipoCampo === 'CAI' ? ` ${ui.marca('REQUIERE_VALIDACION', 'Virtualización de CAI por validar (F-Q-20)')}` : ''}` },
      columnasComunes[5],
      { id: 'acc', titulo: '', render: (f) => `<a class="btn btn--primario btn--sm" href="#/campos/${esc(f.id)}/publicacion">${icono('enviar', 15)}Virtualizar</a>` }],
    filas,
    vacio: 'No hay PAD aprobados pendientes de virtualizar.',
  });
}

/** HU-58: bandeja de revisión del CAI (un solo nivel: Administrador CAI o Revisor General). */
export async function revisionCai(cont) {
  const pads = filtrarPorAmbito((await repo.listar('pads', { tipoCampo: 'CAI' })));
  const disp = [];
  for (const pad of pads) if (await disponibleParaNivel(pad, 'GENERAL')) disp.push(pad);
  const filas = await filasBase(disp);
  cont.innerHTML = `${ui.migas([{ texto: 'Mis campos' }, { texto: 'Bandeja de revisión CAI' }])}
    <header style="margin-bottom:16px"><h1 class="titulo-seccion" style="margin:0">Bandeja de revisión · CAI</h1>
      <p class="subtitulo">Rutas de Aprendizaje y CAI Genéricos enviados a revisión. ${ui.marca('DOCUMENTADO', 'E2 RF-CAI-ADM-007 y 008; RF-CMA-REV-001 a 006')}
      Un solo nivel de revisión en el prototipo ${ui.marca('INFORMACION_FALTANTE', 'Niveles y estado de aprobación del CAI por definir (F-Q-19)')}</p></header>
    ${kpis([['lupa', 'Por revisar', filas.length], ['historial', 'Reenviados tras observación', filas.filter((f) => f.estado === 'EN_REVISION_OBS').length], ['capas', 'CAI del ámbito', pads.length]])}
    <section class="tarjeta"><div id="tabla"></div></section>`;
  ui.montarTabla(cont.querySelector('#tabla'), {
    busqueda: { campos: ['campo', 'codigo', 'nombreResponsable'], placeholder: 'Buscar por campo, código o responsable' },
    filtros: [{ id: 'tipoCAI', etiqueta: 'Tipo de CAI', opciones: Object.entries(TIPOS_CAI).map(([v, t]) => ({ valor: v, texto: t })) }],
    columnas: [...columnasComunes.filter((c) => c.id !== 'nombrePrograma'),
      { id: 'acc', titulo: '', render: (f) => `<a class="btn btn--primario btn--sm" href="#/campos/${esc(f.id)}/revision">${icono('lupa', 15)}Revisar</a>` }],
    filas,
    vacio: 'No hay CAI pendientes de revisión.',
  });
}
