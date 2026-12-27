/* Modo oscuro. Se enciende en el menú y se recuerda en este dispositivo; quien no lo toca ve la web de siempre.
   Es el primer script de cada página: así no hay un destello claro al pasar de una a otra. */
(function () {
  'use strict';
  var CLAVE = 'nv-tema', raiz = document.documentElement;
  function guardado() { try { return localStorage.getItem(CLAVE) === 'oscuro'; } catch (_) { return false; } }
  function guardar(oscuro) { try { if (oscuro) localStorage.setItem(CLAVE, 'oscuro'); else localStorage.removeItem(CLAVE); } catch (_) {} }
  function poner(oscuro) {
    raiz.classList.toggle('nv-oscuro', oscuro);
    var boton = document.getElementById('menu-tema');
    if (boton) boton.setAttribute('aria-checked', String(oscuro));
  }
  poner(guardado());
  // El menú abre la paga extra en la portada: se decide antes de pintar, para que no asome la nómina.
  if (location.hash === '#paga-extra') raiz.classList.add('vista-paga');
  // Se cambió en otra pestaña, o se vuelve a esta con «atrás».
  window.addEventListener('storage', function (event) { if (event.key === CLAVE || event.key === null) poner(guardado()); });
  window.addEventListener('pageshow', function (event) { if (event.persisted) poner(guardado()); });
  document.addEventListener('DOMContentLoaded', function () {
    var lista = document.querySelector('.menu-lista');
    if (!lista || document.getElementById('menu-tema')) return;
    var boton = document.createElement('button');
    boton.type = 'button'; boton.id = 'menu-tema'; boton.className = 'menu-link menu-tema';
    boton.setAttribute('role', 'switch');
    boton.innerHTML = '<span class="menu-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z"/></svg></span>Modo oscuro<span class="menu-tema-mando" aria-hidden="true"></span>';
    boton.addEventListener('click', function () { var oscuro = !raiz.classList.contains('nv-oscuro'); guardar(oscuro); poner(oscuro); });
    lista.appendChild(boton);
    poner(raiz.classList.contains('nv-oscuro'));
  });
})();
