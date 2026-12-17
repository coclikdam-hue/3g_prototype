/**
 * Piezas comunes de la planeación del CAI (HU-50 a HU-59): carga del contexto, idioma, encabezado,
 * pestañas por etapas (Este es tu CAI, Estructura, Acciones) y permisos de edición.
 * El idioma de la parametrización rige la planeación sin mezclar idiomas (RF-CAI-PAR-004; RF-CAIR-029).
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from '../nucleo/sesion.js';
import { filtrarPorAmbito } from '../nucleo/permisos.js';
import { esEditable, estado as estadoCatalogo, bitacora } from '../flujo/maquina-estados.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as cai from '../servicios/cai.js';

/** Carga el contexto del CAI. Devuelve null si no existe, no es CAI o no está en el ámbito del perfil. */
export async function cargar(id) {
  const pad = await repo.obtener('pads', id);
  if (!pad || pad.tipoCampo !== 'CAI' || !filtrarPorAmbito([pad]).length) return null;
  const [pl, par, reglas, observaciones, oficina, programa, facultad] = await Promise.all([
    repo.listar('planeaciones', { pad: id }), pad.parametrizacion ? repo.obtener('parametrizaciones', pad.parametrizacion) : null,
    repo.listar('reglas'), repo.listar('revisiones', { pad: id }),
    pad.oficina ? repo.obtener('oficinas', pad.oficina) : null,
    pad.programa && pad.programa !== cai.TRANSVERSAL ? repo.obtener('programas', pad.programa) : null,
    pad.facultad && pad.facultad !== cai.TRANSVERSAL ? repo.obtener('facultades', pad.facultad) : null,
  ]);
  const planeacion = cai.normalizar(pl[0] || cai.planeacionVaciaCai(pad));
  const p = sesion.perfilActivo();
  const esResponsable = p?.grupo === 'ResponsableCAI' && pad.responsable === p.persona;
  const editableEstado = esEditable(pad.estado);
  const idioma = pad.idioma || par?.idioma || 'ES';
  const t = (es, en) => (idioma === 'EN' && en ? en : es);
  const motivo = !esResponsable
    ? t(`Su perfil (${p?.rotulo}) consulta la planeación; la edita el responsable o líder del CAI (E2 RF-CAIG-001; RF-CAIR-001).`, `Your profile (${p?.rotulo}) can only view the planning; the CAI leader edits it.`)
    : !editableEstado ? t(`El CAI está en «${estadoCatalogo(pad.estado)?.nombre}»: la edición está bloqueada.`, `The CAI is «${estadoCatalogo(pad.estado)?.nombre}»: editing is locked.`) : '';
  return {
    pad, par, planeacion, oficina, programa, facultad, idioma, t,
    observaciones: observaciones.sort((x, y) => String(x.fecha).localeCompare(y.fecha)),
    regla: (rid) => reglas.find((r) => r.id === rid)?.valor,
    editable: esResponsable && editableEstado, motivo,
    comp: cai.completitud(planeacion, pad),
  };
}

/** Guarda la planeación y marca el CAI con información diligenciada. */
export async function guardar(ctx, cambios) {
  const reg = await repo.guardar('planeaciones', { ...ctx.planeacion, ...cambios });
  ctx.planeacion = cai.normalizar(reg);
  if (!ctx.pad.informacionDiligenciada) ctx.pad = await repo.guardar('pads', { ...ctx.pad, informacionDiligenciada: true });
  ctx.comp = cai.completitud(ctx.planeacion, ctx.pad);
  return ctx.planeacion;
}

/** Guarda un momento dentro de la planeación. */
export async function guardarMomento(ctx, momento) {
  const lista = ctx.planeacion.momentos.map((m) => (m.id === momento.id ? momento : m));
  if (!lista.some((m) => m.id === momento.id)) lista.push(momento);
  return guardar(ctx, { momentos: lista });
}

export const vistaNoDisponible = (cont) => {
  cont.innerHTML = `${ui.migas([{ texto: 'Mis campos', ruta: '#/campos' }, { texto: 'CAI' }])}
    <div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div><h2>CAI no disponible</h2>
    <p>El CAI no existe o no está en el ámbito del perfil activo.</p><a class="btn btn--primario" href="#/campos">Volver a Mis campos</a></div></div>`;
};

export const tipoTexto = (ctx) => ctx.t(cai.TIPOS_CAI[ctx.pad.tipoCAI], cai.TIPOS_CAI_EN[ctx.pad.tipoCAI]);
export const areaTexto = (ctx) => (ctx.pad.tipoCAI === 'GENERICO' ? ctx.oficina?.nombre || '—'
  : ctx.pad.programa === cai.TRANSVERSAL ? ctx.t('Transversal', 'Cross-cutting') : ctx.programa?.nombre || '—');

/* ---------------- Encabezado y pestañas ---------------- */
export const pestanasLista = (t) => [
  { id: 'general', texto: t('Este es tu CAI', 'This is your CAI'), icono: 'campo' },
  { id: 'estructura', texto: t('Estructura', 'Structure'), icono: 'capas' },
  { id: 'acciones', texto: t('Acciones', 'Actions'), icono: 'planta' },
  { id: 'revision', texto: t('Revisión', 'Review'), icono: 'lupa' },
  { id: 'publicacion', texto: t('Publicación', 'Publication'), icono: 'enviar', nota: 'Virtualización del CAI por validar (F-Q-20)' },
];

