/**
 * Piezas comunes de la planeación del CAC (HU-62 a HU-72): contexto, encabezado, menú lateral con las
 * cuatro etapas y su avance, controles «Anterior» y «Siguiente» y permisos de edición.
 * Fuentes: E2 RF-CMA-CAC-001 a 003 y reglas 1–6 (p. 46–47); RF-CAC-IDI-001 (p. 47–48).
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from '../nucleo/sesion.js';
import { filtrarPorAmbito } from '../nucleo/permisos.js';
import { esEditable, estado as estadoCatalogo, bitacora } from '../flujo/maquina-estados.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as cac from '../servicios/cac.js';

/** Contexto del CAC. Devuelve null si no existe, no es CAC o no está en el ámbito del perfil. */
export async function cargar(id) {
  const pad = await repo.obtener('pads', id);
  const p = sesion.perfilActivo();
  const consultaAmplia = ['AdministradorCAC', 'CoordinadorCAC', 'Decano', 'DireccionInteraccionSocial'].includes(p?.grupo);
  if (!pad || pad.tipoCampo !== 'CAC' || (!consultaAmplia && !filtrarPorAmbito([pad]).length)) return null;
  const [pl, par, reglas, facultad, programa, unidad, solicitudes] = await Promise.all([
    repo.listar('planeacionesCac', { pad: id }), pad.parametrizacion ? repo.obtener('parametrizaciones', pad.parametrizacion) : null,
    repo.listar('reglas'), repo.obtener('facultades', pad.facultad), pad.programa ? repo.obtener('programas', pad.programa) : null,
    pad.unidadRegional ? repo.obtener('unidadesRegionales', pad.unidadRegional) : null, repo.listar('solicitudesReconocimiento', { pad: id }),
  ]);
  const planeacion = cac.normalizar(pl[0] || cac.planeacionVacia(pad));
  const esLider = p?.grupo === 'LiderCAC' && pad.responsable === p.persona;
  const editableEstado = esEditable(pad.estado);
  const motivo = !esLider ? `Su perfil (${p?.rotulo}) consulta la planeación; la edita el Líder del CAC asignado (E2 actores de la Planeación del CAC, p. 46).`
    : !editableEstado ? `El CAC está en «${estadoCatalogo(pad.estado)?.nombre}»: la edición está bloqueada.` : '';
  const ctx = {
    pad, par, planeacion, facultad, programa, unidad, solicitudes, idioma: pad.idioma || par?.idioma || 'ES',
    lider: sesion.persona(pad.responsable), regla: (rid) => reglas.find((r) => r.id === rid)?.valor,
    esLider, editable: esLider && editableEstado, motivo,
  };
  ctx.av = cac.avance(planeacion, solicitudes);
  return ctx;
}

/** Guarda la planeación completa y recalcula el avance. */
export async function guardar(ctx, cambios = {}) {
  const reg = await repo.guardar('planeacionesCac', { ...ctx.planeacion, ...cambios });
  ctx.planeacion = cac.normalizar(reg);
  ctx.av = cac.avance(ctx.planeacion, ctx.solicitudes);
  return ctx.planeacion;
}

export const vistaNoDisponible = (cont) => {
  cont.innerHTML = `${ui.migas([{ texto: 'Mis campos', ruta: '#/campos' }, { texto: 'CAC' }])}
    <div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div><h2>CAC no disponible</h2>
    <p>El Campo de Aprendizaje Cultural no existe o no está en el ámbito del perfil activo.</p><a class="btn btn--primario" href="#/campos">Volver a Mis campos</a></div></div>`;
};

export function migas(ctx, ...items) {
  return ui.migas([{ texto: 'Mis campos', ruta: '#/campos' }, { texto: `CAC · ${ctx.pad.campo}`, ruta: `#/campos/${ctx.pad.id}` }, ...items.filter(Boolean)]);
}

