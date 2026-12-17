/**
 * Menú «Credenciales» (M00): bandeja de Vo. Bo. de las solicitudes de reconocimiento del CAC (HU-71) y
 * consulta de solicitudes y reconocimientos generados (HU-70, HU-72).
 * BPMN CAC_CMA30: T_E05, T_E06, T_E07, G_E04. Fuentes: E2 RF-CAC-MIC-016 (p. 62).
 * Orden, firma digital y devolución [INFORMACIÓN FALTANTE] (F-Q-30).
 */
import * as repo from '../datos/repositorio.js';
import { perfilActivo, persona, personaActiva } from '../nucleo/sesion.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as rec from '../servicios/reconocimiento.js';
import { formatoHtml, tarjetaRec } from './cac-cierre.js';

const FIRMANTES = rec.ORDEN_VOBO.map((o) => o.rol);
const migasBase = [{ texto: 'Credenciales', ruta: '#/credenciales' }];

async function datos() {
  const p = perfilActivo();
  const [sols, pads, pls, gen] = await Promise.all([repo.listar('solicitudesReconocimiento'), repo.listar('pads', { tipoCampo: 'CAC' }), repo.listar('planeacionesCac'), repo.listar('reconocimientosCac')]);
  const enAmbito = (padId) => {
    const pad = pads.find((x) => x.id === padId);
    if (!pad) return false;
    if (p.grupo === 'LiderCAC') return pad.responsable === p.persona;
    if (p.ambito?.facultad) return pad.facultad === p.ambito.facultad;
    return true;
  };
  const momento = (s) => pls.find((x) => x.pad === s.pad)?.momentos?.find((m) => m.id === s.momento);
  return { p, pads, sols: sols.filter((s) => enAmbito(s.pad)), gen: gen.filter((g) => enAmbito(g.pad)), momento, todas: sols };
}

const estadoChip = (s) => ui.chip(rec.ESTADOS[s.estado]?.nombre || s.estado, rec.ESTADOS[s.estado]?.tono || 'gris');

