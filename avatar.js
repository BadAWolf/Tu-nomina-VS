// Optional avatar for "Mi cuenta": a small drawing assembled from fixed pieces.
// Only the short code of the chosen pieces is stored with the account; no photo is ever uploaded.
(function () {
  const PARTS = Object.freeze({
    personaje: {title: 'Personaje', values: [['h', 'Hombre'], ['m', 'Mujer'], ['e', 'Escudo']]},
    piel: {title: 'Piel', values: [['1', 'Muy clara', '#f7d3b5'], ['2', 'Clara', '#e9b78f'], ['3', 'Media', '#cb8f63'], ['4', 'Morena', '#9a623c'], ['5', 'Oscura', '#6d4428']]},
    pelo: {title: 'Pelo', values: [['1', 'Negro', '#241e1c'], ['2', 'Castaño', '#5b3b24'], ['3', 'Pelirrojo', '#a8562c'], ['4', 'Rubio', '#dfb45e'], ['5', 'Canoso', '#b7bbc1']]},
    uniforme: {title: 'Uniforme', values: [['1', 'Azul marino', '#22346a'], ['2', 'Verde', '#21634f'], ['3', 'Negro', '#30343c'], ['4', 'Gris', '#66727f'], ['5', 'Granate', '#7f2c39'], ['6', 'Azul', '#2f73b8']]},
    fondo: {title: 'Fondo', values: [['1', 'Verde claro', '#cfe6d3'], ['2', 'Azul cielo', '#bdd7f6'], ['3', 'Amarillo', '#f6cf5c'], ['4', 'Melocotón', '#f8cbab'], ['5', 'Lila', '#d9cef4'], ['6', 'Gris claro', '#dde2e6']]}
  });
  const KEYS = Object.keys(PARTS), FIRST = 'h1212';
  const valid = code => typeof code === 'string' && code.length === KEYS.length && KEYS.every((key, i) => PARTS[key].values.some(value => value[0] === code[i]));
  const colour = (key, code) => PARTS[key].values.find(value => value[0] === code[KEYS.indexOf(key)])[2];
  const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

  // Every value comes from the lists above, so the markup never contains anything written by a person.
  function svg(code) {
    if (!valid(code)) return '';
    const kind = code[0], skin = colour('piel', code), hair = colour('pelo', code), cloth = colour('uniforme', code);
    const dark = shade(cloth, .62), deep = shade(cloth, .42), gold = '#f3cb5c', ink = '#1c2b27';
    const cap = '<path d="M33 41C32 20 46 12 60 12s28 8 27 29C70 34 50 34 33 41Z" fill="' + cloth + '"/><path d="M33 41C50 33 70 33 87 41l.4 6C70 40 50 40 32.6 47Z" fill="' + dark + '"/><path d="M35 46.5C50 39 70 39 85 46.5 82 54 72 49.5 60 49.5S38 54 35 46.5Z" fill="' + deep + '"/><path d="M60 17.5 67.5 20 66.8 27.5 60 32.5 53.2 27.5 52.5 20Z" fill="' + gold + '"/>';
    const eyes = y => '<ellipse cx="52" cy="' + y + '" rx="2.5" ry="3" fill="' + ink + '"/><ellipse cx="68" cy="' + y + '" rx="2.5" ry="3" fill="' + ink + '"/>';
    let figure;
    if (kind === 'e') {
      figure = '<path d="M60 34 88 43 85.5 73 74 90 60 101 46 90 34.5 73 32 43Z" fill="#2f8a6b" stroke="#143d31" stroke-width="3.5" stroke-linejoin="round"/><path d="M37 78h46l-4.5 7H41.5Z" fill="' + gold + '"/>' +
        '<ellipse cx="50" cy="60" rx="7" ry="8" fill="#fff"/><ellipse cx="70" cy="60" rx="7" ry="8" fill="#fff"/><circle cx="51" cy="61" r="3.6" fill="' + ink + '"/><circle cx="69" cy="61" r="3.6" fill="' + ink + '"/><path d="M53 71.5q7 6 14 0" fill="none" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round"/>' + cap;
    } else {
      const woman = kind === 'm', neck = shade(skin, .86);
      figure = (woman ? '<path d="M36 46C33 66 35 78 41 84h38c6-6 8-18 5-38Z" fill="' + hair + '"/>' : '') +
        '<path d="M12 122C12 98 28 90 47 86h26c19 4 35 12 35 36Z" fill="' + cloth + '"/>' +
        '<path d="M51 70h18v17l-9 9-9-9Z" fill="' + neck + '"/>' +
        '<path d="M50 83 60 95 49 103 42 87Z M70 83 60 95 71 103 78 87Z" fill="' + dark + '"/><path d="M60 95l5 5-3 5 4.5 17h-13L58 105l-3-5Z" fill="' + deep + '"/>' +
        '<path d="M80 100l7 2.3-.7 6.5L80 113l-6.3-4.2-.7-6.5Z" fill="' + gold + '"/><path d="M22 99l12-7M98 99 86 92" stroke="' + gold + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<circle cx="38.5" cy="57" r="4.8" fill="' + neck + '"/><circle cx="81.5" cy="57" r="4.8" fill="' + neck + '"/>' +
        '<path d="M39 46h42v13c0 13-9 21-21 21s-21-8-21-21Z" fill="' + skin + '"/>' +
        (woman ? '<path d="M38 44h9c-2 6-5 11-9 14Z M82 44h-9c2 6 5 11 9 14Z" fill="' + hair + '"/><path d="M80 74c12 3 15 16 8 28-5-4-6-10-12-15Z" fill="' + hair + '"/><path d="M47.6 56.8q1.4-3 5-2.9M72.4 56.8q-1.4-3-5-2.9" fill="none" stroke="' + ink + '" stroke-width="1.7" stroke-linecap="round"/>'
          : '<path d="M38.5 44h5v12l-5 2Z M81.5 44h-5v12l5 2Z" fill="' + hair + '"/>') +
        eyes(59) + '<path d="M53.5 68.5q6.5 5.5 13 0" fill="none" stroke="' + ink + '" stroke-width="2.3" stroke-linecap="round"/>' + cap;
    }
    return '<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false"><rect width="120" height="120" fill="' + colour('fondo', code) + '"/>' + figure + '</svg>';
  }

  // --- Screen: the circle in "Mi cuenta", the one in the top bar and the window to choose it ---
  let user = null, save = null, draft = FIRST, dialog = null, busy = false;
  const $ = id => document.getElementById(id);
  const chosen = () => { const code = user?.user_metadata?.nv_avatar; return valid(code) ? code : ''; };
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) if (key === 'text') node.textContent = value; else if (key === 'className') node.className = value; else node.setAttribute(key, value);
    node.append(...children);
    return node;
  };
  function paint() {
    const code = chosen(), circle = $('account-avatar'), edit = $('avatar-edit'), link = document.querySelector('.topbar-member');
    if (circle) {
      if (code) circle.innerHTML = svg(code);
      else circle.textContent = user?.email ? user.email[0].toUpperCase() : '';
      circle.classList.toggle('has-avatar', Boolean(code));
    }
    if (edit) edit.textContent = code ? 'Cambiar avatar' : 'Elegir avatar';
    if (link) {
      link.querySelector('.topbar-avatar')?.remove();
      if (code) { const small = el('span', {className: 'topbar-avatar', 'aria-hidden': 'true'}); small.innerHTML = svg(code); link.prepend(small); }
      link.classList.toggle('has-avatar', Boolean(code));
    }
  }
  function setUser(nextUser, nextSave) {
    user = nextUser; save = nextSave;
    if ($('avatar-edit')) $('avatar-edit').hidden = !user;
    if (!user && dialog?.open) dialog.close();
    paint();
  }
  function refresh() {
    $('avatar-preview').innerHTML = svg(draft);
    // The shield has no skin or hair, so those rows would do nothing.
    for (const key of ['piel', 'pelo']) $('avatar-' + key).hidden = draft[0] === 'e';
    for (const input of dialog.querySelectorAll('input[type=radio]')) input.checked = draft[KEYS.indexOf(input.name.slice(7))] === input.value;
    for (const thumb of dialog.querySelectorAll('[data-figure]')) thumb.innerHTML = svg(thumb.dataset.figure + draft.slice(1));
  }
  function row(key) {
    const part = PARTS[key], group = el('fieldset', {className: 'avatar-row', id: 'avatar-' + key}, el('legend', {text: part.title}));
    const list = el('div', {className: key === 'personaje' ? 'avatar-figures' : 'avatar-colours'});
    for (const [value, name, hex] of part.values) {
      const input = el('input', {type: 'radio', name: 'avatar-' + key, value});
      const mark = el('span', hex ? {className: 'avatar-swatch'} : {className: 'avatar-thumb', 'data-figure': value});
      if (hex) mark.style.background = hex;
      list.append(el('label', {}, input, mark, el('span', {className: hex ? 'avatar-name' : 'avatar-caption', text: name})));
    }
    group.append(list);
    return group;
  }
  const leave = () => window.VigilanteAuthUI ? window.VigilanteAuthUI.leave(dialog) : dialog.close();
  function build() {
    const close = el('button', {className: 'auth-close', type: 'button', 'aria-label': 'Cerrar', text: '×'});
    dialog = el('dialog', {className: 'auth-dialog avatar-dialog', id: 'avatar-dialog', 'aria-labelledby': 'avatar-title'},
      el('div', {className: 'auth-top'}, el('div', {className: 'auth-brand'}, el('img', {src: 'brand.svg', alt: '', width: '34', height: '34'}), el('span', {text: 'Calculadora Vigilante'}), close)),
      el('div', {className: 'auth-body'},
        el('h2', {id: 'avatar-title', tabindex: '-1', text: 'Elige tu avatar'}),
        el('div', {className: 'avatar-preview', id: 'avatar-preview', 'aria-hidden': 'true'}),
        ...KEYS.map(row),
        el('p', {className: 'avatar-note', text: 'Es un dibujo: no subes ninguna foto y solo lo ves tú.'}),
        el('div', {className: 'avatar-actions'},
          el('button', {type: 'button', className: 'account-primary', id: 'avatar-save', text: 'Guardar avatar'}),
          el('button', {type: 'button', className: 'account-secondary', id: 'avatar-clear', text: 'Usar mi inicial'})),
        el('p', {className: 'auth-status', id: 'avatar-status', role: 'status', 'aria-live': 'polite'})));
    document.body.append(dialog);
    window.VigilanteAuthUI?.adopt(dialog);
    close.addEventListener('click', leave);
    dialog.addEventListener('change', event => {
      const at = KEYS.indexOf(event.target.name?.slice(7));
      if (at < 0) return;
      const next = draft.slice(0, at) + event.target.value + draft.slice(at + 1);
      if (valid(next)) { draft = next; refresh(); }
    });
    $('avatar-save').addEventListener('click', () => store(draft));
    $('avatar-clear').addEventListener('click', () => store(null));
  }
  async function store(code) {
    if (busy || !user || !save) return;
    const owner = user, status = $('avatar-status');
    busy = true; status.textContent = 'Guardando…'; status.dataset.error = 'false';
    $('avatar-save').disabled = $('avatar-clear').disabled = true;
    try {
      const result = await save({nv_avatar: code});
      if (result?.error) throw result.error;
      owner.user_metadata = Object.assign({}, owner.user_metadata, {nv_avatar: code});
      if (owner === user) { paint(); leave(); window.VigilanteAuthUI?.toast(code ? 'Avatar guardado.' : 'Vuelves a ver tu inicial.'); }
    } catch (_) {
      status.textContent = 'No se ha podido guardar. Revisa la conexión y vuelve a intentarlo.'; status.dataset.error = 'true';
    } finally { busy = false; $('avatar-save').disabled = $('avatar-clear').disabled = false; }
  }
  function open() {
    if (!user) return;
    if (!dialog) build();
    draft = chosen() || FIRST;
    $('avatar-clear').hidden = !chosen();
    $('avatar-status').textContent = '';
    refresh();
    window.VigilanteAuthUI?.stay(dialog);
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.auth-body').scrollTop = 0;
    $('avatar-title').focus({preventScroll: true});
  }
  $('avatar-edit')?.addEventListener('click', open);

  window.VigilanteAvatar = Object.freeze({PARTS, FIRST, valid, svg, setUser, open});
})();
