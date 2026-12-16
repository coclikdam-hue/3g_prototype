/** Vista temporal de los módulos del menú que se construyen en incrementos posteriores (HU-02). */
import * as repo from '../datos/repositorio.js';
import { puedeMenu } from '../nucleo/permisos.js';
import { perfilActivo } from '../nucleo/sesion.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { migas, marca } from '../componentes/ui.js';

const HISTORIAS = {
  campos: 'HU-16 (Mis campos y tablero del campo) y bandejas de revisión HU-40',
  planeacion: 'HU-08 a HU-15 (parametrización y creación del PAD) y planeación HU-17 en adelante',
  recursos: 'HU-76 (proveedores y recursos del CGCA)',
  analitica: 'HU-73 y HU-74 (reportes y tablero institucional CADI)',
  credenciales: 'HU-70 a HU-72 (microcredenciales e insignias del CAC)',
  administracion: 'HU-08 a HU-12 (parametrización y administración del PAD), HU-47 (CAI), HU-60 (CAC) y HU-75',
};

export async function render(cont, { idMenu }) {
  const m = (await repo.listar('menu', { id: idMenu }))[0];
  const ok = puedeMenu(idMenu);
  cont.innerHTML = `${migas([{ texto: m.texto }])}
  <div class="modulo-pendiente"><div class="tarjeta">
    <div class="vacio">
      <div class="vacio__icono">${icono(ok ? m.icono : 'candado', 36)}</div>
      <h2>${esc(m.texto)}</h2>
      ${ok
        ? `<p>Este módulo se construye en el <b>Incremento ${esc(m.incremento)}</b>: ${esc(HISTORIAS[idMenu] || '')}.</p>`
        : `<p>El perfil activo (<b>${esc(perfilActivo()?.rotulo)}</b>) no tiene habilitada esta opción. Cambie de perfil desde la tarjeta del usuario en el menú lateral.</p>`}
    </div>
    <dl class="definiciones" style="border-top:1px solid var(--borde);padding-top:16px">
      <dt>Correspondencia con CMA 2.0</dt><dd>${esc(m.correspondenciaE2)} ${marca('PROPUESTA_TECNICA', 'D-17: correspondencia entre el menú del mockup y el menú de CMA 2.0 (E2 p. 7)')}</dd>
      <dt>Perfiles con acceso</dt><dd id="perfiles-acceso">…</dd>
    </dl>
  </div></div>`;
  const perfiles = (await repo.listar('perfiles')).filter((p) => p.menu.includes(idMenu));
  cont.querySelector('#perfiles-acceso').innerHTML = `${perfiles.map((p) => esc(p.rotulo)).join(' · ')} ${marca('PROPUESTA_TECNICA', 'Matriz de permisos por rol pendiente (Q-1.2-10)')}`;
}
