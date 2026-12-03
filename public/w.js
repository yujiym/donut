/* donut widget loader: defines <donut-button> and <donut-widget>.
 *
 *   <script src="https://<host>/w.js" async></script>
 *   <donut-button profile="<your signed link token>" label="Buy me a coffee" icon="coffee" color="#ff813f" size="lg"></donut-button>
 *   <donut-widget profile="<token>" color="#0ea5e9"></donut-widget>
 *
 * `profile` is the part after `#` of your tip link (/p#<token>): your profile, signed by your wallet. Nothing is
 * looked up on a server; the widget checks the signature itself.
 *
 * The button is drawn here, in shadow DOM, so the page can style it freely. Paying happens in an iframe on the tip
 * origin, so the page around it never touches the payer's wallet, keys or the address paid.
 *
 * Styling, in order of precedence: attributes, then CSS custom properties on the element (--donut-color,
 * --donut-text-color, --donut-radius, --donut-font, --donut-shadow), then defaults. Parts: button, icon, label (donut-button);
 * frame (donut-widget, and the dialog's iframe); overlay, dialog, close (the dialog).
 * Events: each element fires a bubbling, composed "donut" CustomEvent, detail { type }, where type is
 * donut:submitted | donut:confirmed | donut:failed. The amount is never told to the page.
 *
 * Script-tag form: <script src=".../w.js" data-profile="<token>" [data-mode="button"] [data-label="..."]></script>
 */
