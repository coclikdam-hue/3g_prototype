/**
 * HU-29 (pestaña «Recursos»): recursos de todas las actividades del campo, por tipo
 * (CGCA, externos y propios; E2 RF-CADIP-013 y 014). Se gestionan dentro de cada actividad.
 */
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const filas = (ctx.planeacion.actividades || []).flatMap((a) => (a.recursos || []).map((r) => ({ ...r, actividad: a.nombre, actId: a.id,
    tipoTexto: r.tipo === 'CGCA' ? 'CGCA' : r.tipo === 'EXTERNO' ? 'Externo' : 'Propio' })));
  cont.innerHTML = `${c.migasCampo(ctx, 'Recursos')}
  ${c.encabezado(ctx, { titulo: 'Recursos del campo', icono: 'libro' })}
  ${c.pestanasCampo(ctx, 'recursos')}
  <section class="tarjeta">
    <h2 class="tarjeta__titulo">${icono('libro', 22)}Recursos asociados a las actividades (${filas.length}) ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-013 y 014')}</h2>
    <p class="subtitulo">Los recursos se agregan, actualizan y eliminan en el paso «Recursos (Fase 2)» de cada actividad.</p>
    <div id="tabla" style="margin-top:10px"></div>
  </section>`;
  c.montarNavegacion(cont);
  ui.montarTabla(cont.querySelector('#tabla'), {
    busqueda: { campos: ['nombre', 'actividad', 'autor', 'apa'], placeholder: 'Buscar recurso o actividad' },
    filtros: [{ id: 'tipo', etiqueta: 'Tipo', opciones: [{ valor: 'CGCA', texto: 'CGCA' }, { valor: 'EXTERNO', texto: 'Externo' }, { valor: 'PROPIO', texto: 'Propio' }] }],
    columnas: [
      { id: 'tipoTexto', titulo: 'Tipo', ordenable: true, render: (f) => ui.chip(f.tipoTexto, f.tipo === 'CGCA' ? 'verde-claro' : f.tipo === 'EXTERNO' ? 'azul' : 'lila') },
      { id: 'nombre', titulo: 'Recurso', ordenable: true, render: (f) => `<b>${esc(f.nombre)}</b>` },
      { id: 'autor', titulo: 'Autor / referencia APA', render: (f) => esc(f.autor || f.apa || '—') },
      { id: 'url', titulo: 'URL / archivo', render: (f) => (f.url ? `<span class="mono">${esc(f.url)}</span>` : f.archivo ? esc(f.archivo.nombre) : '—') },
      { id: 'instruccion', titulo: 'Instrucción', render: (f) => esc(f.instruccion || '—') },
      { id: 'actividad', titulo: 'Actividad', ordenable: true, render: (f) => `<a href="#/campos/${esc(ctx.pad.id)}/actividad/${esc(f.actId)}?volver=actividades&paso=recursos">${esc(f.actividad)}</a>` },
    ],
    filas,
    vacio: 'Sin recursos asociados.',
  });
}