export async function bandeja(cont) {
  const { p, pads, sols, gen, todas } = await datos();
  const firmante = FIRMANTES.includes(p.grupo);
  const turno = sols.filter((s) => rec.turnoVobo(s)?.rol === p.grupo);
  const lista = firmante ? turno : sols;
  const pad = (id) => pads.find((x) => x.id === id);
  cont.innerHTML = `${ui.migas([{ texto: 'Credenciales' }])}
    ${ui.encabezadoCampo({ icono: 'insignia', rotulo: 'Microcredenciales e insignias digitales del CAC', titulo: firmante ? 'Bandeja de Vo. Bo.' : 'Credenciales',
      subtitulo: firmante ? 'Solicitudes que esperan su firma, nombre y cargo en el orden del formato' : 'Solicitudes de reconocimiento y reconocimientos generados',
      chips: [ui.chipDato('Perfil', p.rotulo), ui.marca('DOCUMENTADO', 'E2 RF-CAC-MIC-016'), ui.marca('INFORMACION_FALTANTE', 'Orden, firma digital y devolución (F-Q-30)')] })}
    ${firmante ? `<div class="fila" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">${rec.ORDEN_VOBO.map((o, i) => ui.chip(`${i + 1}. ${o.nombre}`, o.rol === p.grupo ? 'verde' : 'gris')).join(' ')}</div>` : ''}
    <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('lista')}${firmante ? `Pendientes de su Vo. Bo. (${turno.length})` : `Solicitudes (${sols.length})`}</h3><div id="tabla"></div></section>
    ${firmante ? `<section class="tarjeta"><h3 class="tarjeta__titulo">${icono('historial')}Firmadas por usted</h3><div id="tabla-firmadas"></div></section>` : ''}
    ${!firmante ? `<section class="tarjeta"><h3 class="tarjeta__titulo">${icono('chispa')}Reconocimientos generados (${gen.length}) ${ui.marca('INFORMACION_FALTANTE', 'Emisión simulada (F-Q-31)')}</h3>
      ${gen.length ? `<div class="rejilla rejilla--3">${gen.map((g) => tarjetaRec(g, null, todas)).join('')}</div>` : '<p class="texto-3">Aún no se han generado reconocimientos: se generan al publicar el CAC (HU-72).</p>'}</section>` : ''}`;
  const columnas = [
    { id: 'tipo', titulo: 'Tipo', render: (s) => ui.chip(rec.TIPOS[s.tipo], s.tipo === 'MICROCREDENCIAL' ? 'verde-claro' : 'lila') },
    { id: 'nombre', titulo: 'Nombre', ordenable: true, render: (s) => `<a href="#/credenciales/${esc(s.id)}"><b>${esc(s.nombre || 'Sin nombre')}</b></a>` },
    { id: 'cac', titulo: 'CAC', render: (s) => `${esc(pad(s.pad)?.campo || s.pad)}<br><small class="texto-3">${esc(pad(s.pad)?.codigo || '')}</small>` },
    { id: 'solicitante', titulo: 'Solicitante', render: (s) => esc(s.solicitante?.nombre || '—') },
    { id: 'estado', titulo: 'Estado', render: (s) => `${estadoChip(s)}<br><small class="texto-3">${(s.vobos || []).length} de 3 Vo. Bo.</small>` },
    { id: 'acc', titulo: '', render: (s) => `<a class="btn btn--suave btn--sm" href="#/credenciales/${esc(s.id)}">${icono('flecha', 15)}${firmante && rec.turnoVobo(s)?.rol === p.grupo ? 'Revisar y firmar' : 'Ver'}</a>` },
  ];
  ui.montarTabla(cont.querySelector('#tabla'), { busqueda: { campos: ['nombre'], placeholder: 'Buscar por nombre…' }, columnas, filas: lista, vacio: firmante ? 'No hay solicitudes esperando su Vo. Bo.' : 'Sin solicitudes.' });
  if (firmante) ui.montarTabla(cont.querySelector('#tabla-firmadas'), { columnas, filas: sols.filter((s) => (s.vobos || []).some((v) => v.rol === p.grupo)), vacio: 'Aún no ha firmado solicitudes.' });
}

export async function detalle(cont, { sol }) {
  const { p, pads, sols, momento } = await datos();
  const s = sols.find((x) => x.id === sol);
  if (!s) {
    cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Solicitud' }])}<div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div><h2>Solicitud no disponible</h2><p>No existe o no está en el ámbito del perfil activo.</p></div></div>`;
    return;
  }
  const pad = pads.find((x) => x.id === s.pad);
  const turno = rec.turnoVobo(s);
  const miTurno = turno?.rol === p.grupo;
  const yo = personaActiva();
  cont.innerHTML = `${ui.migas([...migasBase, { texto: s.nombre || 'Solicitud' }])}
    ${ui.encabezadoCampo({ icono: 'insignia', rotulo: rec.TIPOS[s.tipo], titulo: s.nombre || 'Solicitud sin nombre', chips: [estadoChip(s), ui.chipDato('CAC', pad?.campo || s.pad), ui.chipDato('Vo. Bo.', `${(s.vobos || []).length} de 3`)] })}
    ${miTurno ? `<section class="tarjeta formulario-cac" id="panel-vobo"><h3 class="tarjeta__titulo">${icono('lapiz')}${esc(turno.nombre)} <span class="mono texto-3" style="font-size:12px">${turno.tarea}</span></h3>
      <p class="tarjeta__sub">Registre su firma, nombre y cargo. La firma es simulada. ${ui.marca('DOCUMENTADO', 'E2 RF-CAC-MIC-016: firma, nombre y cargo')} ${ui.marca('INFORMACION_FALTANTE', 'Firma digital real (F-Q-30)')}</p>
      <div class="rejilla rejilla--2">
        <div class="campo"><label for="v-nombre">Nombre<span class="obligatorio"></span></label><input class="control" id="v-nombre" value="${esc(yo?.nombreCompleto || '')}"></div>
        <div class="campo"><label for="v-cargo">Cargo<span class="obligatorio"></span></label><input class="control" id="v-cargo" value="${esc(yo?.cargo || '')}"></div>
      </div>
      <label class="fila" style="gap:8px;margin-top:8px"><input type="checkbox" id="v-firma"><span>Firmo la solicitud (firma simulada)</span></label>
      <div id="v-msg"></div>
      <div class="acciones-pie"><button class="btn btn--borde btn--peligro-texto" id="devolver">${icono('restablecer', 18)}Devolver</button><span style="flex:1"></span>
        <button class="btn btn--primario" id="vobo">${icono('check', 18)}Dar Vo. Bo.</button></div></section>`
      : s.estado === 'EN_VOBO' ? ui.aviso(`Espera el ${esc(turno?.nombre)}.`, '', 'reloj') : ''}
    ${formatoHtml(s, { cacPad: pad, momento: momento(s) })}
    <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('historial')}Historial</h3><ul class="bitacora">${(s.historial || []).map((h) => `<li><div class="bitacora__cuando">${fmtFecha(h.fecha)}</div><div class="bitacora__que">${esc(h.accion)}</div>
      <div class="bitacora__quien">${esc(persona(h.persona)?.nombreCompleto || h.persona || '')}${h.motivo ? ` · ${esc(h.motivo)}` : ''}</div></li>`).join('') || '<li class="texto-3">Sin historial.</li>'}</ul></section>`;
  if (!miTurno) return;
  cont.querySelector('#vobo').addEventListener('click', async () => {
    const r = await rec.darVobo(s, p, { nombre: cont.querySelector('#v-nombre').value.trim(), cargo: cont.querySelector('#v-cargo').value.trim(), firma: cont.querySelector('#v-firma').checked });
    if (!r.ok) { cont.querySelector('#v-msg').innerHTML = ui.aviso(esc(r.motivo), 'rojo', 'alerta'); return; }
    ui.toast(r.aprobada ? 'Último Vo. Bo. registrado: solicitud aprobada (G_E04 → Sí). El líder decide si solicita otro reconocimiento (G_E05).' : `${turno.nombre} registrado. Pasa al siguiente Vo. Bo.`);
    location.hash = '#/credenciales';
  });
  cont.querySelector('#devolver').addEventListener('click', () => {
    const m = ui.modal({ titulo: 'Devolver la solicitud', cuerpo: `${ui.aviso(`La devolución no está documentada: es una rama por validar. ${ui.marca('INFORMACION_FALTANTE', 'F-Q-30')}`, 'ambar', 'alerta')}
      <div class="campo"><label for="d-motivo">Motivo<span class="obligatorio"></span></label><textarea class="control" id="d-motivo" rows="3"></textarea></div>`,
    pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-dev">Devolver al líder</button>' });
    m.elemento.querySelector('#ok-dev').addEventListener('click', async () => {
      const motivo = m.elemento.querySelector('#d-motivo').value.trim();
      if (!motivo) { m.elemento.querySelector('#d-motivo').focus(); return; }
      await rec.devolver(s, p, motivo); m.cerrar(); ui.toast('Solicitud devuelta al Líder del CAC (rama por validar).'); location.hash = '#/credenciales';
    });
  });
}
