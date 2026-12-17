/** Administración: accesos a los módulos de administración según el perfil (correspondencia D-17 con el menú de CMA 2.0). */
import { tieneGrupo } from '../nucleo/permisos.js';
import { perfilActivo } from '../nucleo/sesion.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { ADMIN_PAD } from './administracion-pad.js';

const MODULOS = [
  { titulo: 'Parametrización CADI', texto: 'Modalidad, PAD semilla, programas y pensum asociados (fase A).', ic: 'engranaje', ruta: '#/administracion/parametrizacion-cadi', grupos: ['AdministradorCADI'], fuente: 'E2 RF-CMA-PAR-001 a 005' },
  { titulo: 'Administración del PAD', texto: 'Listado, creación, responsables y estados del PAD CADI (fase B).', ic: 'documento', ruta: '#/planeacion', grupos: ADMIN_PAD, fuente: 'E2 RF-AG-001 a 013' },
  { titulo: 'Parametrizar CAI', texto: 'Ruta de Aprendizaje desde un PAD semilla y CAI Genérico, con su idioma (fase A).', ic: 'nodos', ruta: '#/administracion/parametrizacion-cai', grupos: ['AdministradorCAI'], fuente: 'E2 RF-CAI-PAR-001 a 004' },
  { titulo: 'Administración del CAI', texto: 'Listado, creación por tipo, responsables y competencias del CAI (fase B).', ic: 'documento', ruta: '#/planeacion/cai', grupos: ['AdministradorCAI'], fuente: 'E2 RF-CAI-ADM-001 a 011' },
  { titulo: 'Administrador CAC', texto: 'Parametrización desde un PAD semilla, idioma, datos y Líder del CAC (fase A).', ic: 'hoja', ruta: '#/planeacion/cac', grupos: ['AdministradorCAC'], fuente: 'E2 RF-CMA-PAR-009 a 011; RF-CAC-ADM-001 a 006' },
  { titulo: 'Competencias, capacidades y niveles', texto: 'Catálogos de parametrización académica.', ic: 'diana', grupos: ['AdministradorParametrizacion'], incremento: 8, fuente: 'E2 RF-PC-001 a 006' },
  { titulo: 'Gestión de responsables de campos', texto: 'Asignación de responsables (Responsable de Campos).', ic: 'usuarios', grupos: ['ResponsableCampos'], incremento: 8, fuente: 'E2 RF-CMA-GES-001 a 005', estadoInfo: 'REQUIERE_VALIDACION', nota: 'No tiene historia propia en el plan de incrementos; ubicación por definir.' },
];

export async function render(cont) {
  const visibles = MODULOS.filter((m) => tieneGrupo(m.grupos));
  cont.innerHTML = `${ui.migas([{ texto: 'Administración' }])}
    ${ui.encabezadoCampo({ icono: 'engranaje', rotulo: 'CMA 3.0', titulo: 'Administración', subtitulo: 'Módulos disponibles para su perfil', chips: [ui.chipDato('Perfil', perfilActivo().rotulo), ui.marca('PROPUESTA_TECNICA', 'Agrupación del menú del mockup con el de CMA 2.0 (D-17)')] })}
    ${visibles.length ? `<div class="rejilla rejilla--3">${visibles.map((m) => {
      const activo = !!m.ruta;
      return `<${activo ? 'a' : 'div'} class="capacidad capacidad--verde ${activo ? '' : 'capacidad--inactiva'}" ${activo ? `href="${esc(m.ruta)}"` : ''}>
        ${icono(m.ic, 40)}<div><h4>${esc(m.titulo)}</h4><p>${esc(m.texto)}</p><p class="texto-3" style="font-size:12px;margin-top:6px">${esc(m.fuente)}${activo ? '' : ` · se construye en el Incremento ${m.incremento}`}</p></div>
        ${m.estadoInfo ? ui.marca(m.estadoInfo, m.nota) : ''}${activo ? `<span class="capacidad__ir">${icono('chevronDerecha', 16)}</span>` : ''}</${activo ? 'a' : 'div'}>`;
    }).join('')}</div>` : `<div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div><h2>Sin módulos de administración</h2><p>El perfil activo no administra módulos. Cambie de perfil desde la tarjeta del usuario.</p></div></div>`}`;
}