(function () {
  'use strict';
  var script = document.currentScript || document.querySelector('script[src$="/w.js"]');
  if (!script || !window.customElements) return;
  var ORIGIN = new URL(script.src, location.href).origin;
  var TOKEN_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

  var ICONS = {
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    coffee: '<path d="M10 2v2M14 2v2M6 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    star: '<path d="M11.52 2.3a.53.53 0 0 1 .95 0l2.31 4.68a2.12 2.12 0 0 0 1.6 1.16l5.17.76a.53.53 0 0 1 .29.9l-3.74 3.64a2.12 2.12 0 0 0-.61 1.88l.88 5.14a.53.53 0 0 1-.77.56l-4.62-2.43a2.12 2.12 0 0 0-1.97 0L6.4 21.01a.53.53 0 0 1-.77-.56l.88-5.14a2.12 2.12 0 0 0-.61-1.88L2.16 9.8a.53.53 0 0 1 .29-.9l5.17-.76a2.12 2.12 0 0 0 1.6-1.16z"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    sparkles: '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0zM20 3v4M22 5h-4"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
  };
  var SIZES = {
    sm: { font: 13, py: 6, px: 12, icon: 14, gap: 6 },
    md: { font: 15, py: 9, px: 16, icon: 17, gap: 8 },
    lg: { font: 17, py: 12, px: 22, icon: 20, gap: 9 },
    xl: { font: 20, py: 16, px: 28, icon: 24, gap: 10 }
  };

  var isColor = function (v) { return !!v && v.length <= 64 && !/url\(|var\(|[;{}]/i.test(v) && CSS.supports('color', v); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var tokenOf = function (el) { var t = (el.getAttribute('profile') || '').trim().replace(/^.*#/, ''); return t.length <= 2000 && TOKEN_RE.test(t) ? t : null; };

  /** Black or white, whichever reads on `color`. */
  function contrastOn(color, probe) {
    probe.style.color = color;
    var m = getComputedStyle(probe).color.match(/[\d.]+/g);
    if (!m) return '#fff';
    var lum = function (c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    var L = 0.2126 * lum(+m[0]) + 0.7152 * lum(+m[1]) + 0.0722 * lum(+m[2]);
    return L > 0.4 ? '#111' : '#fff';
  }

  function iconHtml(icon) {
    if (icon === 'none') return '';
    if (/^https:\/\//.test(icon)) return '<img part="icon" class="icon" alt="" src="' + esc(icon) + '">';
    if (icon === 'donut') icon = '🍩';
    var svg = ICONS[icon];
    if (svg) return '<svg part="icon" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg + '</svg>';
    return '<span part="icon" class="icon emoji" aria-hidden="true">' + esc(Array.from(icon).slice(0, 2).join('')) + '</span>';
  }

  /** The URL of the widget's page, with the element's styling as checked parameters. */
  function embedUrl(el, profileToken, extra) {
    var q = new URLSearchParams();
    var color = el.getAttribute('color'), text = el.getAttribute('text-color');
    var radius = el.getAttribute('radius'), amounts = el.getAttribute('amounts'), token = el.getAttribute('token');
    if (isColor(color)) q.set('accent', color);
    if (isColor(text)) q.set('accentText', text);
    if (radius !== null && /^\d{1,2}$/.test(radius)) q.set('radius', radius);
    if (amounts) q.set('amounts', amounts);
    if (token) q.set('token', token);
    for (var k in extra || {}) q.set(k, extra[k]);
    var s = q.toString();
    // The token goes in the fragment: it never reaches the server.
    return ORIGIN + '/embed' + (s ? '?' + s : '') + '#' + profileToken;
  }

  // One listener for every frame: resize it, and re-fire what happened on the element that owns it.
  var owners = new Map();
  var spinners = new Map();
  window.addEventListener('message', function (e) {
    if (e.origin !== ORIGIN || !e.data || e.data.source !== 'donut') return;
    owners.forEach(function (owner, frame) {
      if (frame.contentWindow !== e.source) return;
      if (e.data.type === 'donut:resize') {
        var spin = spinners.get(frame);
        if (spin) { spin.remove(); spinners.delete(frame); }
        var h = Math.min(Math.max(+e.data.height || 0, 120), 900);
        frame.style.height = h + 'px';
      } else if (/^donut:(submitted|confirmed|failed)$/.test(e.data.type)) {
        var detail = { type: e.data.type };
        owner.dispatchEvent(new CustomEvent('donut', { detail: detail, bubbles: true, composed: true }));
      }
    });
  });

  function makeFrame(src, title, owner) {
    var f = document.createElement('iframe');
    f.src = src;
    f.title = title;
    f.setAttribute('part', 'frame');
    f.setAttribute('allow', 'clipboard-write');
    f.setAttribute('loading', 'lazy');
    owners.set(f, owner);
    return f;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // The dialog a <donut-button> opens: a native <dialog> in its own shadow host on <body>. showModal() puts it in the top
  // layer, makes the page behind it inert, keeps focus inside and closes it on Esc.

  var DIALOG_CSS =
    ':host{all:initial}' +
    'dialog{box-sizing:border-box;width:400px;max-width:calc(100% - 32px);max-height:calc(100% - 32px);padding:0;border:0;overflow:auto;background:var(--bg,#fff);border-radius:var(--r,18px);box-shadow:0 20px 60px rgba(0,0,0,.3);animation:f .15s ease-out}' +
    'dialog::backdrop{background:rgba(0,0,0,.45);animation:f .15s ease-out}' +
    'iframe{display:block;border:0;width:100%;height:240px;color-scheme:normal;transition:height .15s}' +
    // Until the frame draws (its first resize), a spinner where its own spinner will be.
    '.spin{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}' +
    '.spin::after{content:"";width:28px;height:28px;box-sizing:border-box;border-radius:50%;border:3px solid rgba(127,127,127,.25);border-top-color:#000;animation:s .8s linear infinite}' +
    '@keyframes s{to{transform:rotate(360deg)}}' +
    '@media (prefers-reduced-motion:reduce){.spin::after{animation-duration:2.4s}}' +
    '.close{position:absolute;top:8px;right:8px;width:30px;height:30px;border:0;border-radius:50%;background:rgba(127,127,127,.18);color:inherit;font:18px/30px system-ui;cursor:pointer;z-index:1}' +
    '@media (max-width:480px){dialog{width:100%;max-width:100%;margin:auto 0 0;border-radius:var(--r,18px) var(--r,18px) 0 0}}' +
    '@keyframes f{from{opacity:0}}';

  function openDialog(owner, src, title, radius) {
    var host = document.createElement('div');
    var root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + DIALOG_CSS + '</style><dialog part="dialog" aria-label="' + esc(title) + '"><button class="close" part="close" aria-label="Close" autofocus>&times;</button></dialog>';
    var dialog = root.querySelector('dialog');
    if (radius !== null) dialog.style.setProperty('--r', radius + 'px');
    var frame = makeFrame(src, title, owner);
    frame.removeAttribute('loading');
    dialog.appendChild(frame);
    var spin = document.createElement('div');
    spin.className = 'spin';
    spin.setAttribute('aria-hidden', 'true');
    dialog.appendChild(spin);
    spinners.set(frame, spin);
    var overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    // Esc, the close button and a click on the backdrop all end here; the browser puts focus back on the button.
    dialog.addEventListener('close', function () {
      owners.delete(frame);
      spinners.delete(frame);
      host.remove();
      document.documentElement.style.overflow = overflow;
    });
    // A click on the backdrop lands on the <dialog> itself: its content (button, iframe) covers the rest.
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    root.querySelector('.close').addEventListener('click', function () { dialog.close(); });
    document.body.appendChild(host);
    dialog.showModal();
  }

  // ---------------------------------------------------------------------------------------------------------------

  class TipButton extends HTMLElement {
    static get observedAttributes() {
      return ['profile', 'label', 'icon', 'color', 'text-color', 'size', 'radius', 'variant', 'floating', 'open'];
    }
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
    }
    connectedCallback() { this.render(); }
    attributeChangedCallback() { if (this.isConnected) this.render(); }

    render() {
      var token = tokenOf(this);
      var root = this.shadowRoot;
      if (!token) { root.innerHTML = ''; console.warn('[donut] <donut-button> needs a profile (the part after # of your tip link)'); return; }
      var size = SIZES[this.getAttribute('size')] || SIZES.md;
      var variant = this.getAttribute('variant') || 'solid';
      var color = this.getAttribute('color');
      var text = this.getAttribute('text-color');
      var radius = this.getAttribute('radius');
      var floating = this.getAttribute('floating');
      var label = this.hasAttribute('label') ? this.getAttribute('label') : 'Buy me a donut!';

      var c = isColor(color) ? color : 'var(--donut-color, #000)';
      var autoText = isColor(color) ? contrastOn(color, this._probe(root)) : '#fff';
      var t = isColor(text) ? text : variant === 'solid' ? 'var(--donut-text-color, ' + autoText + ')' : c;
      var r = radius === 'pill' ? '999px' : radius !== null && /^\d{1,3}$/.test(radius) ? radius + 'px' : 'var(--donut-radius, 999px)';
      var pos = floating === null ? '' : ':host{position:fixed;bottom:20px;' + (floating === 'left' ? 'left' : 'right') + ':20px;z-index:2147483646}';

      root.innerHTML =
        '<style>' +
        ':host{display:inline-block;vertical-align:middle}' + pos +
        'button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;' +
        'gap:' + size.gap + 'px;padding:' + size.py + 'px ' + size.px + 'px;font:600 ' + size.font + 'px/1.2 var(--donut-font, system-ui, -apple-system, "Segoe UI", sans-serif);' +
        'border-radius:' + r + ';transition:transform .1s, filter .15s, box-shadow .15s;' +
        (variant === 'outline' ? 'background:transparent;color:' + t + ';box-shadow:inset 0 0 0 2px ' + c + ';' :
         variant === 'ghost' ? 'background:transparent;color:' + t + ';' :
         'background:' + c + ';color:' + t + ';box-shadow:var(--donut-shadow, ' + (floating === null ? '0 1px 2px rgba(0,0,0,.12)' : '0 6px 24px rgba(0,0,0,.22)') + ');') +
        '}' +
        'button:hover{filter:brightness(1.06)}button:active{transform:scale(.97)}' +
        'button:focus-visible{outline:3px solid ' + c + ';outline-offset:2px}' +
        '.icon{width:' + size.icon + 'px;height:' + size.icon + 'px;flex:none;object-fit:contain}' +
        '.emoji{font-size:' + size.icon + 'px;line-height:1;width:auto;height:auto}' +
        '.probe{display:none}' +
        '</style>' +
        '<button part="button" type="button" aria-haspopup="dialog">' + iconHtml(this.getAttribute('icon') || 'donut') +
        (label ? '<span part="label">' + esc(label) + '</span>' : '') + '</button>';
      if (!label) root.querySelector('button').setAttribute('aria-label', 'Tip privately');

      var self = this;
      root.querySelector('button').addEventListener('click', function () { self.open(); });
    }

    _probe(root) {
      var p = root.querySelector('.probe');
      if (!p) { p = document.createElement('span'); p.className = 'probe'; root.appendChild(p); }
      return p;
    }

    /** Opens the tip form: a dialog (default), or the tip page in a tab (`open="tab"`, for pages whose CSP refuses
     * frames from the tip origin). */
    open() {
      var token = tokenOf(this);
      if (!token) return;
      if (this.getAttribute('open') === 'tab') {
        window.open(ORIGIN + '/p#' + token, '_blank', 'noopener');
        return;
      }
      var radius = this.getAttribute('radius');
      var rad = radius !== null && /^\d{1,2}$/.test(radius) ? radius : null;
      openDialog(this, embedUrl(this, token, { title: '0', bare: '1' }), 'Tip privately', rad);
    }
  }

  class TipWidget extends HTMLElement {
    static get observedAttributes() {
      return ['profile', 'color', 'text-color', 'radius', 'amounts', 'token', 'width', 'hide-title'];
    }
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
    }
    connectedCallback() { this.render(); }
    disconnectedCallback() { if (this._frame) owners.delete(this._frame); }
    attributeChangedCallback() { if (this.isConnected) this.render(); }

    render() {
      var token = tokenOf(this);
      var root = this.shadowRoot;
      if (this._frame) owners.delete(this._frame);
      if (!token) { root.innerHTML = ''; console.warn('[donut] <donut-widget> needs a profile (the part after # of your tip link)'); return; }
      var width = this.getAttribute('width');
      var w = width && /^\d{2,4}$/.test(width) ? width + 'px' : 'var(--donut-width, 380px)';
      root.innerHTML = '<style>:host{display:block;max-width:' + w + '}iframe{display:block;border:0;width:100%;height:320px;color-scheme:normal;background:transparent}</style>';
      this._frame = makeFrame(embedUrl(this, token, this.hasAttribute('hide-title') ? { title: '0' } : null), 'Tip privately', this);
      root.appendChild(this._frame);
    }
  }

  if (!customElements.get('donut-button')) customElements.define('donut-button', TipButton);
  if (!customElements.get('donut-widget')) customElements.define('donut-widget', TipWidget);

  // The old script-tag form: put the element right after the script, with data-* as attributes.
  var d = script.dataset;
  if (d.profile) {
    var el = document.createElement(d.mode === 'button' ? 'donut-button' : 'donut-widget');
    el.setAttribute('profile', d.profile);
    if (d.mode === 'button' && !('floating' in d)) el.setAttribute('floating', '');
    ['label', 'icon', 'color', 'textColor', 'size', 'radius', 'variant', 'floating', 'amounts', 'token', 'width', 'open'].forEach(function (k) {
      if (d[k] !== undefined) el.setAttribute(k.replace(/[A-Z]/g, function (m) { return '-' + m.toLowerCase(); }), d[k]);
    });
    // Old pages listened on window: the element's "donut" event bubbles up to it.
    script.parentNode.insertBefore(el, script.nextSibling);
  }
})();