/** Encabezado «Campo de Aprendizaje Cultural (CAC)» con idioma, líder y estado (RF-CAC-001). */
export function encabezado(ctx, { titulo, icono: ic = 'hoja' } = {}) {
  const { pad } = ctx;
  return ui.encabezadoCampo({
    icono: ic, rotulo: 'Campo de Aprendizaje Cultural (CAC)', titulo: titulo || pad.campo,
    chips: [ui.chipDato('Código', pad.codigo), ui.chipDato('Idioma', ctx.idioma === 'EN' ? 'Inglés' : 'Español'),
      ui.chipDato('Líder', ctx.lider?.nombreCompleto || '—'), ui.chipEstado(pad.estado, { prefijo: 'Estado: ' }),
      ui.marca('REQUIERE_VALIDACION', 'Inclusión del CAC en el MVP por validar (Q-7.1-01)')],
    acciones: `<button class="btn btn--borde" data-versiones>${icono('historial', 18)}Versiones</button>`,
  });
}

const nombreExp = (e) => `${e.numero ? `${e.numero}. ` : ''}${e.nombre || 'Experiencia sin nombre'}`;

/**
 * Menú lateral «Planeación del CAC»: cuatro etapas visibles desde el inicio, en el orden de la regla 6,
 * con indicador de avance, etapa seleccionada resaltada y secciones que se despliegan y contraen.
 * @param {string} activa id de la etapa (general | estructura | articulacion | reconocimientos | publicacion)
 * @param {{momento?:string, experiencia?:string, solicitud?:string}} sel elemento abierto dentro de la etapa
 */
export function menuEtapas(ctx, activa, sel = {}) {
  const base = `#/campos/${esc(ctx.pad.id)}`;
  const sub = {
    estructura: ctx.planeacion.momentos.map((m) => `<li class="${sel.momento === m.id && !sel.experiencia ? 'actual' : ''}"><a href="${base}/momento/${esc(m.id)}">${icono('diana', 14)}${esc(m.nombre || 'Momento sin nombre')}</a>
      ${(m.experiencias || []).length ? `<ul>${m.experiencias.map((e) => `<li class="${sel.experiencia === e.id ? 'actual' : ''}"><a href="${base}/momento/${esc(m.id)}/experiencia/${esc(e.id)}">
        ${cac.experienciaCompleta(e) ? icono('checkCirculo', 13) : icono('reloj', 13)}${esc(nombreExp(e))}</a></li>`).join('')}</ul>` : ''}</li>`).join(''),
    reconocimientos: ctx.solicitudes.map((s) => `<li class="${sel.solicitud === s.id ? 'actual' : ''}"><a href="${base}/reconocimientos/${esc(s.id)}">${icono('insignia', 13)}${esc(s.nombre || 'Solicitud sin nombre')}</a></li>`).join(''),
  };
  return `<nav class="menu-cac tarjeta tarjeta--compacta" aria-label="Etapas de la planeación del CAC">
    <p class="menu-cac__titulo">${icono('lista', 16)}Planeación del CAC ${ui.marca('DOCUMENTADO', 'E2 RF-CMA-CAC-001 a 003')}</p>
    <div class="menu-cac__total"><small>Avance general</small>${ui.barra(ctx.av.total)}<b>${ctx.av.total} %</b></div>
    <ol class="menu-cac__lista">${cac.ETAPAS.map((e, i) => {
      const pct = ctx.av.pct[e.id];
      const hijos = sub[e.id];
      return `<li class="menu-cac__etapa ${activa === e.id ? 'actual' : ''} ${pct === 100 ? 'hecho' : ''}">
        <details ${activa === e.id || (hijos && activa === e.id) ? 'open' : ''}>
          <summary><a href="${base}/${e.id}" data-etapa="${e.id}"><span class="pasos-pad__num">${pct === 100 ? icono('check', 14) : i + 1}</span><span class="menu-cac__nombre">${esc(e.texto)}</span></a>
            <span class="menu-cac__pct" title="Avance de la etapa">${pct} %</span></summary>
          ${hijos ? `<ul class="menu-cac__sub">${hijos}</ul>` : ''}
        </details>${ui.barra(pct, pct === 100 ? '' : 'lila')}</li>`;
    }).join('')}</ol>
    <a class="menu-cac__final ${activa === 'publicacion' ? 'actual' : ''}" href="${base}/publicacion">${icono('enviar', 16)}Finalizar y publicar ${ui.marca('PROPUESTA_TECNICA', 'F-Q-09')}</a>
  </nav>`;
}

