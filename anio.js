/* Importes por año en las guías: data-2027 guarda el texto de 2027. Desde el 1 de enero de 2027
   se muestra solo; los botones data-ver-anio permiten consultar el otro año en cualquier momento. */
(function () {
  'use strict';
  const buttons = document.querySelectorAll('[data-ver-anio]');
  function show(year) {
    for (const node of document.querySelectorAll('[data-2027]')) {
      if (!node.hasAttribute('data-2026')) node.setAttribute('data-2026', node.textContent);
      node.textContent = node.getAttribute('data-' + year);
    }
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.verAnio === String(year))));
  }
  show(new Date().getFullYear() >= 2027 ? 2027 : 2026);
  buttons.forEach(button => button.addEventListener('click', () => show(button.dataset.verAnio)));
})();
