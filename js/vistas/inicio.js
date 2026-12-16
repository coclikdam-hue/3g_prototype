/** Página de inicio — Landing Home (HU-03, mockup M00). Textos en data/catalogos/textos-inicio.json. */
import * as repo from '../datos/repositorio.js';
import { puedeMenu } from '../nucleo/permisos.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { marca, modal } from '../componentes/ui.js';

export const titulo = 'Inicio';

export async function render(cont) {
  const t = repo.documento('textosInicio');
  const menu = (await repo.listar('menu')).filter((m) => m.id !== 'inicio');
  cont.innerHTML = `<div class="inicio">
    <section class="inicio-hero">
      <div>
        <span class="inicio-hero__chip">${esc(t.bienvenida)}</span>
        <h1>${esc(t.titulo)}</h1>
        <h2>${esc(t.subtitulo)}</h2>
        <p>${esc(t.descripcion)}</p>
        <div class="fila" style="gap:14px">
          <a class="btn btn--primario btn--grande" href="#/campos" id="btn-comenzar">${icono('play', 22)}${esc(t.botonPrincipal)}</a>
          <button class="btn btn--borde btn--grande" id="btn-conoce">${icono('play', 22)}${esc(t.botonSecundario)}</button>
        </div>
      </div>
      <div class="inicio-hero__img"><img src="assets/img/laptop_cma.jpg" alt="Ilustración de la plataforma CMA 3.0 en un computador portátil"></div>
    </section>

    <h3 class="titulo-seccion">${esc(t.tituloCapacidades)}</h3>
    <section class="rejilla rejilla--4">
      ${t.capacidades.map((c) => {
        const activa = c.ruta && (!c.menu || puedeMenu(c.menu));
        const etiqueta = activa ? 'a' : 'div';
        return `<${etiqueta} class="capacidad capacidad--${esc(c.tono)} ${activa ? '' : 'capacidad--inactiva'}" ${activa ? `href="${esc(c.ruta)}"` : `title="${esc(c.nota || 'No disponible para el perfil activo')}"`}>
          ${icono(c.icono, 44)}<div><h4>${esc(c.titulo)}</h4><p>${esc(c.texto)}</p></div>
          ${c.estadoInfo ? marca(c.estadoInfo, c.nota) : ''}
          ${activa ? `<span class="capacidad__ir">${icono('chevronDerecha', 16)}</span>` : ''}
        </${etiqueta}>`;
      }).join('')}
    </section>

    <h3 class="titulo-seccion" style="margin-top:28px">${esc(t.tituloAccesos)}</h3>
    <section class="rejilla--6">
      ${menu.map((m) => {
        const ok = puedeMenu(m.id);
        return `<a class="acceso" href="${ok ? esc(m.ruta) : '#/inicio'}" aria-disabled="${!ok}" ${ok ? '' : `title="${esc(m.texto)}: no disponible para el perfil activo" data-bloqueado`}>${icono(m.icono === 'barras' ? 'tendencia' : m.icono, 34)}${esc(m.texto)}</a>`;
      }).join('')}
    </section>

    <section class="banner-inicio" aria-label="Lema institucional">
      <div class="banner-inicio__u"><img src="assets/img/UCdeC_logo.png" alt="Escudo de la Universidad de Cundinamarca">
        <div><span>${esc(t.banner.institucion1)}<b>${esc(t.banner.institucion2)}</b></span>
        <div class="banner-inicio__sellos"><i>${esc(t.banner.sello1)}</i><i>${esc(t.banner.sello2)}</i></div></div></div>
      <div class="banner-inicio__lema">${icono('planta', 34)}<span>${esc(t.banner.lema)}</span></div>
    </section>
  </div>`;

  cont.querySelectorAll('[data-bloqueado]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
  if (!puedeMenu('campos')) {
    const b = cont.querySelector('#btn-comenzar');
    b.href = '#/inicio'; b.title = 'Mis campos no está disponible para el perfil activo';
    b.addEventListener('click', (e) => { e.preventDefault(); });
    b.classList.add('sin-permiso');
  }
  cont.querySelector('#btn-conoce').addEventListener('click', () => recorrido(t.recorrido));
}

function recorrido(pasos) {
  let i = 0;
  const m = modal({ titulo: 'Conoce CMA 3.0', cuerpo: '<div id="paso"></div>',
    pie: '<button class="btn btn--suave" id="ant">Anterior</button><button class="btn btn--primario" id="sig">Siguiente</button>' });
  const el = m.elemento;
  const pintar = () => {
    el.querySelector('#paso').innerHTML = `<p class="texto-3" style="margin:0 0 6px">Paso ${i + 1} de ${pasos.length}</p><h3 style="margin:0 0 8px;color:var(--verde-900)">${esc(pasos[i].titulo)}</h3><p style="margin:0;line-height:1.5">${esc(pasos[i].texto)}</p>`;
    el.querySelector('#ant').disabled = i === 0;
    el.querySelector('#sig').textContent = i === pasos.length - 1 ? 'Terminar' : 'Siguiente';
  };
  el.querySelector('#ant').addEventListener('click', () => { i -= 1; pintar(); });
  el.querySelector('#sig').addEventListener('click', () => { if (i === pasos.length - 1) m.cerrar(); else { i += 1; pintar(); } });
  pintar();
}