/** Controles «Anterior» y «Siguiente» entre etapas (RF-CMA-CAC-003). */
export function navEtapas(ctx, activa) {
  const orden = [...cac.ETAPAS.map((e) => e.id), 'publicacion'];
  const i = orden.indexOf(activa);
  const nombre = (id) => cac.ETAPAS.find((e) => e.id === id)?.texto || 'Finalizar y publicar';
  const base = `#/campos/${esc(ctx.pad.id)}`;
  return `<div class="acciones-pie menu-cac__nav">
    ${i > 0 ? `<a class="btn btn--borde" href="${base}/${orden[i - 1]}">${icono('flecha', 18, 'ico--girar')}Anterior: ${esc(nombre(orden[i - 1]))}</a>` : '<span></span>'}
    <span style="flex:1"></span>
    ${i < orden.length - 1 ? `<a class="btn btn--primario" href="${base}/${orden[i + 1]}">Siguiente: ${esc(nombre(orden[i + 1]))} ${icono('flecha', 18)}</a>` : ''}
  </div>`;
}

/** Estructura de página: menú lateral a la izquierda y contenido a la derecha. */
export function pagina(ctx, { activa, sel, migas: m, titulo, icono: ic, cuerpo, nav = true }) {
  return `${m}${encabezado(ctx, { titulo, icono: ic })}${avisoLectura(ctx)}
    <div class="con-lateral con-lateral--izq" style="margin-top:12px">${menuEtapas(ctx, activa, sel)}
      <div class="pila" style="min-width:0">${cuerpo}${nav ? navEtapas(ctx, activa) : ''}</div></div>`;
}

export function montarNavegacion(cont, ctx) {
  cont.querySelector('[data-versiones]')?.addEventListener('click', async () => {
    const filas = await bitacora(ctx.pad.id);
    ui.modal({ titulo: `Versiones · ${ctx.pad.campo}`, cuerpo: filas.length ? `<ul class="bitacora">${filas.map((f) => `<li><div class="bitacora__cuando">${fmtFecha(f.fecha)}</div>
      <div class="bitacora__que">${f.estadoAnterior ? `${ui.chipEstado(f.estadoAnterior)} ${icono('flecha', 16)} ` : ''}${ui.chipEstado(f.estadoNuevo)}</div>
      <div class="bitacora__quien">${esc(f.comentario)} · ${esc(f.nombrePersona)}</div></li>`).join('')}</ul>` : '<p class="texto-3">Sin cambios registrados.</p>' });
  });
  // El clic en el enlace de la etapa navega; el clic en el resto del resumen despliega o contrae.
  cont.querySelectorAll('.menu-cac summary a').forEach((a) => a.addEventListener('click', (e) => e.stopPropagation()));
}

export const avisoLectura = (ctx) => (ctx.editable ? '' : ui.aviso(esc(ctx.motivo), 'ambar', 'candado'));
export function bloquear(cont, ctx) {
  if (ctx.editable) return;
  cont.querySelectorAll('[data-editar]').forEach((el) => { el.disabled = true; el.title = ctx.motivo; el.classList.add('sin-permiso'); });
  cont.querySelectorAll('.formulario-cac input, .formulario-cac select, .formulario-cac textarea').forEach((el) => { el.disabled = true; });
}

export const campo = (etq, control, { ob = false, ayuda = '', ancho = false, id = '' } = {}) =>
  `<div class="campo" ${ancho ? 'style="grid-column:1/-1"' : ''}><label ${id ? `for="${id}"` : ''}>${etq}${ob ? '<span class="obligatorio"></span>' : ''}</label>${control}${ayuda ? `<small class="campo__ayuda">${ayuda}</small>` : ''}</div>`;
export const pendientesHtml = (pend, titulo = 'Pendientes') => ui.aviso(`<b>${esc(titulo)}:</b><ul style="margin:4px 0 0 18px;padding:0">${pend.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, 'rojo', 'alerta');
export { nombreExp };
