/**
 * Plantilla base: menú lateral, encabezado y área de contenido (HU-02) y selector de perfil (HU-04).
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from '../nucleo/sesion.js';
import { puedeMenu } from '../nucleo/permisos.js';
import { esc, iniciales, fmtFecha, $ } from '../nucleo/util.js';
import { icono } from './iconos.js';
import { modal, marca, toast } from './ui.js';
import * as ecosistema from '../nucleo/ecosistema.js';
import { marcarLeidas } from '../servicios/notificacion.js';

let menu = [];

export async function montar(raiz) {
  menu = await repo.listar('menu');
  raiz.innerHTML = `
  <div class="app">
    <aside class="menu" aria-label="Menú principal">
      <a class="menu__marca" href="#/inicio" title="CMA 3.0 – Campo Multidimensional de Aprendizaje">
        <img class="menu__logo" src="assets/img/logo-cma.png" alt="Logo CMA 3.0">
        <div><div class="menu__nombre">CMA 3.0</div><div class="menu__sub">Campo Multidimensional<br>de Aprendizaje</div></div>
      </a>
      <p class="menu__lema">Plataforma universitaria de planificación y seguimiento educativo de nueva generación</p>
      <button class="usuario" id="btn-usuario" aria-haspopup="true" aria-expanded="false" title="Cambiar perfil simulado"></button>
      <ul class="nav" id="nav"></ul>
      <div class="menu__pie"><img src="assets/img/UCdeC_logo.png" alt="Escudo de la Universidad de Cundinamarca"><span>Universidad de<b>CUNDINAMARCA</b></span></div>
    </aside>
    <div class="menu-velo" id="menu-velo" hidden></div>
    <div class="principal">
      <header class="encabezado">
        <button class="boton-icono boton-menu" id="btn-menu" aria-label="Abrir menú" aria-expanded="false" aria-controls="nav">${icono('lista', 24)}</button>
        <a class="encabezado__u" href="#/inicio"><img src="assets/img/UCdeC_logo.png" alt="Escudo de la Universidad de Cundinamarca"><span>Universidad de<b>CUNDINAMARCA</b></span></a>
        <h2 class="encabezado__titulo">CMA 3.0 — Campo Multidimensional de Aprendizaje</h2>
        <div class="encabezado__acciones">
          <label class="buscador">${icono('buscar', 17)}<input id="buscar" type="search" placeholder="Buscar en CMA 3.0…" aria-label="Buscar en CMA 3.0"></label>
          <div class="ancla"><button class="boton-icono" id="btn-notif" aria-label="Notificaciones" aria-haspopup="true">${icono('campana', 22)}<span class="boton-icono__punto" id="notif-punto" hidden></span></button></div>
          <button class="boton-icono" id="btn-ayuda" aria-label="Ayuda">${icono('ayuda', 22)}</button>
          <div class="ancla"><button class="boton-icono" id="btn-apps" aria-label="Lanzador de aplicaciones" aria-haspopup="true">${icono('apps', 22)}</button></div>
        </div>
      </header>
      <main class="contenido" id="contenido" tabindex="-1"></main>
      <footer class="pie-prototipo">
        <span>Prototipo CMA 3.0 · datos de prueba en JSON · adaptador «${esc(repo.nombreAdaptador)}»</span>
        <span>Nombres de personas ficticios (D-18)</span>
        <a href="#/depuracion">Consola de depuración</a>
        <a href="#/componentes">Componentes</a>
      </footer>
    </div>
  </div>`;
  pintarUsuario();
  pintarMenu();
  await pintarNotificaciones();
  conectar();
  sesion.alCambiarPerfil(async () => { pintarUsuario(); pintarMenu(); await pintarNotificaciones(); });
  repo.alCambiar(({ entidad }) => { if (entidad === 'notificaciones') pintarNotificaciones(); });
}

function pintarUsuario() {
  const p = sesion.perfilActivo(); const per = sesion.personaActiva();
  $('#btn-usuario').innerHTML = `<span class="avatar">${esc(iniciales(per?.nombreCompleto))}<span class="avatar__punto"></span></span>
    <div><div class="usuario__nombre">${esc(per?.nombres)} ${esc(per?.apellidos?.split(' ')[0])}</div><div class="usuario__perfil">${esc(p?.rotulo)}</div></div>${icono('chevronAbajo', 18)}`;
}

export function pintarMenu(rutaActiva = location.hash) {
  const id = (rutaActiva.replace(/^#\//, '').split(/[/?]/)[0]) || 'inicio';
  $('#nav').innerHTML = menu.map((m) => {
    const ok = puedeMenu(m.id);
    return `<li><a href="${esc(m.ruta)}" class="${m.ruta === `#/${id}` ? 'activo' : ''} ${ok ? '' : 'bloqueado'}" title="${esc(ok ? m.texto : `${m.texto}: no disponible para el perfil activo`)}" ${m.ruta === `#/${id}` ? 'aria-current="page"' : ''}>${icono(m.icono, 22)}<span>${esc(m.texto)}</span></a></li>`;
  }).join('');
}

async function pintarNotificaciones() {
  const lista = await repo.listar('notificaciones', { para: sesion.perfilActivo()?.persona });
  $('#notif-punto').hidden = !lista.some((n) => !n.leida);
}

export function cerrarFlotantes() { document.querySelectorAll('.desplegable, .selector-perfil').forEach((d) => d.remove()); $('#btn-usuario').setAttribute('aria-expanded', 'false'); }

/** Menú lateral desplegable en pantallas pequeñas (HU-02 CA6). */
export function alternarMenu(abrir = !document.body.classList.contains('menu-abierto')) {
  document.body.classList.toggle('menu-abierto', abrir);
  $('#menu-velo').hidden = !abrir;
  $('#btn-menu').setAttribute('aria-expanded', String(abrir));
  $('#btn-menu').setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');
}