/** Observaciones sin atender: por pestaña (general, estructura, acciones) o por claves de apartado. */
export const obsPendientes = (ctx, claves) => (ctx.observaciones || []).filter((o) => o.devuelta && !o.atendida && (!claves || claves.includes(o.apartado)));
const clavesPestana = (ctx, id) => ({
  general: ['informacion', 'justificacion', 'reaGeneral'], estructura: ctx.planeacion.momentos.map((m) => `momento:${m.id}`),
  acciones: ['acciones'], revision: ['general'], publicacion: [],
}[id] || []);
export const nombreApartado = (ctx, clave) => cai.apartados(ctx.planeacion, ctx.pad).find((a) => a.clave === clave)?.nombre || (clave === 'general' ? 'Observación general' : clave);

export function pestanas(ctx, activa) {
  const lista = pestanasLista(ctx.t);
  let html = ui.pestanas(lista, activa).replace('class="pestanas"', 'class="pestanas pestanas--campo"').replace(/data-pestana="([a-z]+)"/g, (m, id) => `${m} data-ir="#/campos/${esc(ctx.pad.id)}/${id}"`);
  lista.forEach((p) => {
    const n = obsPendientes(ctx, clavesPestana(ctx, p.id)).length;
    if (n) html = html.replace(new RegExp(`(data-pestana="${p.id}"[^>]*>)([\\s\\S]*?)(</button>)`), `$1$2<span class="pestana__obs" title="${n} observación(es) sin atender">${n}</span>$3`);
  });
  const obs = activa && activa !== 'revision' ? obsPendientes(ctx, clavesPestana(ctx, activa)) : [];
  const aviso = obs.length ? `<div class="obs-aviso" role="note">${icono('alerta', 18)}<div><b>${ctx.t('Observaciones del revisor', 'Reviewer comments')} (${obs.length})</b>
    <ul>${obs.map((o) => `<li><b>${esc(nombreApartado(ctx, o.apartado))}:</b> ${esc(o.observacion)}</li>`).join('')}</ul>
    <a href="#/campos/${esc(ctx.pad.id)}/revision">${ctx.t('Marcar como atendidas en la pestaña Revisión', 'Mark as addressed in the Review tab')}</a></div></div>` : '';
  return html + aviso;
}

export function migas(ctx, actual) {
  const base = [{ texto: 'Mis campos', ruta: '#/campos' }, { texto: `CAI · ${ctx.pad.campo}`, ruta: `#/campos/${ctx.pad.id}` }];
  return ui.migas(actual ? [...base, { texto: actual }] : base);
}

/** Encabezado «Campo de Aprendizaje (CAI)» (HU-50) con tipo, idioma y estado. */
export function encabezado(ctx, { titulo, icono: ic = 'campo', conEstado = true } = {}) {
  const { pad, t } = ctx;
  return ui.encabezadoCampo({
    icono: ic, rotulo: t('Campo de Aprendizaje (CAI)', 'Learning Field (CAI)'), titulo: titulo || pad.campo,
    chips: [ui.chipDato(t('Tipo', 'Type'), tipoTexto(ctx)), ui.chipDato(t('Idioma', 'Language'), ctx.idioma === 'EN' ? 'English' : 'Español'),
      conEstado ? ui.chipEstado(pad.estado, { prefijo: t('Estado: ', 'Status: ') }) : ''].filter(Boolean),
    acciones: `<button class="btn btn--borde" data-versiones>${icono('historial', 18)}${t('Versiones', 'Versions')}</button>
      <a class="btn btn--borde" href="#/campos/${esc(pad.id)}/documento">${icono('documento', 18)}${t('Descargar PDF', 'Download PDF')}</a>`,
  });
}

export function montarNavegacion(cont, ctx) {
  cont.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.ir; }));
  cont.querySelector('[data-versiones]')?.addEventListener('click', async () => {
    const filas = await bitacora(ctx.pad.id);
    ui.modal({ titulo: `${ctx.t('Versiones', 'Versions')} · ${ctx.pad.campo}`, cuerpo: filas.length ? `<ul class="bitacora">${filas.map((f) => `<li><div class="bitacora__cuando">${fmtFecha(f.fecha)}</div>
      <div class="bitacora__que">${f.estadoAnterior ? `${ui.chipEstado(f.estadoAnterior)} ${icono('flecha', 16)} ` : ''}${ui.chipEstado(f.estadoNuevo)}</div>
      <div class="bitacora__quien">${esc(f.comentario)} · ${esc(f.nombrePersona)}</div></li>`).join('')}</ul>` : '<p class="texto-3">Sin cambios registrados.</p>' });
  });
  const tira = cont.querySelector('.pestanas--campo'); const act = tira?.querySelector('[aria-selected="true"]');
  if (tira && act && tira.scrollWidth > tira.clientWidth) tira.scrollLeft = act.offsetLeft - (tira.clientWidth - act.offsetWidth) / 2;
}

export const avisoLectura = (ctx) => (ctx.editable ? '' : ui.aviso(esc(ctx.motivo), 'ambar', 'candado'));
export function bloquear(cont, ctx) {
  if (ctx.editable) return;
  cont.querySelectorAll('[data-editar]').forEach((el) => { el.disabled = true; el.title = ctx.motivo; el.classList.add('sin-permiso'); });
}