function conectar() {
  $('#btn-menu').addEventListener('click', () => alternarMenu());
  $('#menu-velo').addEventListener('click', () => alternarMenu(false));
  $('#nav').addEventListener('click', (e) => { if (e.target.closest('a')) alternarMenu(false); });
  window.addEventListener('hashchange', () => alternarMenu(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-abierto')) alternarMenu(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.desplegable, .selector-perfil, #btn-usuario, #btn-notif, #btn-apps')) cerrarFlotantes(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarFlotantes(); });

  // Selector de perfil (HU-04 CA1)
  $('#btn-usuario').addEventListener('click', (e) => {
    const abierto = document.querySelector('.selector-perfil'); cerrarFlotantes(); if (abierto) return;
    const r = e.currentTarget.getBoundingClientRect();
    const grupos = {};
    sesion.listaPerfiles().forEach((p) => { (grupos[p.proceso] ||= []).push(p); });
    const caja = document.createElement('div');
    caja.className = 'selector-perfil';
    caja.style.left = `${Math.max(8, Math.min(r.left + 6, innerWidth - 392))}px`;
    caja.style.top = `${Math.max(8, Math.min(r.bottom + 6, innerHeight - 420))}px`;
    caja.innerHTML = `<h4 style="margin-top:4px">Perfil simulado ${marca('PROPUESTA_TECNICA', 'Simula el ingreso con cuenta institucional (E7 00:02:37)')}</h4>
      ${Object.entries(grupos).map(([proc, ps]) => `<h4>${esc(proc)}</h4>${ps.map((p) => {
        const per = sesion.persona(p.persona);
        return `<button class="selector-perfil__item" data-perfil="${esc(p.id)}" aria-current="${p.id === sesion.perfilActivo().id}">
          <span class="avatar avatar--sm">${esc(iniciales(per?.nombreCompleto))}</span>
          <span><b>${esc(p.rotulo)}</b><small>${esc(per?.nombreCompleto)} · grupo ${esc(p.grupo)}</small></span></button>`;
      }).join('')}`).join('')}
      <p class="selector-perfil__nota">Perfiles documentados en CMA 2.0 (sección 2.4). Las opciones habilitadas por perfil son una propuesta (Q-1.2-10). Personas ficticias (D-18).</p>`;
    document.body.appendChild(caja);
    e.currentTarget.setAttribute('aria-expanded', 'true');
    caja.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-perfil]'); if (!b) return;
      sesion.cambiarPerfil(b.dataset.perfil); cerrarFlotantes();
      toast(`Perfil activo: ${sesion.perfilActivo().rotulo}`);
    });
  });

  // Notificaciones
  $('#btn-notif').addEventListener('click', async (e) => {
    const ancla = e.currentTarget.parentElement;
    const abierto = ancla.querySelector('.desplegable'); cerrarFlotantes(); if (abierto) return;
    const per = sesion.perfilActivo().persona;
    const lista = (await repo.listar('notificaciones', { para: per })).sort((a, b) => String(b.fecha).localeCompare(a.fecha));
    ancla.insertAdjacentHTML('beforeend', `<div class="desplegable" role="menu"><h4>Notificaciones ${marca('REQUIERE_VALIDACION', 'Canal de notificación no documentado (F-Q-06)')}</h4>
      ${lista.length ? lista.map((n) => `<div class="desplegable__item ${n.leida ? '' : 'no-leida'}">${icono('campana', 18)}<div>${esc(n.mensaje)}<small>${fmtFecha(n.fecha)}</small></div></div>`).join('')
        : '<p class="desplegable__vacio">No tiene notificaciones.</p>'}</div>`);
    if (lista.some((n) => !n.leida)) setTimeout(() => marcarLeidas(per), 1200);
  });

  // Lanzador
  $('#btn-apps').addEventListener('click', (e) => {
    const ancla = e.currentTarget.parentElement;
    const abierto = ancla.querySelector('.desplegable'); cerrarFlotantes(); if (abierto) return;
    ancla.insertAdjacentHTML('beforeend', `<div class="desplegable" role="menu">
      <h4>Ecosistema MEDIT</h4>
      ${ecosistema.enlaces().map((x) => `<a class="desplegable__item" href="${esc(x.url)}">${icono('apps', 18)}<div>${esc(x.nombre)}<small>${esc(x.texto)}</small></div></a>`).join('')}
      <h4 style="margin-top:12px">Herramientas del prototipo</h4>
      <a class="desplegable__item" href="#/demostracion">${icono('play', 18)}<div>Guía de demostración<small>Escenarios, siguiente tarea del BPMN y pendientes de validación (HU-77)</small></div></a>
      <a class="desplegable__item" href="#/componentes">${icono('componentes', 18)}<div>Componentes de la línea gráfica<small>HU-05</small></div></a>
      <a class="desplegable__item" href="#/depuracion">${icono('consola', 18)}<div>Consola de depuración<small>Entidades, estados y sistemas simulados (HU-01, HU-06, HU-07)</small></div></a>
      ${repo.escenarios().map((e) => `<button class="desplegable__item" data-escenario="${esc(e.id)}">${icono('sincronizar', 18)}<div>Escenario: ${esc(e.nombre)}<small>${esc(e.descripcion)}</small></div></button>`).join('')}
      <button class="desplegable__item" id="btn-restablecer">${icono('restablecer', 18)}<div>Restablecer datos de demostración<small>Borra lo guardado en esta sesión y recarga los JSON</small></div></button>
    </div>`);
    document.querySelectorAll('[data-escenario]').forEach((b) => b.addEventListener('click', async () => {
      cerrarFlotantes();
      const e = await repo.cargarEscenario(b.dataset.escenario);
      ecosistema.registrar(`Cargó el escenario «${repo.escenarios().find((x) => x.id === b.dataset.escenario).nombre}»`, 'Demostración');
      toast(`Escenario cargado: ${e.nombre}. «Restablecer datos de demostración» lo deshace.`, 'ok', 5000);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }));
    $('#btn-restablecer').addEventListener('click', () => {
      const m = modal({ titulo: 'Restablecer datos de demostración', cuerpo: '<p>Se borrarán los cambios guardados en este navegador y se recargarán los archivos JSON originales. El perfil activo se conserva.</p>',
        pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-restablecer">Restablecer</button>' });
      m.elemento.querySelector('#ok-restablecer').addEventListener('click', () => repo.restablecer());
    });
  });

  // Ayuda
  $('#btn-ayuda').addEventListener('click', ayuda);

  // Buscador: no hay requisito documentado de búsqueda global
  $('#buscar').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const t = e.target.value.trim().toLowerCase(); if (!t) return;
    const m = menu.find((x) => x.texto.toLowerCase().includes(t));
    if (m) location.hash = m.ruta; else toast('La búsqueda global no tiene requisito documentado; en el prototipo solo ubica módulos del menú.', 'aviso');
  });
}

async function ayuda() {
  const infos = await repo.listar('estadosInformacion');
  modal({ titulo: 'Ayuda del prototipo CMA 3.0', ancho: true, cuerpo: `
    <p>Este prototipo simula los flujos CADI, CAI y CAC con datos de prueba en archivos JSON. Use la tarjeta del usuario en el menú lateral para cambiar de perfil.</p>
    <h4 style="margin:16px 0 8px">Marcas del estado de la información</h4>
    <dl class="definiciones">${infos.map((i) => `<dt>${marca(i.id, i.descripcion)}</dt><dd>${esc(i.descripcion)}</dd>`).join('')}</dl>
    <h4 style="margin:16px 0 8px">Herramientas</h4>
    <p><a href="#/componentes" data-cerrar>Componentes</a> · <a href="#/depuracion" data-cerrar>Consola de depuración</a></p>` });
}
