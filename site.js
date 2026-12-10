/* Helden van Oranje site.js v0.37: attribuutmodules. Bron: site.js in WEAREBORING/helden-van-oranje. Elke module start alleen als zijn data-h-attribuut op de pagina staat. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function each(sel, fn) { [].forEach.call(document.querySelectorAll(sel), fn); }
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function num(el, attr, fallback) { var v = parseFloat(el.getAttribute(attr)); return isNaN(v) ? fallback : v; }

  /* data-h-year: zet het huidige jaar (bijvoorbeeld het copyright in de footer) */
  each('[data-h-year]', function (el) { el.textContent = new Date().getFullYear(); });

  /* data-h-form: eigen formuliernaam en redirect per instantie. Naam en redirect van een
     formulier in een component zijn niet aan props te koppelen; webflow.js leest data-name bij verzenden en
     data-redirect bij het starten, dus dit moet vóór Webflow.ready draaien (site.js staat in de footer). */
  each('[data-h-form-name], [data-h-form-redirect]', function (wrap) {
    var form = wrap.querySelector('form');
    if (!form) return;
    var name = (wrap.getAttribute('data-h-form-name') || '').trim();
    var redirect = (wrap.getAttribute('data-h-form-redirect') || '').trim();
    if (name) form.setAttribute('data-name', name);
    // Alleen paden op deze site ("/..."), geen externe of protocol-relatieve URL's ("//" of "/\", dat browsers als "//" lezen)
    if (/^\/(?![\/\\])/.test(redirect)) { form.setAttribute('data-redirect', redirect); form.setAttribute('redirect', redirect); }
  });

  /* GSAP: gebruikt Webflow zelf al gsap (bijvoorbeeld voor de nav), dan nemen we die. Anders laden we hem van het
     Webflow-CDN; houd de versie gelijk aan die van Webflow. */
  var gsapWaiting;
  function withGsap(fn) {
    if (window.gsap) return fn(window.gsap);
    // Vragen meer modules hem tegelijk, dan maar één keer laden
    if (gsapWaiting) return gsapWaiting.push(fn);
    gsapWaiting = [fn];
    var s = document.createElement('script');
    s.src = 'https://cdn.prod.website-files.com/gsap/3.15.0/gsap.min.js';
    s.onload = function () { if (window.gsap) gsapWaiting.forEach(function (f) { f(window.gsap); }); };
    document.head.appendChild(s);
  }
  // ScrollTrigger van hetzelfde CDN en dezelfde versie als gsap.
  // shortcut: laadt per aanroep; nu is data-h-kleur de enige, krijgt hij er meer, wacht dan in een rij zoals withGsap
  function withScrollTrigger(fn) {
    withGsap(function (gsap) {
      function go() { gsap.registerPlugin(window.ScrollTrigger); fn(gsap, window.ScrollTrigger); }
      if (window.ScrollTrigger) return go();
      var s = document.createElement('script');
      s.src = 'https://cdn.prod.website-files.com/gsap/3.15.0/ScrollTrigger.min.js';
      s.onload = function () { if (window.ScrollTrigger) go(); };
      document.head.appendChild(s);
    });
  }

  /* Intro na het doek (loader en paginaovergang, zie "Het oranje doek" verderop). Het inline script in de site-head zet
     html.hvo-cover als de pagina afgedekt start; dan wachten de vlag en de confetti (onIntro) tot het doek wegtrekt en
     staat Lenis stil. Zonder afdekking starten ze meteen, zoals altijd. */
  var root = document.documentElement;
  var covered = root.classList.contains('hvo-cover') && !reduce.matches;
  var introDone = !covered, introQueue = [], hvoLenis = null;
  function onIntro(fn) { if (introDone) fn(); else introQueue.push(fn); }
  function intro() {
    if (introDone) return;
    introDone = true;
    if (hvoLenis) hvoLenis.start();
    introQueue.splice(0).forEach(function (fn) { fn(); });
    document.dispatchEvent(new CustomEvent('hvo:loader-done'));
  }

  /* iOS 26, de voet: de zoekbalk zweeft onderaan, een fixed laag eindigt erboven (WebKit-bug 297779) en de strook erachter
     toont het document. Daar kan een fixed doek niet komen. Daarom, zolang een doek beweegt (wegtrekken, inschuiven, het
     mobiele menu): het vlak van het doek wordt onderaan s langer, zodat zijn onderrand bij de schermrand begint, en een
     gewoon element in de doekkleur (de voet) ligt absoluut in de strook en wordt elke frame geknipt op de schuine randen
     van het vlak. voet() geeft s terug; de tweens schuiven s verder (y), zodat het doek ook dan helemaal weg is. Alleen het
     vlak wordt langer en niet het doek zelf: een langer fixed doek laat Safari de strook al in de doekkleur zetten
     voordat het doek er is. De voet maakt de pagina niet langer (hoogte tot het einde van het document). Alleen op iOS
     (-webkit-touch-callout); elders is s 0 en verandert er niets. Stilstaand dekt hvo-dicht de strook. */
  var voetEl = null, voetTick = null, voetLang = [];
  function strook() {
    if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return 0;
    // shortcut: schermhoogte min layout-viewport telt de statusbalk mee; dat stuk valt onder het scherm en is onzichtbaar
    var h = innerWidth > innerHeight ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
    return Math.max(0, h - innerHeight);
  }
  // binnen: wat in het vlak op afstand d van de onderrand hoort te blijven (het patroon van het menu)
  function voet(doek, vlak, binnen) {
    var s = strook(), gsap = window.gsap;
    if (!s || !gsap) return 0;
    var d = -parseFloat(getComputedStyle(doek).top), top = scrollY + innerHeight;
    vlak.style.bottom = -s + 'px';
    if (binnen) binnen.style.bottom = d + s + 'px';
    voetLang = [vlak, binnen];
    if (!voetEl) {
      voetEl = document.createElement('div');
      voetEl.className = 'hvo-doek_voet';
      voetEl.setAttribute('aria-hidden', 'true');
      voetEl.style.cssText = 'position:absolute;left:0;right:0;z-index:2147483000;pointer-events:none';
      document.body.appendChild(voetEl);
    }
    voetEl.style.display = 'none';
    voetEl.style.top = top + 'px';
    voetEl.style.height = clamp(root.scrollHeight - top, 0, s) + 'px';
    voetEl.style.backgroundColor = getComputedStyle(vlak).backgroundColor;
    voetEl.style.display = '';
    function tick() {
      var r = vlak.getBoundingClientRect(), o = innerHeight;
      voetEl.style.clipPath = 'polygon(0 ' + (r.top + d - o) + 'px,100% ' + (r.top - o) + 'px,100% ' + (r.bottom - d - o) + 'px,0 ' + (r.bottom - o) + 'px)';
    }
    tick();
    if (voetTick) gsap.ticker.remove(voetTick);
    gsap.ticker.add(voetTick = tick);
    return s;
  }
  function voetUit() {
    if (voetTick) window.gsap.ticker.remove(voetTick);
    voetTick = null;
    voetLang.forEach(function (el) { if (el) el.style.bottom = ''; });
    voetLang = [];
    if (voetEl) voetEl.style.display = 'none';
  }

  /* data-h-lenis (op body of page-wrapper): smooth scroll met Lenis, als het project dat wil. Afgesproken uitzondering op
     "alleen GSAP": Lenis vlakt alleen het scrollen met muiswiel en trackpad af en laat de gewone scroll staan, dus sticky en
     scroll-events blijven werken. Niet bij touch (standaard van Lenis) en niet bij reduced motion. Loopt op de ticker van GSAP.
     De css staat in site.css. Een element met data-lenis-prevent scrolt zelf. */
  if (document.querySelector('[data-h-lenis]') && !reduce.matches) withGsap(function (gsap) {
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/lenis@1.3.26/dist/lenis.min.js';
    s.onload = function () {
      if (!window.Lenis) return;
      var lenis = hvoLenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 0.9, anchors: true, autoRaf: false });
      // Staat het doek nog over de pagina, dan scrolt hij pas na het wegtrekken (intro)
      if (!introDone) lenis.stop();
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
      // ScrollTrigger (data-h-kleur) laadt los hiervan; zo blijft hij gelijk met het zachte scrollen
      lenis.on('scroll', function () { if (window.ScrollTrigger) window.ScrollTrigger.update(); });
    };
    document.head.appendChild(s);
  });

  /* data-h-nav (Global - Nav): dropdowns en het mobiele menu, zonder Navbar of Dropdown van Webflow.
     data-h-dropdown om elk menu met daarin -toggle (button) en -panel; data-h-nav-toggle (hamburger, onder 992px) opent
     data-h-nav-menu. Klik opent en sluit, op desktop met muis ook hover; Escape en een klik buiten de nav sluiten.
     Panelen en het mobiele menu staan in Webflow op display none: site.js zet display flex inline.
     Mobiel menu, concept A "het doek" (Figma, pagina Mobiele navigatie): nav_mobile ligt fixed over het scherm, onder de
     balk. Openen (ongeveer 1,05 s): het doek (data-h-nav-doek; vorm, schaduw en patroon in Global - Styles > CSS - Menu)
     valt schuin in (0,5 s, power3.inOut) in de kleur die de nav op dat moment heeft (oranje, of blauw via data-h-kleur);
     de hamburger gaat via de tussenstand naar een kruis (0,3 s) en Tickets in de balk (data-h-nav-tickets) fadet weg;
     vanaf 0,3 s het patroon (data-h-nav-patroon) en de links (data-h-nav-links, stagger 0,05), op 0,35 s popt het embleem
     (data-h-nav-logo), op 0,55 s datum, plaats en socials (data-h-nav-info), op 0,65 s de grote knop: data-h-nav-cta
     "oranje" (Button Primary) of "blauw" (Button Accent), de andere blijft verborgen. Sluiten (ongeveer 0,6 s): inhoud
     weg (0,2 s), dan trekt het doek omhoog weg. Elke klik kilt de lopende tijdlijn en speelt vanaf de huidige stand, dus
     snel dubbel tikken loopt niet vast. Reduced motion: alleen een fade (0,2 s, sluiten 0,15 s), de hamburger wisselt direct.
     Zolang het open is: aria-expanded en aria-label "Menu sluiten", Lenis stil en overflow hidden op html (scrollbar-gutter
     in head.html houdt de breedte gelijk), de rest van de pagina inert en Tab blijft binnen balk en menu. De focus gaat
     naar de eerste link als die staat; Escape sluit en zet de focus terug op de hamburger. Vanaf 992px en bij terug uit
     de bfcache gaat het menu zonder animatie dicht. Focus altijd met preventScroll: de Oranje-nav is sticky in de flow en
     een gewone focus() scrolt dan naar zijn plek bovenaan de pagina. iOS 26: is het doek helemaal ingevallen, dan krijgt
     body de doekkleur (net als html) en staan de broers van de nav (main, footer) op visibility hidden, zodat de strook
     achter de zwevende zoekbalk de menukleur toont; uit bij het begin van sluiten (ook vanaf 992px en bfcache). Tijdens
     openen en sluiten beweegt de voet mee (zie iOS 26, de voet). Zolang het menu open is, heeft het z-index 0 en de balk
     (ouder van de hamburger) z-index 1 in plaats van de -1 uit Webflow: een fixed menu met negatieve z-index liet Safari 26
     de strook achter de zoekbalk na het sluiten effen oranje houden, ook na scrollen. Een menulink: zie Het oranje doek (het overgangsdoek fadet over het menu). */
  each('[data-h-nav]', function (nav) {
    var hover = window.matchMedia('(hover: hover) and (min-width: 992px)');
    var drops = [].slice.call(nav.querySelectorAll('[data-h-dropdown]'));
    var navToggle = nav.querySelector('[data-h-nav-toggle]');
    var menu = nav.querySelector('[data-h-nav-menu]');
    var gsap = null;
    if (drops.length || menu) withGsap(function (g) { gsap = g; });
    function toggleOf(dd) { return dd.querySelector('[data-h-dropdown-toggle]'); }
    function isOpen(dd) { var t = toggleOf(dd); return !!t && t.getAttribute('aria-expanded') === 'true'; }
    function setDrop(dd, open) {
      var toggle = toggleOf(dd), panel = dd.querySelector('[data-h-dropdown-panel]');
      if (!toggle || !panel) return;
      var caret = toggle.querySelector('svg');
      toggle.setAttribute('aria-expanded', open);
      panel.style.display = open ? 'flex' : '';
      // Pijltje draait mee; zolang GSAP nog laadt springt hij
      if (caret && gsap) gsap.to(caret, { rotation: open ? 180 : 0, duration: reduce.matches ? 0 : 0.2, ease: 'power2.out', overwrite: true });
      else if (caret) caret.style.transform = open ? 'rotate(180deg)' : '';
    }
    function closeDrops(except) { drops.forEach(function (dd) { if (dd !== except && isOpen(dd)) setDrop(dd, false); }); }

    function all(sel) { return menu ? [].slice.call(menu.querySelectorAll(sel)) : []; }
    var doek = menu && menu.querySelector('[data-h-nav-doek]'), vlak = doek && doek.firstElementChild;
    var patroon = all('[data-h-nav-patroon]'), links = all('[data-h-nav-links] > *'), info = all('[data-h-nav-info] > *'), ctas = all('[data-h-nav-cta]');
    var tickets = nav.querySelector('[data-h-nav-tickets]'), logo = nav.querySelector('[data-h-nav-logo]');
    var lijnen = navToggle ? [].slice.call(navToggle.children) : [];
    // Eigen kleur van de nav (oranje); wijkt hij bij openen af, dan heeft data-h-kleur hem blauw gemaakt
    var navKleur = getComputedStyle(nav).backgroundColor, menuTl = null;
    // iOS 26: zolang het menudoek helemaal dicht is geen pagina eronder (zie hvo-dicht bij Het oranje doek); body krijgt de
    // kleur die lock() al op html zet. Bij een menulink neemt hvo-dicht het over (!important in head.html).
    function dekt(on) {
      document.body.style.backgroundColor = on ? root.style.backgroundColor : '';
      [].forEach.call(nav.parentNode.children, function (el) { if (el !== nav) el.style.visibility = on ? 'hidden' : ''; });
    }
    function menuOpen() { return !!navToggle && navToggle.getAttribute('aria-expanded') === 'true'; }
    function lock(on) {
      root.style.overflow = on ? 'hidden' : '';
      // De scrollbalkruimte (scrollbar-gutter) blijft staan en toont de achtergrond van html: die krijgt de kleur van het doek
      root.style.backgroundColor = on && vlak ? getComputedStyle(vlak).backgroundColor : '';
      if (hvoLenis) { if (on) hvoLenis.stop(); else hvoLenis.start(); }
      [].forEach.call(nav.parentNode.children, function (el) { if (el !== nav) el.inert = on; });
      if (tickets) tickets.inert = on;
      // iOS 26: open met z-index -1 (Webflow) houdt Safari na sluiten een effen strook achter de zoekbalk; 0 met de balk op 1 niet
      menu.style.zIndex = on ? '0' : '';
      navToggle.parentNode.style.zIndex = on ? '1' : '';
    }
    // Dicht en opgeruimd: alle inline stijlen weg, zodat de classes het weer overnemen
    function klaar() {
      var els = [menu, doek, tickets, logo].concat(patroon, links, info, ctas, lijnen).filter(Boolean);
      if (gsap) gsap.set(els, { clearProps: 'all' }); else els.forEach(function (el) { el.removeAttribute('style'); });
      voetUit();
      lock(false);
    }
    // Hamburger: buitenste lijnen naar het midden (tussenstand), dan draaien tot een kruis; terug andersom
    function kruis(tl, open) {
      if (lijnen.length !== 3) return;
      var dy = lijnen[1].offsetTop - lijnen[0].offsetTop, buiten = [lijnen[0], lijnen[2]], d = reduce.matches ? 0 : 0.15;
      if (open) tl.to(buiten, { y: function (i) { return i ? -dy : dy; }, duration: d, ease: 'power2.in' }, 0)
        .to(lijnen[1], { opacity: 0, duration: d, ease: 'power2.in' }, 0)
        .to(buiten, { rotation: function (i) { return i ? -45 : 45; }, duration: d, ease: 'power2.out' }, d);
      else tl.to(buiten, { rotation: 0, duration: d, ease: 'power2.in' }, 0)
        .to(buiten, { y: 0, duration: d, ease: 'power2.out' }, d)
        .to(lijnen[1], { opacity: 1, duration: d, ease: 'power2.out' }, d);
    }
    function eersteLink() { var f = document.activeElement; if (links[0] && (f === navToggle || f === document.body)) links[0].focus({ preventScroll: true }); }
    function setMenu(open, instant) {
      if (!navToggle || !menu || open === menuOpen()) return;
      navToggle.setAttribute('aria-expanded', open);
      navToggle.setAttribute('aria-label', open ? 'Menu sluiten' : 'Menu openen');
      if (menuTl) { menuTl.kill(); menuTl = null; }
      if (!open) dekt(false);
      if (!open && menu.contains(document.activeElement)) navToggle.focus({ preventScroll: true });
      if (!open && (instant || !gsap)) return klaar();
      var cta = ctas.filter(function (c) { return c.style.display !== 'none'; });
      var dicht = menu.style.display !== 'flex';
      if (open) {
        var kleur = getComputedStyle(nav).backgroundColor, blauw = kleur !== navKleur;
        if (vlak && kleur !== 'rgba(0, 0, 0, 0)') vlak.style.backgroundColor = kleur;
        cta = ctas.filter(function (c) { return (c.getAttribute('data-h-nav-cta') === 'blauw') === blauw; });
        ctas.forEach(function (c) { c.style.display = cta.indexOf(c) > -1 ? '' : 'none'; });
        menu.style.display = 'flex';
        lock(true);
        if (!gsap) { dekt(true); return eersteLink(); }
      }
      var tl = menuTl = gsap.timeline();
      kruis(tl, open);
      if (reduce.matches) {
        if (open && dicht) gsap.set(menu, { opacity: 0 });
        tl.to(menu, { opacity: open ? 1 : 0, duration: open ? 0.2 : 0.15, ease: 'power1.out' }, 0)
          .to(tickets, { opacity: open ? 0 : 1, duration: 0.15, ease: 'power1.out' }, 0);
        if (open) { tl.call(dekt, [true], 0.2); eersteLink(); }
      } else if (open) {
        var s = doek && patroon[0] ? voet(doek, vlak, patroon[0]) : 0;
        if (dicht) {
          gsap.set(doek, { yPercent: -100, y: -s });
          gsap.set(patroon, { opacity: 0 });
          gsap.set(links, { y: 48, opacity: 0, rotation: 4, transformOrigin: '0% 100%' });
          gsap.set(info, { y: 16, opacity: 0 });
          gsap.set(cta, { scale: 0.9, opacity: 0 });
          tl.fromTo(logo, { scale: 0.8, rotation: -8 }, { scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(1.7)', immediateRender: false }, 0.35);
        }
        tl.to(doek, { yPercent: 0, y: 0, duration: 0.5, ease: 'power3.inOut' }, 0)
          .call(dekt, [true], 0.5)
          .to(tickets, { opacity: 0, duration: 0.2, ease: 'power1.out' }, 0)
          .to(patroon, { opacity: 1, duration: 0.6, ease: 'power1.out' }, 0.3)
          .to(links, { y: 0, opacity: 1, rotation: 0, duration: 0.45, ease: 'power3.out', stagger: 0.05 }, 0.3)
          .to(info, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out', stagger: 0.05 }, 0.55)
          .to(cta, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.7)' }, 0.65)
          // Focus naar de eerste link zodra die staat
          .call(eersteLink, null, 0.75);
      } else {
        var s2 = doek && patroon[0] ? voet(doek, vlak, patroon[0]) : 0;
        tl.to(links.concat(info, cta), { y: -16, opacity: 0, duration: 0.2, ease: 'power2.in', stagger: { each: 0.03, from: 'end' } }, 0)
          .to(doek, { yPercent: -100, y: -s2, duration: 0.45, ease: 'power3.inOut' }, 0.15)
          .to(tickets, { opacity: 1, duration: 0.2, ease: 'power1.out' }, 0.4);
      }
      if (!open) tl.eventCallback('onComplete', klaar);
    }
    drops.forEach(function (dd) {
      var toggle = toggleOf(dd), timer;
      if (!toggle) return;
      toggle.addEventListener('click', function (e) {
        // Een muisklik op desktop opent alleen (de hover had hem al open); toetsenbord en touch wisselen
        var open = (e.detail > 0 && hover.matches) || !isOpen(dd);
        closeDrops(dd);
        setDrop(dd, open);
      });
      dd.addEventListener('mouseenter', function () { if (!hover.matches) return; clearTimeout(timer); closeDrops(dd); setDrop(dd, true); });
      // Vertraging: tussen knop en paneel zit een marge waar de muis even buiten de dropdown is
      dd.addEventListener('mouseleave', function () { if (hover.matches) timer = setTimeout(function () { setDrop(dd, false); }, 200); });
      dd.addEventListener('focusout', function (e) { if (e.relatedTarget && !dd.contains(e.relatedTarget)) setDrop(dd, false); });
    });
    if (navToggle && menu) navToggle.addEventListener('click', function () { setMenu(!menuOpen()); });
    document.addEventListener('keydown', function (e) {
      // Focus-trap: Tab en Shift+Tab blijven binnen balk en menu
      if (e.key === 'Tab' && menuOpen()) {
        var f = [].filter.call(nav.querySelectorAll('a[href], button'), function (el) { return el.getClientRects().length && !el.closest('[inert]'); });
        var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus({ preventScroll: true }); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus({ preventScroll: true }); }
      }
      if (e.key !== 'Escape') return;
      var open = drops.filter(isOpen)[0];
      if (open) { setDrop(open, false); toggleOf(open).focus({ preventScroll: true }); }
      else if (menuOpen()) { setMenu(false); navToggle.focus({ preventScroll: true }); }
    });
    document.addEventListener('click', function (e) { if (!nav.contains(e.target)) { closeDrops(); setMenu(false); } });
    window.matchMedia('(min-width: 992px)').addEventListener('change', function (e) { if (e.matches) setMenu(false, true); });
    addEventListener('pageshow', function (e) { if (e.persisted) setMenu(false, true); });

    // Sticky en altijd oranje staat in Webflow (nav_component); ankers onder de nav via scroll-padding-top in site.css
  });

  /* data-h-hover: hover-animatie met GSAP, alleen op desktop met muis.
     data-h-hover op het element waar je overheen gaat; kinderen met data-h-hover-x en/of -y (rem, px of %) en/of
     data-h-hover-scale bewegen mee. Duur in seconden: data-h-hover-duration (standaard 0.6) en -duration-out (0.4).
     Na het teruggaan neemt de class de stijl weer over (clearProps). */
  var hovers = document.querySelectorAll('[data-h-hover]');
  if (hovers.length) withGsap(function (gsap) {
    var desktop = window.matchMedia('(hover: hover) and (min-width: 992px)');
    function axis(t, name, vars) {
      var v = t.getAttribute('data-h-hover-' + name);
      if (v === null) return;
      var pct = /%$/.test(v);
      vars[name] = pct ? 0 : v;
      vars[name + 'Percent'] = pct ? parseFloat(v) : 0;
    }
    [].forEach.call(hovers, function (trigger) {
      var targets = [].filter.call(trigger.querySelectorAll('[data-h-hover-x], [data-h-hover-y], [data-h-hover-scale]'), function (t) {
        return t.closest('[data-h-hover]') === trigger;
      });
      if (!targets.length) return;
      trigger.addEventListener('mouseenter', function () {
        if (!desktop.matches || reduce.matches) return;
        targets.forEach(function (t) {
          // Ruststand uit de class (ook een translate in %) onthouden, zodat het terugkeren klopt
          if (!t._hoverRest) t._hoverRest = { x: gsap.getProperty(t, 'x'), y: gsap.getProperty(t, 'y'), xPercent: gsap.getProperty(t, 'xPercent'), yPercent: gsap.getProperty(t, 'yPercent'), scale: gsap.getProperty(t, 'scale') };
          var vars = { duration: num(t, 'data-h-hover-duration', 0.6), ease: 'expo.out', overwrite: true };
          axis(t, 'x', vars);
          axis(t, 'y', vars);
          if (t.hasAttribute('data-h-hover-scale')) vars.scale = num(t, 'data-h-hover-scale', 1);
          gsap.to(t, vars);
        });
      });
      trigger.addEventListener('mouseleave', function () {
        targets.forEach(function (t) {
          var rest = t._hoverRest;
          if (!rest) return;
          gsap.to(t, { x: rest.x, y: rest.y, xPercent: rest.xPercent, yPercent: rest.yPercent, scale: rest.scale, duration: num(t, 'data-h-hover-duration-out', 0.4), ease: 'expo.out', overwrite: true,
            onComplete: function () { gsap.set(t, { clearProps: 'transform' }); t._hoverRest = null; } });
        });
      });
    });
  });
  /* Draaiende stralen bij hover, gedeeld door data-h-artiest-hover en data-h-collage. start: de stralen komen op gang
     (0.45s, daarna 24s per ronde), schalen naar 1.06 en lichten op (0.6s); de lagen (foto) schalen een fractie op. move:
     de lagen parallaxen mee met de muis, de stralen een fractie tegengesteld. stop: het draaien remt af in 1.8s en blijft
     staan waar het is, het licht dooft, de lagen gaan terug. Reduced motion: alleen het oplichten. o.stralen() geeft de
     laag die draait (mag hem dan pas maken), o.licht met o.aan en o.uit het oplichten, o.lagen [{el, f, scale}] met f als
     deel van de breedte van het vlak, o.straal de tegengestelde factor van de stralen. */
  var hoverMuis = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 992px)');
  function draaiHover(gsap, o) {
    var spin = null, stralen = null, aan = false, muisAan = false, qs = null;
    function start(metMuis) {
      var beweeg = !reduce.matches;
      muisAan = metMuis && beweeg;
      if (aan) return;
      aan = true;
      if (!stralen) stralen = o.stralen();
      gsap.to(o.licht, Object.assign({ duration: 0.6, ease: 'power2.out', overwrite: 'auto' }, o.aan));
      if (!beweeg) return;
      stralen.style.willChange = 'transform';
      if (!spin) {
        spin = gsap.to(stralen, { rotation: '+=360', duration: 24, ease: 'none', repeat: -1, paused: true });
        qs = [stralen].concat(o.lagen.map(function (l) { return l.el; })).map(function (t, i) {
          var d = i ? 0.7 : 0.9;
          return [gsap.quickTo(t, 'x', { duration: d, ease: 'power3.out' }), gsap.quickTo(t, 'y', { duration: d, ease: 'power3.out' })];
        });
      }
      // Kort optrekken vanuit stilstand (0.45s), zodat de draai direct merkbaar begint maar niet schokt
      spin.timeScale(Math.max(spin.timeScale(), 0.001)).play();
      gsap.to(spin, { timeScale: 1, duration: 0.45, ease: 'power2.out', overwrite: true });
      gsap.to(stralen, { scale: 1.06, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
      if (muisAan) o.lagen.forEach(function (l) {
        l.el.style.willChange = 'transform';
        // Groeit vanaf de bovenkant, zodat een onderrand bij het verschuiven niet loskomt
        gsap.to(l.el, { scale: l.scale, transformOrigin: '50% 0%', duration: 0.9, ease: 'power3.out', overwrite: 'auto' });
      });
    }
    function stop() {
      if (!aan) return;
      aan = false; muisAan = false;
      gsap.to(o.licht, Object.assign({ duration: 1, ease: 'power2.out', overwrite: 'auto' }, o.uit));
      if (!spin) return;
      gsap.to(spin, { timeScale: 0, duration: 1.8, ease: 'power2.out', overwrite: true, onComplete: function () { spin.pause(); stralen.style.willChange = ''; } });
      gsap.to(stralen, { scale: 1, duration: 1.2, ease: 'power3.out', overwrite: 'auto' });
      qs.forEach(function (q) { q[0](0); q[1](0); });
      o.lagen.forEach(function (l) {
        gsap.to(l.el, { scale: 1, duration: 0.9, ease: 'power3.out', overwrite: 'auto', onComplete: function () { if (!aan) l.el.style.willChange = ''; } });
      });
    }
    function move(e, box) {
      if (!muisAan || !qs) return;
      var w = box.width, nx = clamp((e.clientX - box.left) / box.width * 2 - 1, -1, 1), ny = clamp((e.clientY - box.top) / box.height * 2 - 1, -1, 1);
      qs.forEach(function (q, i) { var f = i ? o.lagen[i - 1].f : -o.straal; q[0](nx * w * f); q[1](ny * w * f); });
    }
    return { start: start, stop: stop, move: move };
  }

  /* data-h-artiest-hover (Item - Artiest, op de link artist-card_link): draaiHover met data-h-artiest-hover-stralen als
     stralen en data-h-artiest-hover-foto als laag (2,5% van de kaartbreedte, schaal 1.035), stralen 1,2% tegengesteld.
     Toetsenbordfocus: alleen de stralen. De stralenlaag is ruim groter dan de kaart (482% breed, vierkant), dus bij draaien
     komen de hoeken nooit in beeld. */
  var artiestHovers = document.querySelectorAll('[data-h-artiest-hover]');
  if (artiestHovers.length) withGsap(function (gsap) {
    [].forEach.call(artiestHovers, function (card) {
      var stralen = card.querySelector('[data-h-artiest-hover-stralen]');
      var foto = card.querySelector('[data-h-artiest-hover-foto]');
      if (!stralen) return;
      // Het licht: dezelfde stralen nog drie keer plus een zachte gloed, alleen rond het midden (masker). Een kind van de
      // stralenlaag (40% ervan, gecentreerd), zodat hij meedraait; de SVG is wit op 5%, dus vier lagen lichten duidelijk op
      var licht = document.createElement('div'), svg = getComputedStyle(stralen).backgroundImage, mask = 'radial-gradient(circle closest-side,black 30%,transparent)';
      licht.setAttribute('aria-hidden', 'true');
      licht.style.cssText = 'position:absolute;left:30%;top:30%;width:40%;height:40%;pointer-events:none;opacity:0;' +
        'background-image:radial-gradient(circle closest-side,rgb(255 255 255/.2),transparent),' + [svg, svg, svg].join(',') + ';' +
        'background-size:100% 100%,250% 250%,250% 250%,250% 250%;background-position:50% 50%;background-repeat:no-repeat;' +
        '-webkit-mask-image:' + mask + ';mask-image:' + mask;
      stralen.appendChild(licht);
      var h = draaiHover(gsap, {
        // Translate in % zoals in de class, zodat GSAP hem niet als px vastzet
        stralen: function () { gsap.set(stralen, { xPercent: -50, yPercent: -50, x: 0, y: 0 }); return stralen; },
        licht: licht, aan: { opacity: 1 }, uit: { opacity: 0 }, straal: 0.012,
        lagen: foto ? [{ el: foto, f: 0.025, scale: 1.035 }] : []
      });
      card.addEventListener('mouseenter', function () { if (hoverMuis.matches) h.start(true); });
      card.addEventListener('mousemove', function (e) { h.move(e, card.getBoundingClientRect()); });
      card.addEventListener('mouseleave', function () { if (!card.matches(':focus-visible')) h.stop(); });
      card.addEventListener('focus', function () { if (card.matches(':focus-visible')) h.start(false); });
      card.addEventListener('blur', function () { if (!card.matches(':hover')) h.stop(); });
    });
  });

  /* data-h-collage (lineup-visual_component in Section - Line-up Home): per artiest. Vlak (data-h-collage-tile) en foto
     (data-h-collage-photo) met dezelfde positienaam (top-left, top, ...) zijn een paar. Wat de muis raakt bepaalt het paar:
     de bovenste foto onder de muis, anders het vlak (via elementsFromPoint, dat de clip-path van de vlakken volgt). Bij
     hover verschijnen in dat vlak de stralen van de artiestkaarten achter de artiest (een laag in het vlak, dus geknipt op
     zijn schuine vorm en nooit over de naden), draaiend rond het zwaartepunt van de vorm van het vak; de laag is een
     vierkant rond dat punt dat de hoeken van het vlak ook gedraaid dekt. De foto parallaxt 2% van de vlakbreedte mee en schaalt naar
     1.03, de stralen 1,2% tegengesteld. De rest van de collage blijft stil. Leunt op het asset artiest-stralen.svg
     (6b17d965eded26b2a5698ecf, ook in artist-card_rays).
     Een foto mag alleen aan de bovenkant buiten zijn vak komen: site.js zet elke foto in een div met een clip-path die de
     randen van zijn vak volgt (de naden en de rand van de collage), behalve de randen aan de bovenkant (normaal naar boven),
     in rust en tijdens de parallax. Leunt op clip-path polygon in % op de vlakken. */
  var STRALEN_SVG = 'url("https://cdn.prod.website-files.com/6b16aaa9a407702dde39719f/6b17d965eded26b2a5698ecf_artiest-stralen.svg")';
  var collages = document.querySelectorAll('[data-h-collage]');
  if (collages.length) withGsap(function (gsap) {
    // Snijdt een veelhoek af op de kant van de lijn a-b waar punt c ligt (een stap Sutherland-Hodgman)
    function snij(poly, a, b, c) {
      function kant(p) { return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); }
      var z = kant(c) > 0 ? 1 : -1, uit = [];
      poly.forEach(function (p, i) {
        var q = poly[(i + 1) % poly.length], kp = kant(p) * z, kq = kant(q) * z;
        if (kp >= 0) uit.push(p);
        if (kp * kq < 0) { var t = kp / (kp - kq); uit.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
      });
      return uit;
    }
    // Zet de foto in een div die hem knipt op de randen van zijn vak, behalve de bovenranden
    function knip(foto, tile) {
      var C = foto.parentElement.getBoundingClientRect(), W = C.width, H = C.height, B = tile.getBoundingClientRect();
      var pts = (getComputedStyle(tile).clipPath.match(/-?[\d.]+%\s+-?[\d.]+%/g) || []).map(function (p) {
        var v = p.split(/\s+/).map(parseFloat);
        return [B.left - C.left + v[0] / 100 * B.width, B.top - C.top + v[1] / 100 * B.height];
      });
      if (!W || pts.length < 3) return;
      var mid = pts.reduce(function (m, p) { return [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length]; }, [0, 0]);
      var vorm = [[-W, -H], [2 * W, -H], [2 * W, 2 * H], [-W, 2 * H]];
      pts.forEach(function (a, i) {
        var b = pts[(i + 1) % pts.length], nx = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nx, ny) || 1;
        if (nx * (mid[0] - a[0]) + ny * (mid[1] - a[1]) > 0) { nx = -nx; ny = -ny; }
        if (ny / l > -0.7) vorm = snij(vorm, a, b, mid); // geen bovenrand: hier knippen
      });
      var hoes = document.createElement('div');
      hoes.style.cssText = 'position:absolute;inset:0;pointer-events:none;clip-path:polygon(' +
        vorm.map(function (p) { return (p[0] / W * 100).toFixed(3) + '% ' + (p[1] / H * 100).toFixed(3) + '%'; }).join(',') + ')';
      foto.parentElement.insertBefore(hoes, foto);
      hoes.appendChild(foto);
      foto.style.pointerEvents = 'auto';
    }
    [].forEach.call(collages, function (col) {
      var paren = {}, actief = null;
      [].forEach.call(col.querySelectorAll('[data-h-collage-tile]'), function (tile) {
        var naam = tile.getAttribute('data-h-collage-tile');
        var foto = col.querySelector('[data-h-collage-photo="' + naam + '"]');
        if (foto) knip(foto, tile);
        var laag = document.createElement('div');
        laag.setAttribute('aria-hidden', 'true');
        // Twee keer de SVG (wit op 5%) en een zachte gloed in het midden
        laag.style.cssText = 'position:absolute;pointer-events:none;opacity:0;background-image:radial-gradient(circle closest-side,rgb(255 255 255/.18),transparent 35%),' +
          STRALEN_SVG + ',' + STRALEN_SVG + ';background-size:100% 100%;background-repeat:no-repeat';
        tile.appendChild(laag);
        paren[naam] = { tile: tile, h: draaiHover(gsap, {
          stralen: function () {
            // Draaipunt: het zwaartepunt van de vorm van het vak (clip-path), dus het visuele midden
            var T = tile.getBoundingClientRect(), A = 0, px = 0, py = 0;
            var pts = (getComputedStyle(tile).clipPath.match(/-?[\d.]+%\s+-?[\d.]+%/g) || ['0% 0%', '100% 0%', '100% 100%', '0% 100%']).map(function (p) {
              var v = p.split(/\s+/).map(parseFloat);
              return [v[0] / 100 * T.width, v[1] / 100 * T.height];
            });
            pts.forEach(function (a, i) {
              var b = pts[(i + 1) % pts.length], k = a[0] * b[1] - b[0] * a[1];
              A += k; px += (a[0] + b[0]) * k; py += (a[1] + b[1]) * k;
            });
            px /= 3 * A; py /= 3 * A;
            var r = Math.max(Math.hypot(px, py), Math.hypot(T.width - px, py), Math.hypot(px, T.height - py), Math.hypot(T.width - px, T.height - py)) * 1.1;
            laag.style.left = (px - r) / T.width * 100 + '%'; laag.style.top = (py - r) / T.height * 100 + '%';
            laag.style.width = 2 * r / T.width * 100 + '%'; laag.style.height = 2 * r / T.height * 100 + '%';
            return laag;
          },
          licht: laag, aan: { opacity: 1 }, uit: { opacity: 0 }, straal: 0.012,
          lagen: foto ? [{ el: foto, f: 0.02, scale: 1.03 }] : []
        }) };
      });
      function kies(naam) {
        if (naam === actief) return;
        if (actief) paren[actief].h.stop();
        actief = naam;
        if (naam) paren[naam].h.start(true);
      }
      col.addEventListener('mousemove', function (e) {
        if (!hoverMuis.matches) return kies(null);
        var raak = document.elementsFromPoint(e.clientX, e.clientY).filter(function (el) { return col.contains(el) && el.matches('[data-h-collage-photo], [data-h-collage-tile], [data-h-collage-emblem]'); })[0];
        var naam = raak && (raak.getAttribute('data-h-collage-photo') || raak.getAttribute('data-h-collage-tile'));
        kies(paren[naam] ? naam : null);
        if (actief) paren[actief].h.move(e, paren[actief].tile.getBoundingClientRect());
      });
      col.addEventListener('mouseleave', function () { kies(null); });
    });
  });

  /* data-h-nieuws-hover (Item - Nieuws, op de link news-card_link), met -media op news-card_media en -foto op
     news-card_image. Bij hover zoomt de foto in (Kaart 1.06, Uitgelicht 1.04) en parallaxt mee met de muis, nooit verder
     dan de zoom van dat moment toelaat, dus zonder randen; de scheiding tussen foto en tekst kantelt verder (Uitgelicht van
     2.125rem naar 3.5rem schuin, ongeveer 4 naar 6,7 graden; Kaart van recht naar 1.25rem schuin). Geen optillen of
     schaduw. Toetsenbordfocus: zoom en kantelen zonder parallax. Alleen met muis vanaf 992px; reduced motion: niets.
     Uitgelicht herkent site.js aan de schuine clip-path op de media in de variant. */
  var nieuwsKaarten = document.querySelectorAll('[data-h-nieuws-hover]');
  if (nieuwsKaarten.length && !reduce.matches) withGsap(function (gsap) {
    [].forEach.call(nieuwsKaarten, function (kaart) {
      var media = kaart.querySelector('[data-h-nieuws-hover-media]'), foto = kaart.querySelector('[data-h-nieuws-hover-foto]');
      if (!media || !foto) return;
      var groot = getComputedStyle(media).clipPath !== 'none'; // Uitgelicht heeft een schuine kant
      var ZOOM = groot ? 1.04 : 1.06, PAR = groot ? 0.5 : 0.7, KANT = groot ? ['2.125rem', '3.5rem'] : ['0rem', '1.25rem'];
      var aan = false, muisAan = false, qs = null;
      function start(metMuis) {
        muisAan = metMuis;
        if (aan || reduce.matches) return;
        aan = true;
        if (!qs) {
          media.style.setProperty('--hvo-kant', KANT[0]);
          media.style.clipPath = groot ? 'polygon(0 0,100% 0,calc(100% - var(--hvo-kant)) 100%,0 100%)' : 'polygon(0 0,100% 0,100% calc(100% - var(--hvo-kant)),0 100%)';
          qs = [gsap.quickTo(foto, 'x', { duration: 0.7, ease: 'power3.out' }), gsap.quickTo(foto, 'y', { duration: 0.7, ease: 'power3.out' })];
        }
        foto.style.willChange = 'transform';
        gsap.to(foto, { scale: ZOOM, duration: 0.9, ease: 'power3.out', overwrite: 'auto' });
        gsap.to(media, { '--hvo-kant': KANT[1], duration: 0.6, ease: 'power3.out', overwrite: true });
      }
      function stop() {
        if (!aan) return;
        aan = false; muisAan = false;
        // De verschuiving gaat sneller terug dan de zoom, zodat er nooit een rand in beeld komt
        qs[0](0); qs[1](0);
        gsap.to(foto, { scale: 1, duration: 0.9, ease: 'power3.out', overwrite: 'auto', onComplete: function () { if (!aan) foto.style.willChange = ''; } });
        gsap.to(media, { '--hvo-kant': KANT[0], duration: 0.6, ease: 'power3.out', overwrite: true });
      }
      kaart.addEventListener('mouseenter', function () { if (hoverMuis.matches) start(true); });
      kaart.addEventListener('mousemove', function (e) {
        if (!muisAan || !qs) return;
        // Niet verder dan de zoom van nu toelaat
        var box = media.getBoundingClientRect(), s = gsap.getProperty(foto, 'scale') - 1;
        var nx = clamp((e.clientX - box.left) / box.width * 2 - 1, -1, 1), ny = clamp((e.clientY - box.top) / box.height * 2 - 1, -1, 1);
        qs[0](nx * s / 2 * box.width * PAR); qs[1](ny * s / 2 * box.height * PAR);
      });
      kaart.addEventListener('mouseleave', function () { if (!kaart.matches(':focus-visible')) stop(); });
      kaart.addEventListener('focus', function () { if (kaart.matches(':focus-visible')) start(false); });
      kaart.addEventListener('blur', function () { if (!kaart.matches(':hover')) stop(); });
    });
  });

  /* Gedeeld voor de canvas-animaties: alles loopt op de ticker van GSAP en alleen als het element in beeld is. */
  function onTicker(el, fn) {
    withGsap(function (gsap) {
      var visible = false;
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(el);
      gsap.ticker.add(function (time, deltaTime) {
        if (visible && !document.hidden) fn(Math.min(deltaTime / 1000, 1 / 30), gsap);
      });
    });
  }
  var TAU = Math.PI * 2;
  function rand(a, b) { return a + Math.random() * (b - a); }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function dprNow() { return Math.min(window.devicePixelRatio || 1, 2); }
  function canvasIn(el, css) {
    var cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;pointer-events:none;' + css;
    el.appendChild(cv);
    return cv;
  }

  /* Vormen van de confetti en de vlag, uit de Figma-SVG's (referentie docs/referenties/hero-animatie/js/hero-data.js) */
  var HVO = {"stops":[[0.0,"#FFC100"],[0.2,"#F79400"],[0.24,"#E98B00"],[0.31,"#D78000"],[0.39,"#CD7A00"],[0.47,"#CA7800"],[0.53,"#D27D00"],[0.61,"#EA8B00"],[0.65,"#F79400"],[0.67,"#F79C00"],[0.75,"#FAC700"],[0.82,"#FCE200"],[0.86,"#FDEC00"],[0.88,"#FCE600"],[0.91,"#FAD700"],[0.94,"#F6BF00"],[0.98,"#F19C00"],[1.0,"#EE8100"]],"pieces":[["M11.8 -1.6L20.5 -16.2C20.5 -16.2 9.3 2.6 -11.8 1.5L-20.5 16.1C0.7 17.2 11.8 -1.6 11.8 -1.6Z",0.962,14.8,-20.6,-16.6,19.2,392.4,36.7,40.9,32.4],["M-6.9 0.9C-4.2 1.7 -2.4 1.6 1.5 1.2C5.4 0.7 7.9 1.3 7.9 1.3L6.9 -1C6.9 -1 4.4 -1.6 0.5 -1.2C-3.4 -0.7 -5.2 -0.7 -7.9 -1.5L-6.9 0.9Z",0.961,-7.9,-0.1,7.9,0.2,774.3,13.4,15.7,2.9],["M-15.1 0.8C-6.7 4.9 -2.4 5.4 6.3 5.3C15 5.2 22.5 8.4 22.5 8.4L15.1 -0.8C15.1 -0.8 7.7 -4 -1 -3.9C-9.8 -3.8 -14.1 -4.3 -22.5 -8.4L-15.1 0.8Z",0.849,22.1,6.8,-14.8,17.6,1118.5,37.3,45.0,16.9],["M1.7 7.2L10.4 11.5C10.4 11.5 -0.8 5.9 -1.7 -7.2L-10.4 -11.5C-9.6 1.6 1.7 7.2 1.7 7.2Z",0.78,12.6,7.8,-13.2,-6.7,170.9,99.5,20.9,23.0],["M7.9 -12.4C3.1 -9.1 0.8 -6.1 -3.8 0.7C-8.4 7.5 -12.6 10.8 -12.6 10.8L-7.9 12.4C-7.9 12.4 -3.7 9.1 0.9 2.3C5.5 -4.6 7.8 -7.5 12.6 -10.8L7.9 -12.4Z",0.896,10.6,-12.7,-12.2,11.2,506.4,77.6,25.3,24.7],["M11.6 4.7C6.6 -1.3 3.5 -3.2 -3.1 -6.2C-9.6 -9.2 -14.2 -14.2 -14.2 -14.2L-11.6 -4.7C-11.6 -4.7 -7 0.3 -0.5 3.3C6.1 6.3 9.2 8.1 14.2 14.2L11.6 4.7Z",0.734,-14.4,-12.8,16.8,-9.3,887.1,86.5,28.4,28.3],["M0.4 -7.6L-6.8 -15.1C-6.8 -15.1 2.4 -5.5 -1.2 7.6L6 15.1C9.5 2 0.4 -7.6 0.4 -7.6Z",0.859,-10.1,-12.2,10.4,11.2,1258.0,79.2,13.6,30.2],["M-13.1 -3.2C-8.7 0.2 -5.4 1.3 1.9 3.3C9.2 5.3 13.3 8.1 13.3 8.1L13.1 3.2C13.1 3.2 8.9 0.4 1.6 -1.6C-5.7 -3.6 -9 -4.7 -13.3 -8.1L-13.1 -3.2Z",0.881,-14.3,-5.6,14.4,5.2,275.0,139.2,26.7,16.2],["M-4.1 19.9C3.5 10.4 5.6 4.9 8.4 -6.4C11.2 -17.7 17.5 -26.3 17.5 -26.3L4.1 -19.9C4.1 -19.9 -2.1 -11.3 -4.9 0C-7.8 11.4 -9.8 16.8 -17.5 26.3L-4.1 19.9Z",0.809,15.5,-26.4,17.3,25.0,629.1,152.2,35.0,52.6],["M0.4 5L5.7 9C5.7 9 -1.2 3.8 -0.3 -5L-5.6 -9C-6.6 -0.1 0.4 5 0.4 5Z",0.882,7.6,6.7,-8.1,-6.0,998.7,165.1,11.5,17.9],["M-16 -4.1C-10.7 0.1 -6.7 1.6 2.2 4.1C11.2 6.6 16.3 10.1 16.3 10.1L16 4.1C16 4.1 10.9 0.6 2 -1.9C-6.9 -4.4 -11 -5.9 -16.3 -10.1L-16 -4.1Z",0.976,-17.4,-7.0,17.6,6.6,52.7,209.3,32.5,20.2],["M8.9 -8.6C1.7 -6.6 -1.2 -4.6 -6.5 0.1C-11.8 4.8 -17.8 6.9 -17.8 6.9L-8.9 8.6C-8.9 8.6 -2.8 6.5 2.5 1.8C7.8 -2.9 10.7 -4.9 17.8 -6.9L8.9 -8.6Z",0.828,-16.8,7.6,0.9,-18.3,392.6,198.3,35.7,17.1],["M-10.5 7.3L-12.2 25.3C-12.2 25.3 -9.9 2.1 10.5 -7.3L12.2 -25.3C-8.3 -16 -10.5 7.3 -10.5 7.3Z",0.933,-4.9,26.7,5.7,-26.6,748.0,195.6,24.3,50.6],["M-8.3 -13.2C-7.2 -7 -5.4 -3.3 -0.9 4.2C3.6 11.7 4.9 17.4 4.9 17.4L8.3 13.2C8.3 13.2 7 7.6 2.5 0C-2 -7.5 -3.8 -11.2 -4.9 -17.4L-8.3 -13.2Z",0.847,-7.5,-16.1,8.1,15.9,1132.4,233.6,16.6,34.8],["M-16.2 -11.1C-10.5 -0.2 -6.4 3.7 2.7 10.5C11.8 17.3 17.2 26.5 17.2 26.5L16.2 11.1C16.2 11.1 10.8 2 1.7 -4.9C-7.4 -11.7 -11.5 -15.6 -17.2 -26.5L-16.2 -11.1Z",0.939,18.0,24.6,-28.8,9.2,150.9,267.5,34.4,53.0],["M-2.5 13.5L7 30.7C7 30.7 -5.1 8.5 7.6 -13.5L-1.8 -30.7C-14.5 -8.8 -2.5 13.5 -2.5 13.5Z",0.746,14.4,27.2,-11.1,-26.3,522.9,275.1,15.3,61.5],["M-11.6 1.6C-7 2.9 -4 2.7 2.5 1.8C9.1 0.9 13.4 1.8 13.4 1.8L11.6 -2.1C11.6 -2.1 7.4 -3 0.8 -2.1C-5.7 -1.2 -8.8 -1 -13.4 -2.3L-11.6 1.6Z",0.886,-13.3,0.1,13.4,-0.1,909.5,262.4,26.7,5.0],["M4.5 8.4C4.4 2.5 3.5 -0.1 1.1 -5.1C-1.3 -10 -1.6 -15.1 -1.6 -15.1L-4.5 -8.4C-4.5 -8.4 -4.1 -3.3 -1.8 1.6C0.6 6.6 1.5 9.2 1.6 15.1L4.5 8.4Z",0.971,-2.4,-14.5,14.4,2.5,1269.1,290.3,8.9,30.3],["M0.6 -11.3L-9.8 -22.5C-9.8 -22.5 3.6 -8 -2 11.3L8.4 22.5C14 3.2 0.6 -11.3 0.6 -11.3Z",0.729,-14.8,-18.3,15.0,16.9,261.0,330.1,19.5,45.0],["M13.4 15.7C10.8 7.7 7.7 3.3 0.4 -5.7C-6.9 -14.7 -9.7 -21.9 -9.7 -21.9L-13.4 -15.7C-13.4 -15.7 -10.6 -8.5 -3.3 0.5C4 9.5 7.1 13.9 9.7 21.9L13.4 15.7Z",0.898,12.9,19.7,-13.8,-19.1,656.9,319.9,26.8,43.8],["M9.6 -12.9C0.9 -8.8 -2.4 -5.6 -8.2 1.6C-14.1 8.7 -21.5 12.7 -21.5 12.7L-9.6 12.9C-9.6 12.9 -2.2 9 3.6 1.8C9.4 -5.4 12.7 -8.6 21.5 -12.7L9.6 -12.9Z",0.977,-20.1,13.5,-2.8,-23.8,1007.7,324.6,43.0,25.8],["M1.5 4.4L7.2 6.5C7.2 6.5 -0.2 3.7 -1.5 -4.4L-7.2 -6.5C-5.9 1.6 1.5 4.4 1.5 4.4Z",0.978,8.3,4.0,-8.5,-3.4,14.8,414.3,14.4,13.0],["M-9.6 8C-4.8 6.7 -2.2 4.8 3.3 0.5C8.8 -3.9 13.1 -5.5 13.1 -5.5L9.6 -8C9.6 -8 5.3 -6.5 -0.2 -2.1C-5.7 2.3 -8.3 4.1 -13.1 5.5L-9.6 8Z",0.987,-11.9,7.6,12.7,-6.2,380.8,396.7,26.1,16.1],["M3.3 0.1L6.6 -3.4C2.1 -3.4 -3.3 -0.1 -3.3 -0.1L-6.6 3.4C-6.6 3.4 -1.2 0.1 3.3 0.1Z",0.744,6.4,-3.8,-6.7,3.3,843.4,391.7,13.2,6.8],["M-2.6 2.2L-2.9 7C0.5 3.9 2.6 -2.2 2.6 -2.2L2.9 -7C2.9 -7 0.8 -0.9 -2.6 2.2Z",0.88,-2.5,7.2,2.9,-7.0,1186.7,407.9,5.8,14.1],["M12.6 -14.2L7.1 -16C7.1 -16 8.1 -6.8 -12.6 14.2L-7.1 16C13.6 -5 12.6 -14.2 12.6 -14.2Z",0.725,11.7,-14.9,-11.8,14.8,232.8,455.1,25.1,32.0],["M5.3 -1.3L9.2 -8.2C2 -6.2 -5.3 1.3 -5.3 1.3L-9.2 8.2C-9.2 8.2 -1.9 0.7 5.3 -1.3Z",0.822,8.7,-8.7,-9.5,7.9,561.8,455.6,18.4,16.4],["M3.6 0.5L7.4 -2.9C2.5 -3.4 -3.6 -0.4 -3.6 -0.4L-7.4 2.9C-7.4 2.9 -1.3 0 3.6 0.5Z",0.859,7.2,-3.3,-7.4,2.9,941.2,450.2,14.8,5.8],["M-26.5 -10L-25.8 -0.8C-25.8 -0.8 -13.8 -7.6 26.5 11.2L25.8 2C-14.5 -16.8 -26.5 -10 -26.5 -10Z",0.807,-26.9,-8.4,27.9,5.9,1303.1,471.6,53.0,22.5],["M6.1 0.3L12.1 -6.1C3.8 -6.1 -6.1 -0.3 -6.1 -0.3L-12.1 6.1C-12.1 6.1 -2.2 0.2 6.1 0.3Z",0.928,11.8,-6.8,-12.2,5.8,345.4,533.2,24.3,12.1],["M2.9 -3.4L2.3 -9.7C-1.5 -4.9 -2.9 3.4 -2.9 3.4L-2.3 9.7C-2.3 9.7 -0.9 1.4 2.9 -3.4Z",0.904,1.8,-9.8,-2.1,9.7,682.9,548.8,5.8,19.3],["M-12.4 -6L-12.4 -1.5C-12.4 -1.5 -6.4 -4.3 12.4 6.4L12.4 1.9C-6.3 -8.8 -12.4 -6 -12.4 -6Z",0.87,-12.6,-5.3,13.3,3.7,1052.6,533.1,24.7,12.7],["M-1 4.6L2.6 10C3.7 3.6 0.8 -4.6 0.8 -4.6L-2.8 -10C-2.8 -10 0 -1.7 -1 4.6Z",0.995,3.2,9.8,-3.9,-9.6,99.3,594.8,5.7,19.9],["M-2.7 -6.7L-11.9 -10.3C-7.9 -1.2 2.7 6.7 2.7 6.7L11.9 10.3C11.9 10.3 1.3 2.3 -2.7 -6.7Z",0.849,-12.4,-9.5,13.2,8.4,456.6,576.2,23.8,20.5],["M-10.2 -4.3L-10 -0.7C-10 -0.7 -5.3 -3.2 10.2 4.6L10 1C-5.5 -6.8 -10.2 -4.3 -10.2 -4.3Z",0.778,-10.4,-3.6,10.8,2.5,807.0,572.4,20.4,9.3],["M-3 2.5L-3.4 8.2C0.6 4.6 3 -2.5 3 -2.5L3.4 -8.2C3.4 -8.2 1 -1.1 -3 2.5Z",0.962,-2.9,8.4,3.4,-8.2,1175.4,591.2,6.8,16.4],["M0.8 -5.3L-3.7 -11C-4.5 -3.8 -0.7 5.3 -0.7 5.3L3.8 11C3.8 11 0 1.9 0.8 -5.3Z",0.853,-4.3,-10.8,5.1,10.5,205.7,670.1,7.7,22.1],["M-4.6 -26.3L-11 -21.4C-11 -21.4 -0.5 -14.9 4.6 26.3L11 21.4C6 -19.8 -4.6 -26.3 -4.6 -26.3Z",0.879,-6.0,-25.8,9.3,24.8,583.2,649.9,22.0,52.5],["M-0.5 3.1L2.2 6.5C2.6 2.3 0.4 -3.1 0.4 -3.1L-2.2 -6.5C-2.2 -6.5 0 -1.1 -0.5 3.1Z",0.718,2.5,6.3,-3.0,-6.2,969.6,667.0,4.5,13.0],["M3.9 -0.7L7 -5.7C1.6 -4.5 -3.9 0.7 -3.9 0.7L-7 5.7C-7 5.7 -1.4 0.4 3.9 -0.7Z",0.957,6.6,-6.1,-7.2,5.4,1331.4,644.3,13.9,11.3]],"loose":[["M-16.3 10.3C-3.9 9.8 1.3 7.6 11 2.2C20.7 -3.3 31.4 -4.3 31.4 -4.3L16.3 -10.3C16.3 -10.3 5.7 -9.3 -4 -3.8C-13.7 1.7 -18.9 3.8 -31.4 4.3L-16.3 10.3Z",0.823,-31.4,0.0,31.4,0.0,725.5,439.0,62.7,20.5,-71.8],["M-16.3 10.3C-3.9 9.8 1.3 7.6 11 2.2C20.7 -3.3 31.4 -4.3 31.4 -4.3L16.3 -10.3C16.3 -10.3 5.7 -9.3 -4 -3.8C-13.7 1.7 -18.9 3.8 -31.4 4.3L-16.3 10.3Z",0.823,-31.4,0.0,31.4,0.0,765.6,349.0,62.7,20.5,-124.49],["M30.2 0.7C22.3 -3.9 15.1 -4.7 -1.6 -5.5C-18.3 -6.3 -26.2 -9.9 -26.2 -9.9L-30.2 -0.7C-30.2 -0.7 -22.3 2.9 -5.6 3.7C11.1 4.5 18.3 5.3 26.2 9.9L30.2 0.7Z",0.961,-29.6,-2.7,20.9,21.3,552.0,281.1,60.4,19.9,-53.33]],"ribbon":{"w":2008.04,"h":646.208,"stripes":[{"d":"M1946.1 123.1C1768.4 108.3 1590.8 145.8 1456.9 222.1C1448.7 227 1440.1 231.6 1432.4 236.9L1420.5 244.6L1414.6 248.4C1412.6 249.7 1410.8 251.1 1408.9 252.4C1393.9 263 1379.7 273.8 1365.8 284.4C1338.1 305.5 1311.2 326.1 1280.4 342.1C1265 350.1 1248.8 356.9 1231.3 362.1C1213.9 367.3 1195.3 371.1 1176.3 373.6C1138.2 378.6 1098.3 378.4 1058.7 375.8C1019 373 979.3 367.7 939.8 361.8C900.3 355.9 861 348.9 820.6 344C780.6 339.4 740.9 334.5 700.4 330.4C690.3 329.5 680.2 328.4 670 327.7L654.7 326.5L639.2 325.5L631.5 325L623.8 324.7L608.2 324L592.6 323.7L584.7 323.6C582.1 323.6 579.5 323.6 576.8 323.6L561.1 323.8C555.8 324 550.5 324.2 545.2 324.4L537.2 324.7C534.5 324.9 531.9 325.1 529.2 325.3L513.2 326.6L497.2 328.4L489.1 329.4L481.1 330.6C475.8 331.5 470.4 332.3 465.1 333.3L449.2 336.6C446.5 337.2 443.8 337.8 441.2 338.4L433.8 340.2L419 343.8C409.3 346.4 399.4 348.8 389.7 351.6C370.3 356.9 351 362.5 331.8 368.2C312.7 374.1 293.7 380.1 274.9 386.3C256.1 392.5 237.3 398.8 218.8 405.2C181.6 418 144.9 431.1 108.3 443.8L40 364C50.4 362.2 60.6 360.3 71.1 358.4L86.6 355.5L102.2 352.4L133.5 346.1C138.8 345.1 144.1 344.1 149.3 343L165 339.7C186 335.4 207.3 331.1 228.8 327C250.1 322.7 271.5 318.5 293.2 314.5C314.8 310.6 336.7 307 358.5 303.4C369.4 301.5 380.5 299.9 391.4 298.2L408 295.9L425.9 293.5L445.4 291C451.8 290.4 458.3 290 464.7 289.5L474.2 288.8L483.6 288.5C489.9 288.2 496.1 288 502.3 287.8L520.6 287.9C523.6 287.9 526.6 287.9 529.6 288L538.5 288.4C544.4 288.7 550.3 288.9 556.2 289.3L573.5 290.6C576.3 290.8 579.2 291 582 291.3L590.4 292.2L607.2 294L623.6 296.1L631.8 297.2L639.8 298.5C645.2 299.4 650.5 300.2 655.8 301L671.5 303.6C682 305.4 692.2 307.4 702.5 309.3L732.9 315.4C742.9 317.5 752.9 319.5 762.8 321.6L792.4 327.9L807.1 331C812 332.1 816.9 332.9 822.1 334C832.3 335.9 842.4 338.3 852.3 340.3C862.3 342.4 872.2 344.4 882.1 346.3C901.9 350.2 921.6 353.5 941.6 356L949 356.9L956.5 357.7L971.5 359.2C981.5 360.1 991.6 360.8 1001.6 361.5C1011.6 362.1 1021.6 362.6 1031.5 363C1036.5 363.2 1041.4 363.3 1046.3 363.3C1051.2 363.5 1056.2 363.5 1061 363.5C1100.1 363.4 1138.5 360.7 1172.6 353.3C1189.6 349.7 1205.6 344.9 1219.9 339.1C1234.2 333.4 1246.7 326.3 1258.9 318.1C1283.2 301.7 1305.2 280.7 1330.1 257.4C1342.5 245.8 1355.8 233.6 1370.7 221C1372.6 219.4 1374.4 217.8 1376.4 216.3L1382.4 211.6L1394.4 202.3C1402.3 195.9 1411.1 190.2 1419.6 184.3C1424 181.4 1428.2 178.3 1432.7 175.5L1446.2 167.2L1459.9 158.8C1464.6 156.1 1469.4 153.6 1474.2 151C1483.7 145.8 1493.2 140.4 1503.3 135.7L1518.2 128.3L1525.8 124.7C1528.3 123.5 1530.9 122.4 1533.5 121.3L1549 114.4L1556.8 111L1560.8 109.4L1564.8 107.8C1575.5 103.6 1586.2 99.5 1597.1 95.4C1608.2 91.7 1619.3 87.9 1630.6 84.2C1633.4 83.2 1636.2 82.4 1639.1 81.6L1647.7 79.1L1664.9 74.1C1757.7 48.2 1860.2 34.6 1968 36.1L1946.1 123.1Z","c":"#FF0002","line":[[43.0,365.8],[55.0,371.2],[67.0,377.2],[79.0,383.1],[91.0,388.9],[103.0,394.8],[115.0,395.2],[127.0,391.9],[139.0,388.6],[151.0,385.5],[163.0,382.1],[175.0,378.8],[187.0,375.4],[199.0,372.1],[211.0,368.9],[223.0,365.6],[235.0,362.3],[247.0,359.1],[259.0,356.0],[271.0,352.8],[283.0,349.7],[295.0,346.7],[307.0,343.7],[319.0,340.7],[331.0,337.9],[343.0,335.1],[355.0,332.3],[367.0,329.5],[379.0,326.9],[391.0,324.4],[403.0,322.0],[415.0,319.6],[427.0,317.3],[439.0,315.1],[451.0,313.1],[463.0,311.3],[475.0,309.9],[487.0,308.7],[499.0,307.8],[511.0,307.0],[523.0,306.5],[535.0,306.3],[547.0,306.2],[559.0,306.4],[571.0,306.8],[583.0,307.4],[595.0,307.9],[607.0,308.7],[619.0,309.8],[631.0,310.8],[643.0,312.1],[655.0,313.5],[667.0,314.9],[679.0,316.5],[691.0,318.1],[703.0,319.7],[715.0,321.6],[727.0,323.5],[739.0,325.3],[751.0,327.2],[763.0,329.2],[775.0,331.1],[787.0,333.1],[799.0,335.1],[811.0,337.1],[823.0,338.9],[835.0,341.1],[847.0,343.1],[859.0,345.1],[871.0,347.2],[883.0,349.4],[895.0,351.6],[907.0,353.7],[919.0,355.5],[931.0,357.1],[943.0,358.9],[955.0,360.5],[967.0,361.9],[979.0,363.4],[991.0,364.6],[1003.0,365.8],[1015.0,366.7],[1027.0,367.6],[1039.0,368.5],[1051.0,368.9],[1063.0,369.3],[1075.0,369.7],[1087.0,369.9],[1099.0,369.7],[1111.0,369.5],[1123.0,368.8],[1135.0,368.1],[1147.0,366.9],[1159.0,365.4],[1171.0,363.6],[1183.0,361.5],[1195.0,358.9],[1207.0,355.8],[1219.0,352.1],[1231.0,347.8],[1243.0,342.8],[1255.0,336.7],[1267.0,330.0],[1279.0,322.6],[1291.0,314.3],[1303.0,305.3],[1315.0,295.9],[1327.0,286.2],[1339.0,276.4],[1351.0,266.5],[1363.0,256.7],[1375.0,246.9],[1387.0,237.7],[1399.0,228.7],[1411.0,220.2],[1423.0,212.1],[1435.0,204.2],[1447.0,196.8],[1459.0,189.7],[1471.0,183.1],[1483.0,176.7],[1495.0,170.5],[1507.0,164.6],[1519.0,158.9],[1531.0,153.5],[1543.0,148.5],[1555.0,143.5],[1567.0,138.8],[1579.0,134.5],[1591.0,130.2],[1603.0,126.1],[1615.0,122.3],[1627.0,118.6],[1639.0,115.0],[1651.0,111.8],[1663.0,108.7],[1675.0,105.7],[1687.0,102.9],[1699.0,100.3],[1711.0,97.7],[1723.0,95.3],[1735.0,93.1],[1747.0,91.1],[1759.0,89.3],[1771.0,87.7],[1783.0,86.0],[1795.0,84.5],[1807.0,83.3],[1819.0,82.3],[1831.0,81.4],[1843.0,80.5],[1855.0,79.8],[1867.0,79.3],[1879.0,78.8],[1891.0,78.6],[1903.0,78.6],[1915.0,78.5],[1927.0,78.7],[1939.0,79.1],[1951.0,69.6],[1963.0,46.4],[1965.0,43.9]]},{"d":"M1924.3 209.9C1854.4 196.6 1779.1 194.4 1705.2 202.8L1691.3 204.5L1684.4 205.4C1682.1 205.7 1679.8 206 1677.5 206.4L1650 211.1L1622.9 216.8L1619.5 217.5L1616.2 218.4L1609.5 220.1L1596.1 223.5C1560.6 233.1 1526.4 245.4 1494.1 260C1486.1 263.8 1477.8 267.3 1470.2 271.5L1458.5 277.5L1452.7 280.6C1450.8 281.6 1448.9 282.7 1447 283.8C1431.7 292.4 1416.7 301.8 1401.5 311.4C1386.2 321 1370.6 330.7 1354.2 340.1C1337.8 349.5 1320.4 358.5 1301.8 366.2C1283.2 374 1263.2 380.6 1242.6 385.2C1222 389.8 1201 392.5 1180 393.9C1159 395.2 1138.1 395.1 1117.4 394C1096.8 392.9 1076.4 390.8 1056.3 388.1C1016 382.7 977.1 374.6 937.9 367.7C898.8 360.7 859 355.5 819.1 354.2C809.1 353.8 798.9 353.6 788.8 353.3L758.5 352.5C738.4 351.9 718.3 351.6 698.3 351.5C688.3 351.6 678.3 351.5 668.3 351.7L653.4 352L638.6 352.5L631.2 352.8L623.8 353.2L609.1 354.1L594.5 355.3L587.3 355.9C584.9 356.2 582.5 356.4 580.1 356.7L565.8 358.3L551.6 360.4L544.6 361.5C542.3 361.8 540 362.3 537.7 362.7L524 365.3L510.5 368.4L503.9 370L497.4 371.8L484.6 375.5L472.2 379.8C470.1 380.5 468.2 381.2 466 382L459.5 384.5L446.5 389.4C437.9 392.9 429.2 396.2 420.7 399.8C403.6 406.7 386.9 414.4 370.2 421.9C353.6 429.6 337.1 437.5 320.8 445.6C304.5 453.8 288.4 462.2 272.3 470.7C240.1 487.7 208.2 505.4 176.3 523.5L108.1 443.7C144.7 431 181.4 417.9 218.6 405.2C237.1 398.7 255.9 392.4 274.7 386.3C293.5 380.1 312.5 374 331.6 368.2C350.8 362.4 370.1 356.8 389.6 351.5C399.2 348.8 409.1 346.3 418.9 343.8L433.7 340.1L441.1 338.3C443.6 337.7 446.4 337.2 449 336.6L465 333.2C470.3 332.3 475.7 331.5 481 330.6L489 329.3L497.1 328.4L513.1 326.5L529.1 325.3C531.8 325.1 534.5 324.8 537.1 324.7L545.1 324.4C550.4 324.1 555.7 323.9 561 323.7L576.8 323.6C579.4 323.6 582 323.5 584.7 323.5L592.5 323.7L608.2 324L623.7 324.6L631.5 325L639.2 325.5L654.6 326.4L669.9 327.6C680.1 328.4 690.2 329.5 700.4 330.4C740.8 334.5 780.6 339.4 820.6 344C860.9 348.9 900.2 355.9 939.7 361.8C979.2 367.7 1019 373 1058.7 375.8C1098.3 378.4 1138.2 378.6 1176.3 373.6C1195.3 371.1 1213.8 367.3 1231.2 362.1C1248.7 356.9 1264.9 350.1 1280.3 342.1C1311.1 326.1 1338 305.5 1365.7 284.4C1379.6 273.8 1393.8 263 1408.8 252.4C1410.7 251 1412.5 249.7 1414.5 248.4L1420.4 244.5L1432.3 236.8C1440 231.5 1448.6 226.9 1456.8 222.1C1590.7 145.8 1768.3 108.2 1946.1 123L1924.2 209.9L1924.3 209.9Z","c":"white","line":[[111.0,445.2],[123.0,449.8],[135.0,454.5],[147.0,459.5],[159.0,464.5],[171.0,469.4],[183.0,468.4],[195.0,462.9],[207.0,457.4],[219.0,452.0],[231.0,446.5],[243.0,441.2],[255.0,436.0],[267.0,430.8],[279.0,425.6],[291.0,420.6],[303.0,415.5],[315.0,410.7],[327.0,405.8],[339.0,401.0],[351.0,396.4],[363.0,391.8],[375.0,387.3],[387.0,382.9],[399.0,378.6],[411.0,374.4],[423.0,370.4],[435.0,366.5],[447.0,362.8],[459.0,359.2],[471.0,355.9],[483.0,352.9],[495.0,350.3],[507.0,347.9],[519.0,345.9],[531.0,344.3],[543.0,342.8],[555.0,341.6],[567.0,340.7],[579.0,340.0],[591.0,339.4],[603.0,338.9],[615.0,338.7],[627.0,338.6],[639.0,338.7],[651.0,338.9],[663.0,339.2],[675.0,339.6],[687.0,340.2],[699.0,340.8],[711.0,341.4],[723.0,342.0],[735.0,342.8],[747.0,343.7],[759.0,344.5],[771.0,345.3],[783.0,346.3],[795.0,347.1],[807.0,347.9],[819.0,348.9],[831.0,349.9],[843.0,350.9],[855.0,352.3],[867.0,353.8],[879.0,355.4],[891.0,357.1],[903.0,358.8],[915.0,360.8],[927.0,362.6],[939.0,364.6],[951.0,366.6],[963.0,368.5],[975.0,370.4],[987.0,372.4],[999.0,374.2],[1011.0,375.9],[1023.0,377.5],[1035.0,379.0],[1047.0,380.6],[1059.0,381.9],[1071.0,383.0],[1083.0,383.9],[1095.0,384.6],[1107.0,385.3],[1119.0,385.7],[1131.0,385.7],[1143.0,385.5],[1155.0,385.1],[1167.0,384.4],[1179.0,383.3],[1191.0,382.0],[1203.0,380.1],[1215.0,378.0],[1227.0,375.5],[1239.0,372.6],[1251.0,368.9],[1263.0,364.8],[1275.0,360.2],[1287.0,354.9],[1299.0,349.1],[1311.0,342.7],[1323.0,335.8],[1335.0,328.6],[1347.0,320.8],[1359.0,312.9],[1371.0,304.8],[1383.0,296.6],[1395.0,288.5],[1407.0,280.3],[1419.0,272.4],[1431.0,264.9],[1443.0,257.7],[1455.0,250.9],[1467.0,244.5],[1479.0,238.2],[1491.0,232.2],[1503.0,226.7],[1515.0,221.4],[1527.0,216.4],[1539.0,211.6],[1551.0,207.1],[1563.0,202.8],[1575.0,198.9],[1587.0,195.1],[1599.0,191.6],[1611.0,188.2],[1623.0,184.9],[1635.0,182.0],[1647.0,179.1],[1659.0,176.7],[1671.0,174.3],[1683.0,172.1],[1695.0,170.1],[1707.0,168.1],[1719.0,166.5],[1731.0,165.0],[1743.0,163.6],[1755.0,162.6],[1767.0,161.8],[1779.0,160.8],[1791.0,160.3],[1803.0,159.9],[1815.0,159.7],[1827.0,159.5],[1839.0,159.5],[1851.0,159.7],[1863.0,160.1],[1875.0,160.8],[1887.0,161.8],[1899.0,162.6],[1911.0,163.9],[1923.0,164.0],[1935.0,144.2],[1943.0,130.7]]},{"d":"M1902.7 295.6C1851.6 276.5 1789.7 266.6 1725 266.3C1717 266.4 1708.8 266.4 1700.6 266.8L1676.1 268.2L1651.6 270.7L1648.5 271L1645.4 271.4L1639.3 272.3L1627 274C1625 274.3 1622.9 274.6 1620.8 274.9L1614.8 276.1L1602.5 278.3C1594.2 279.7 1586.4 281.8 1578.3 283.7C1574.3 284.7 1570.2 285.6 1566.2 286.7L1554.4 290.1L1542.4 293.5C1538.4 294.7 1534.7 296.1 1530.8 297.4C1523.1 300.1 1515 302.5 1507.6 305.6L1496.1 310.1L1490.4 312.3C1488.4 313.1 1486.5 314 1484.6 314.8C1469.2 321.4 1453.4 329.4 1436.7 338C1420 346.6 1402.5 355.7 1383.7 364.6C1365 373.6 1344.8 382.4 1323 390C1301.3 397.6 1277.6 403.8 1253.9 407.9C1230.2 411.9 1206.6 413.7 1183.7 413.9C1160.7 414.1 1138.4 412.7 1116.8 410.2C1095.2 407.8 1074.3 404.3 1054 400.3C1013.1 392.1 975 381.4 936.1 373.4C916.7 369.5 897.1 366.5 877.2 365C872.2 364.6 867.3 364.1 862.3 364L854.9 363.7C852.4 363.6 849.9 363.6 847.4 363.5L839.9 363.4C837.5 363.4 835 363.6 832.5 363.6C827.5 363.7 822.5 363.9 817.6 364.1C812.8 364.3 807.6 364.5 802.5 364.9L787.1 365.8L756.5 367.7C746.3 368.4 736.2 369.1 726.2 369.8C721.2 370.1 716.1 370.6 711.2 371L696.3 372.3C686.4 373.4 676.5 374.2 666.8 375.4L652.3 377.1C647.6 377.8 642.8 378.4 638.1 379.2L631 380.2L624 381.4L610.2 383.8L596.7 386.4L590 387.8C587.8 388.3 585.7 388.8 583.5 389.3C579.2 390.3 574.9 391.3 570.6 392.4C566.4 393.5 562.3 394.8 558.2 395.9L552.1 397.7C550.2 398.3 548.2 399 546.3 399.6L534.8 403.5L523.9 407.8L518.6 410L513.7 412.4L504 417.2L495.2 422.4L490.7 425L485 428.1L473.7 434.4C466.2 438.7 458.8 442.9 451.4 447.3L440.4 453.9C436.8 456.2 433.2 458.5 429.6 460.8C422.5 465.5 415.4 470.2 408.3 474.9C394.2 484.5 380.2 494.2 366.3 504.1C352.6 514.4 338.9 524.7 325.2 535.3L315 543.2C311.5 545.9 308.2 548.6 304.8 551.3L284.5 567.9L274.2 576.2L264.1 584.8C257.3 590.5 250.4 596.3 243.7 602.2L175.4 522.4C207.4 504.4 239.3 486.7 271.6 469.8C287.7 461.3 303.9 453 320.2 444.8C336.6 436.7 353.1 428.9 369.7 421.2C386.4 413.6 403.2 406 420.3 399.1C428.8 395.5 437.5 392.2 446.1 388.8L459.2 383.8L465.7 381.4C467.8 380.6 469.8 379.9 471.9 379.2L484.3 374.9L497.2 371.3L503.7 369.4L510.4 367.9L523.8 364.8L537.6 362.2C540 361.8 542.2 361.3 544.6 360.9L551.6 359.9L565.8 357.8L580.1 356.2C582.5 356 584.9 355.7 587.3 355.4L594.6 354.8L609.1 353.7L623.8 352.8L631.2 352.4L638.6 352.1L653.4 351.6L668.3 351.4C678.3 351.1 688.3 351.2 698.3 351.2C718.3 351.3 738.4 351.7 758.6 352.2L788.8 353.1C798.9 353.4 809.1 353.6 819.1 354C859 355.4 898.8 360.7 937.9 367.6C977.1 374.5 1016 382.5 1056.3 387.9C1076.4 390.6 1096.8 392.7 1117.4 393.8C1138 394.9 1158.9 394.9 1179.9 393.6C1200.9 392.2 1221.9 389.4 1242.5 384.8C1263 380.2 1283 373.7 1301.5 365.9C1320 358.1 1337.3 349.1 1353.7 339.7C1370.1 330.3 1385.6 320.6 1400.9 311C1416.2 301.4 1431.2 292 1446.4 283.3C1448.3 282.3 1450.2 281.1 1452.1 280.1L1458 277.1L1469.6 271C1477.2 266.8 1485.5 263.2 1493.5 259.5C1525.8 244.8 1560 232.4 1595.6 222.8L1609 219.4L1615.7 217.7L1619 216.8L1622.4 216.1L1649.6 210.3L1677.1 205.6C1679.3 205.2 1681.7 204.9 1684 204.6L1690.9 203.7L1704.8 201.9C1778.9 193.4 1854.4 195.5 1924.5 208.7L1902.6 295.6L1902.7 295.6Z","c":"#2A427F","line":[[178.0,523.5],[190.0,526.7],[202.0,530.5],[214.0,534.1],[226.0,537.9],[238.0,541.6],[250.0,538.6],[262.0,530.4],[274.0,522.2],[286.0,514.1],[298.0,506.1],[310.0,498.2],[322.0,490.5],[334.0,482.9],[346.0,475.5],[358.0,468.1],[370.0,460.9],[382.0,454.0],[394.0,447.2],[406.0,440.4],[418.0,433.9],[430.0,427.5],[442.0,421.4],[454.0,415.4],[466.0,409.6],[478.0,404.2],[490.0,399.0],[502.0,393.8],[514.0,389.4],[526.0,385.4],[538.0,382.0],[550.0,379.0],[562.0,376.3],[574.0,373.9],[586.0,371.9],[598.0,370.1],[610.0,368.4],[622.0,367.1],[634.0,365.7],[646.0,364.6],[658.0,363.8],[670.0,362.9],[682.0,362.2],[694.0,361.6],[706.0,361.1],[718.0,360.6],[730.0,360.4],[742.0,359.9],[754.0,359.8],[766.0,359.5],[778.0,359.3],[790.0,359.2],[802.0,358.9],[814.0,358.7],[826.0,358.8],[838.0,359.0],[850.0,359.6],[862.0,360.3],[874.0,361.3],[886.0,362.5],[898.0,364.0],[910.0,365.8],[922.0,367.8],[934.0,369.9],[946.0,372.1],[958.0,374.4],[970.0,377.0],[982.0,379.5],[994.0,382.0],[1006.0,384.6],[1018.0,387.0],[1030.0,389.4],[1042.0,391.7],[1054.0,393.7],[1066.0,395.6],[1078.0,397.4],[1090.0,398.9],[1102.0,400.3],[1114.0,401.5],[1126.0,402.4],[1138.0,403.2],[1150.0,403.6],[1162.0,403.7],[1174.0,403.6],[1186.0,403.2],[1198.0,402.5],[1210.0,401.5],[1222.0,400.2],[1234.0,398.4],[1246.0,396.2],[1258.0,393.8],[1270.0,390.7],[1282.0,387.4],[1294.0,383.7],[1306.0,379.4],[1318.0,374.8],[1330.0,369.7],[1342.0,364.2],[1354.0,358.4],[1366.0,352.3],[1378.0,345.9],[1390.0,339.3],[1402.0,332.6],[1414.0,325.8],[1426.0,319.0],[1438.0,312.4],[1450.0,305.7],[1462.0,299.6],[1474.0,293.7],[1486.0,288.2],[1498.0,283.1],[1510.0,278.2],[1522.0,273.6],[1534.0,269.4],[1546.0,265.1],[1558.0,261.4],[1570.0,257.8],[1582.0,254.5],[1594.0,251.4],[1606.0,248.6],[1618.0,245.9],[1630.0,243.8],[1642.0,241.6],[1654.0,239.7],[1666.0,238.1],[1678.0,236.5],[1690.0,235.3],[1702.0,234.2],[1714.0,233.4],[1726.0,232.9],[1738.0,232.5],[1750.0,232.2],[1762.0,232.2],[1774.0,232.5],[1786.0,232.8],[1798.0,233.4],[1810.0,234.5],[1822.0,235.6],[1834.0,237.1],[1846.0,238.8],[1858.0,240.7],[1870.0,242.8],[1882.0,245.1],[1894.0,247.9],[1906.0,243.3],[1918.0,220.8],[1921.0,217.2]]}]}};

  // Eén snipper (pad uit HVO) met het gouden verloop op schaal s, als los canvas (confetti en de plof van de loader)
  function bake(p, s) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(2, Math.ceil(p[8] * s) + 4); cv.height = Math.max(2, Math.ceil(p[9] * s) + 4);
    var c = cv.getContext('2d');
    c.translate(cv.width / 2, cv.height / 2); c.scale(s, s);
    var g = c.createLinearGradient(p[2], p[3], p[4], p[5]);
    HVO.stops.forEach(function (st) { g.addColorStop(st[0], st[1]); });
    c.fillStyle = g; c.globalAlpha = p[1]; c.fill(new Path2D(p[0]));
    return cv;
  }

  /* Het oranje doek: loader en paginaovergang (Figma, pagina Loader en overgangen). Staat aan als het inline script in de
     site-head html.hvo-overgang zet (niet bij reduced motion); daar staat ook de kritieke CSS (bron: head.html). Dat script
     dekt de pagina vóór de eerste paint af (html.hvo-cover) bij het eerste bezoek per sessie (loader, hvo-cover-l) of als
     de vorige pagina een overgang speelde (hvo-cover-t), met een vangnet van 2,5 s. Hier komt één element .hvo-doek in de
     plaats van die afdekking: schuin vlak (4 graden) met patroon en embleem, aria-hidden. Alles beweegt met GSAP.
     Loader: embleem-pop (80 ms, 450 ms, back.out(1.7)) met confetti-plof (150 ms, 600 ms); vanaf 600 ms, na window load en
     uiterlijk 2,5 s na het begin van de paginalading trekt het doek schuin omhoog weg (550 ms, power3.inOut, embleem met
     parallax 0,8 en fade). Overgang: klik op een interne link, het doek schuift van onder over de pagina (600 ms), het
     embleem komt op (200 ms), dan navigeren (een link in het open mobiele menu: het doek fadet in 300 ms over het menudoek
     in plaats van te schuiven); de nieuwe pagina start afgedekt en het doek trekt weg (embleem 150 ms uit,
     dan 600 ms). 0,15 s voor het eind start de intro (vlag, confetti; event hvo:loader-done). Geen overgang bij ankers op
     dezelfde pagina, een ander tabblad, downloads, mailto, tel, andere domeinen en ctrl, cmd, shift, alt of middelklik.
     Terug via de bfcache: doek meteen weg. Bij hover of touchstart op een interne link: eenmalig link rel=prefetch.
     iOS 26 (WebKit-bug 297779): een fixed laag eindigt boven de zwevende zoekbalk en de strook erachter toont het document.
     Daarom staat html.hvo-dicht (CSS in head.html: html en body in de doekkleur, alles in body behalve .hvo-doek
     visibility hidden) zolang het doek alles afdekt: aan bij het afgedekt starten (head) en aan het eind van het inschuiven,
     uit zodra weg() begint en in hide() (vangnet, bfcache). Het vangnet in de head haalt hem weg als site.js niet draait.
     Tijdens wegtrekken en inschuiven dekt de voet de strook, gelijk met de schuine rand (zie iOS 26, de voet). */
  if (root.classList.contains('hvo-overgang') && !reduce.matches) (function () {
    var doek = document.createElement('div');
    doek.className = 'hvo-doek';
    doek.setAttribute('aria-hidden', 'true');
    doek.innerHTML = '<div class="hvo-doek_schaduw"><div class="hvo-doek_vlak"></div></div><div class="hvo-doek_midden"><div class="hvo-doek_logo"></div></div>';
    var midden = doek.lastChild, logo = midden.firstChild;
    var loader = covered && root.classList.contains('hvo-cover-l');
    // started: de animatie loopt echt (pas na twee frames); tot dan kan het vangnet het doek nog weghalen
    var started = !covered, leaving = false;
    if (covered) { if (loader) { doek.classList.add('is-loader'); logo.style.opacity = '0'; } }
    else doek.style.display = 'none';
    // In hetzelfde frame het element erin en de afdekking uit de head eruit: er is geen moment zonder doek
    document.body.appendChild(doek);
    root.classList.remove('hvo-cover');
    var vlak = doek.firstChild.firstChild;
    function hide() {
      root.classList.remove('hvo-dicht');
      voetUit();
      if (window.gsap) window.gsap.set([doek, midden, logo], { clearProps: 'all' });
      doek.style.display = 'none';
      [].forEach.call(midden.querySelectorAll('canvas'), function (c) { c.remove(); });
    }
    // Uiterlijk 2,5 s na het begin van de paginalading (fn draait één keer)
    function capped(fn) {
      var done = false;
      function go() { if (!done) { done = true; fn(); } }
      setTimeout(go, Math.max(0, 2500 - performance.now()));
      return go;
    }
    // Vangnet: laadt GSAP niet op tijd, dan gaat het doek zonder animatie weg
    if (covered) capped(function () { if (!started) { started = true; hide(); intro(); } });

    withGsap(function (gsap) {
      function weg(d) {
        var s = voet(doek, vlak);
        return gsap.timeline({ onComplete: hide })
          // Het doek gaat open: de pagina eronder mag weer zichtbaar zijn
          .call(function () { root.classList.remove('hvo-dicht'); }, null, 0)
          .to(doek, { yPercent: -100, y: -s, duration: d, ease: 'power3.inOut' }, 0)
          // Het embleem beweegt 0,8 mee (parallax) en fadet de laatste 0,2 s uit
          .to(midden, { y: doek.offsetHeight * 0.2, duration: d, ease: 'power3.inOut' }, 0)
          .to(logo, { opacity: 0, duration: 0.2, ease: 'power1.out' }, d - 0.2)
          .call(intro, null, d - 0.15);
      }
      // Confetti-plof: 14 gouden snippers vanuit het midden naar buiten, de laatste 0,25 s vallen ze 30 px en faden uit
      function plof(tl, at) {
        var pool = HVO.pieces.filter(function (p) { return p[8] > 15; });
        var k = clamp(innerWidth / 1440, 0.6, 1), dpr = dprNow(), n = 14;
        for (var i = 0; i < n; i++) {
          var cv = bake(pool[Math.floor(Math.random() * pool.length)], 1.5 * k * dpr), w = cv.width / dpr, h = cv.height / dpr;
          cv.style.cssText = 'position:absolute;left:50%;top:50%;width:' + w + 'px;height:' + h + 'px;margin:' + (-h / 2) + 'px 0 0 ' + (-w / 2) + 'px';
          midden.insertBefore(cv, logo);
          var a = TAU * (i + rand(0, 0.7)) / n, r = rand(120, 260) * k;
          tl.fromTo(cv, { x: 0, y: 0, rotation: 0 }, { x: Math.cos(a) * r, y: Math.sin(a) * r, rotation: rand(-180, 180), duration: 0.6, ease: 'power2.out' }, at)
            .to(cv, { opacity: 0, yPercent: 30 / h * 100, duration: 0.25, ease: 'power1.in' }, at + 0.35);
        }
      }
      if (!started) {
        // De tijden lopen vanaf het eerste getoonde frame (Figma): start na twee frames, anders is de pop al voorbij
        if (loader) requestAnimationFrame(function () { requestAnimationFrame(function () {
          if (started) return;
          started = true;
          var tl = gsap.timeline();
          tl.fromTo(logo, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(1.7)' }, 0.08);
          plof(tl, 0.15);
          // Wegtrekken nooit voor 0,6 s, daarna bij window load of uiterlijk 2,5 s na het begin van de paginalading
          gsap.delayedCall(0.6, function () {
            var go = capped(function () { if (!leaving) weg(0.55); });
            if (document.readyState === 'complete') go(); else addEventListener('load', go);
          });
        }); });
        else {
          var go2 = function () { if (started) return; started = true; if (!leaving) gsap.timeline().to(logo, { opacity: 0, duration: 0.15, ease: 'power1.out' }).add(weg(0.6)); };
          var painted = function () { requestAnimationFrame(function () { requestAnimationFrame(go2); }); };
          var fonts = function () { if (document.fonts) document.fonts.ready.then(painted); else painted(); };
          if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fonts); else fonts();
        }
      }

      function intern(a, e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
        if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return false;
        if (!/^https?:$/.test(a.protocol) || a.origin !== location.origin) return false;
        // Anker op dezelfde pagina (ook href="#")
        return !(a.pathname === location.pathname && a.search === location.search && a.href.indexOf('#') > -1);
      }
      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href]');
        if (!a || !intern(a, e)) return;
        e.preventDefault();
        var url = a.href;
        // Link in het open mobiele menu: dat doek ligt er al, dus geen tweede doek dat van onder schuift maar een fade erover
        var viaMenu = !!a.closest('[data-h-nav-menu]');
        leaving = true;
        if (hvoLenis) hvoLenis.stop();
        gsap.killTweensOf([doek, midden, logo]);
        var nieuw = doek.style.display === 'none';
        doek.style.display = '';
        var s = viaMenu ? 0 : voet(doek, vlak);
        if (nieuw) gsap.set(doek, viaMenu ? { yPercent: 0, opacity: 0 } : { yPercent: 100, y: s });
        doek.classList.remove('is-loader');
        gsap.set(midden, { y: 0 });
        gsap.timeline()
          .to(doek, viaMenu ? { opacity: 1, duration: 0.3, ease: 'power1.inOut' } : { yPercent: 0, y: 0, duration: 0.6, ease: 'power3.inOut' })
          .fromTo(logo, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'power2.out' }, '-=0.2')
          .call(function () {
            root.classList.add('hvo-dicht');
            try { sessionStorage.setItem('hvoTransition', String(Date.now())); } catch (err) { /* zonder opslag start de nieuwe pagina gewoon open */ }
            location.href = url;
          });
      });
    });

    // Terug of vooruit uit de bfcache: nooit een (half) doek laten staan
    addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      leaving = false;
      if (window.gsap) window.gsap.killTweensOf([doek, midden, logo]);
      hide();
      intro();
      if (hvoLenis) hvoLenis.start();
    });

    var prefetched = {};
    function prefetch(e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || !/^https?:$/.test(a.protocol) || a.origin !== location.origin || a.pathname === location.pathname) return;
      var u = a.href.split('#')[0];
      if (prefetched[u]) return;
      prefetched[u] = true;
      var l = document.createElement('link');
      l.rel = 'prefetch'; l.href = u;
      document.head.appendChild(l);
    }
    document.addEventListener('mouseover', prefetch, { passive: true });
    document.addEventListener('touchstart', prefetch, { passive: true });
  })();

  /* data-h-video="<https-url van een mp4>": stille video die doorloopt over het eerste <img> in het element (de poster).
     Pauzeert buiten beeld; bij reduced motion blijft de poster staan. Een leeg attribuut laat Webflow weg: dan gebeurt niets. */
  each('[data-h-video]', function (el) {
    var src = (el.getAttribute('data-h-video') || '').trim();
    if (!/^https:\/\//.test(src) || reduce.matches) return;
    var poster = el.querySelector('img');
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'metadata';
    v.setAttribute('muted', 'muted'); v.setAttribute('playsinline', 'playsinline'); v.setAttribute('aria-hidden', 'true');
    if (poster) v.poster = poster.currentSrc || poster.src;
    v.src = src;
    v.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;pointer-events:none';
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    if (poster && poster.parentNode === el) el.insertBefore(v, poster.nextSibling); else el.appendChild(v);
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting) { var p = v.play(); if (p) p.catch(function () {}); } else v.pause();
    }).observe(el);
  });

  /* data-h-confetti: gouden confetti die dwarrelt in het element (binnen een clip-path blijft hij binnen het kader).
     Met de muis blaas je snippers opzij (desktop). Een deel valt vóór de inhoud, de rest erachter
     (data-h-confetti-share: aandeel vóór, standaard 0.25). data-h-confetti="sectie": voor een hele sectie, met een
     mask die de confetti aan de boven- en onderrand over 6rem laat in- en uitfaden (geen harde snijlijn);
     anders ligt de achterste laag in het element en de voorste in de ouder ervan.
     data-h-confetti-front: daarnaast af en toe grote snippers die snel voor de tekst langs vliegen (alleen desktop).
     data-h-confetti-count: aantal op 1440 breed (standaard 100). Bij reduced motion geen confetti. */
  var confettiEls = document.querySelectorAll('[data-h-confetti]');
  var wind = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0 };
  if (confettiEls.length && !reduce.matches) {
    addEventListener('pointermove', function (e) {
      var dt = (e.timeStamp - wind.t) / 1000;
      if (wind.t && dt > 0 && dt < 0.12) {
        wind.vx += ((e.clientX - wind.x) / dt - wind.vx) * 0.55;
        wind.vy += ((e.clientY - wind.y) / dt - wind.vy) * 0.55;
        var sp = Math.hypot(wind.vx, wind.vy);
        if (sp > 2600) { wind.vx *= 2600 / sp; wind.vy *= 2600 / sp; }
      }
      wind.x = e.clientX; wind.y = e.clientY; wind.t = e.timeStamp;
    }, { passive: true });
    document.addEventListener('pointerleave', function () { wind.vx = wind.vy = 0; wind.t = 0; wind.x = wind.y = -1e4; });
  }
  [].forEach.call(reduce.matches ? [] : confettiEls, function (el) {
    var desktop = window.matchMedia('(min-width: 992px)');
    var SIZE = 1.35, COUNT = num(el, 'data-h-confetti-count', 100);
    var section = el.getAttribute('data-h-confetti') === 'sectie';
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    if (section) el.style.isolation = 'isolate';
    // Vaste css-mask: geen extra werk per frame
    var fade = 'linear-gradient(transparent, #000 6rem, #000 calc(100% - 6rem), transparent)';
    var maskCss = 'mask-image:' + fade + ';-webkit-mask-image:' + fade + ';';
    var backCv = canvasIn(el, 'top:0;left:0;width:100%;height:100%;' + (section ? 'z-index:-1;' + maskCss : ''));
    var SHARE = num(el, 'data-h-confetti-share', 0.25), flyBy = el.hasAttribute('data-h-confetti-front');
    var frontCv = section ? canvasIn(el, 'top:0;left:0;width:100%;height:100%;z-index:2;' + maskCss) : canvasIn(el.parentNode, 'top:0;left:0;width:100%;height:100%;z-index:3;');
    // Afgedekte start (loader of overgang): de confetti komt pas op als het doek weg is; secties met data-h-kleur regelen dat zelf
    if (!introDone && !el.closest('[data-h-kleur]')) {
      backCv.style.opacity = frontCv.style.opacity = '0';
      onIntro(function () { withGsap(function (gsap) { gsap.to([backCv, frontCv], { opacity: 1, duration: 0.6, ease: 'power1.out' }); }); });
    }
    var bctx = backCv.getContext('2d'), fctx = frontCv && frontCv.getContext('2d');
    var W = 0, H = 0, sc = 1, dpr = 1, back = [], front = [], backSprites = [], frontSprites = [], backBake = 1, frontBake = 1, timer = 3.2, T0 = 0, key = '';
    var FRONT_POOL = HVO.loose.concat(HVO.pieces.filter(function (p) { return p[8] > 30; }).slice(0, 18));

    function base(p) {
      p.vr0 = rand(-0.5, 0.5); p.vf0 = rand(0.9, 2.2) * (Math.random() < 0.5 ? -1 : 1);
      p.vr = p.vr0; p.vf = p.vf0; p.ix = 0; p.iy = 0;
      p.sway = rand(6, 26) * sc; p.swf = rand(0.5, 1.4); p.ph = rand(0, TAU);
      return p;
    }
    function newBack(seed) {
      var p = base({ s: Math.floor(Math.random() * backSprites.length), z: rand(0.8, 1.15), r: rand(0, TAU), f: rand(0, TAU) });
      p.fall = rand(38, 92) * p.z * sc;
      p.x = rand(0, W); p.y = seed ? rand(-H * 0.9, H) : -rand(30, 80) * sc;
      p.vx = 0; p.vy = p.fall; p.over = Math.random() < SHARE;
      return p;
    }
    function newFront() {
      var p = base({ s: Math.floor(rand(0, frontSprites.length)), z: rand(1.3, 1.9), r: rand(0, TAU), f: rand(0, TAU) });
      p.fall = rand(150, 255) * sc; p.drift = rand(-22, 22) * sc;
      p.x = W * rand(0.2, 0.8); p.y = -70 * sc * p.z; p.vx = p.drift; p.vy = p.fall; p.sway *= 1.4;
      return p;
    }
    function layout() {
      var prevW = W, prevH = H, r = el.getBoundingClientRect();
      // Resolutie max 1.5: de canvassen beslaan een hele sectie en worden elk frame gewist en opnieuw getekend
      dpr = Math.min(dprNow(), 1.5); W = r.width; H = r.height;
      sc = desktop.matches ? W / 1344 : Math.max(W / 1344, 0.58);
      [backCv, frontCv].forEach(function (cv) { if (!cv) return; var pr = cv.parentNode.getBoundingClientRect(); cv.width = Math.round(pr.width * dpr); cv.height = Math.round(pr.height * dpr); });
      var k = sc.toFixed(3) + '|' + dpr;
      if (k !== key) {
        key = k; backBake = sc * dpr * 1.15 * SIZE; frontBake = sc * dpr * 1.9 * SIZE;
        backSprites = HVO.pieces.map(function (p) { return bake(p, backBake); });
        frontSprites = flyBy ? FRONT_POOL.map(function (p) { return bake(p, frontBake); }) : [];
      }
      if (!back.length) {
        var n = Math.max(desktop.matches ? 20 : 40, Math.round(COUNT * (W * H) / (1344 * 688 * sc * sc)));
        for (var i = 0; i < n; i++) back.push(newBack(true));
      } else if (prevW && prevH) {
        back.forEach(function (p) { p.x *= W / prevW; p.y *= H / prevH; });
      }
    }
    function step(list, dt, isFront, r) {
      var wx = wind.x - r.left, wy = wind.y - r.top, speed = Math.hypot(wind.vx, wind.vy);
      var R = Math.max(90, (isFront ? 200 : 180) * sc), R2 = R * R, iMax = 220 * sc, iDecay = Math.exp(-dt * 2.8);
      var breeze = (Math.sin(T0 * 0.13) * 8 + Math.sin(T0 * 0.31 + 1) * 4) * sc;
      var relax = 1 - Math.exp(-dt * 1.3), spinRelax = 1 - Math.exp(-dt * 0.8);
      for (var i = list.length - 1; i >= 0; i--) {
        var p = list[i];
        if (speed > 40 && desktop.matches) {
          var dx = p.x - wx, dy = p.y - wy, d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            var d = Math.sqrt(d2) || 1, f = Math.pow(1 - d / R, 2), k = f * Math.min(1, dt * 6);
            p.ix += (wind.vx * 0.55 - p.ix) * k; p.iy += (wind.vy * 0.55 - p.iy) * k;
            var push = speed * f * dt * 0.8;
            p.ix += dx / d * push; p.iy += dy / d * push;
            var im = Math.hypot(p.ix, p.iy);
            if (im > iMax) { p.ix *= iMax / im; p.iy *= iMax / im; }
            p.vr = clamp(p.vr + (Math.random() - 0.5) * f * speed * dt * 0.004, -1.1, 1.1);
            p.vf = (p.vf < 0 ? -1 : 1) * Math.min(2.8, Math.abs(p.vf) + f * speed * dt * 0.002);
          }
        }
        p.ix *= iDecay; p.iy *= iDecay;
        var tvx = Math.sin(T0 * p.swf + p.ph) * p.sway + breeze + (p.drift || 0);
        p.vx += (tvx - p.vx) * relax; p.vy += (p.fall - p.vy) * relax * 0.8;
        p.vr += (p.vr0 - p.vr) * spinRelax; p.vf += (p.vf0 - p.vf) * spinRelax;
        p.x += (p.vx + p.ix) * dt; p.y += (p.vy + p.iy) * dt;
        p.r += p.vr * dt; p.f += p.vf * dt;
        var m = 90 * sc * p.z * SIZE;
        if (p.y > H + m || p.x < -m * 1.6 || p.x > W + m * 1.6 || p.y < -H * 0.7) {
          if (isFront) list.splice(i, 1); else list[i] = newBack(false);
        }
      }
    }
    function draw(ctx, cv, list, sprites, bk, ox, oy, keep, clear) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (clear) ctx.clearRect(0, 0, cv.width, cv.height);
      list.forEach(function (p) {
        if (keep && !keep(p)) return;
        var spr = sprites[p.s];
        if (!spr) return;
        var m = p.z * SIZE * sc * dpr / bk, cr = Math.cos(p.r), sn = Math.sin(p.r), fy = Math.cos(p.f), backSide = fy < 0;
        if (Math.abs(fy) < 0.07) fy = backSide ? -0.07 : 0.07;
        ctx.globalAlpha = backSide ? 0.6 : 1;
        ctx.setTransform(cr * m, sn * m, -sn * m * fy, cr * m * fy, (p.x + ox) * dpr, (p.y + oy) * dpr);
        ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
      });
      ctx.globalAlpha = 1;
    }
    layout();
    var rt = 0;
    addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(layout, 120); });
    onTicker(el, function (dt) {
      // Verborgen door data-h-kleur (de overgang heeft nog niet gespeeld): niets doen
      if (backCv.style.opacity === '0') return;
      T0 += dt;
      wind.vx *= Math.exp(-7 * dt); wind.vy *= Math.exp(-7 * dt);
      var r = el.getBoundingClientRect();
      step(back, dt, false, r);
      var pr = frontCv.parentNode.getBoundingClientRect(), ox = r.left - pr.left, oy = r.top - pr.top;
      draw(bctx, backCv, back, backSprites, backBake, 0, 0, function (p) { return !p.over; }, true);
      draw(fctx, frontCv, back, backSprites, backBake, ox, oy, function (p) { return p.over; }, true);
      if (flyBy && desktop.matches) {
        timer -= dt;
        if (timer <= 0) { front.push(newFront()); timer = rand(2.8, 6.5); }
        step(front, dt, true, r);
        draw(fctx, frontCv, front, frontSprites, frontBake, ox, oy, null, false);
      }
    });
  });

  /* data-h-ribbon (Element - Vlag): de vlag tekent van links in en golft daarna; achter de knoppen bijna stil, naar de
     uiteinden vrijer. Het vaste punt zijn de knoppen van de sectie (data-h-ribbon-pin, anders .home-hero_buttons of
     .page-hero_buttons). Zonder JavaScript en bij reduced motion blijft de vaste SVG staan. */
  each('[data-h-ribbon]', function (el) {
    if (reduce.matches) return;
    var svg = el.querySelector('svg');
    // SVG-viewBox van de vlag in Webflow: x -244..1684, y 36..602; de referentie ligt 284 px verder naar rechts
    var VX = 40, VY = 36, VW = 1928, VH = 566, PAD = 60;
    var cv = canvasIn(el, 'left:0;width:100%;top:' + (-PAD / VH * 100) + '%;height:' + ((VH + 2 * PAD) / VH * 100) + '%;');
    var ctx = cv.getContext('2d'), temp = document.createElement('canvas'), tctx = temp.getContext('2d');
    var RW = HVO.ribbon.w, RH = HVO.ribbon.h, STAGGER = [0, 45, 90];
    var stripes = HVO.ribbon.stripes.map(function (st) {
      var pts = st.line.slice();
      function ext(a, b, len) { var dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1; return [a[0] + dx / l * len, a[1] + dy / l * len]; }
      pts.unshift(ext(pts[0], pts[1], 160));
      pts.push(ext(pts[pts.length - 1], pts[pts.length - 2], 160));
      var cum = [0], line = new Path2D();
      for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      pts.forEach(function (p, i) { if (i) line.lineTo(p[0], p[1]); else line.moveTo(p[0], p[1]); });
      return { path: new Path2D(st.d), color: st.c, pts: pts, cum: cum, line: line, total: cum[cum.length - 1] };
    });
    function lenAtX(s, x) {
      var p = s.pts;
      if (x <= p[0][0]) return 0;
      if (x >= p[p.length - 1][0]) return s.total + 10;
      var lo = 0, hi = p.length - 1;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (p[mid][0] <= x) lo = mid; else hi = mid; }
      return s.cum[lo] + (x - p[lo][0]) / (p[hi][0] - p[lo][0]) * (s.cum[hi] - s.cum[lo]);
    }
    var lineEndX = Math.min.apply(null, stripes.map(function (s) { return s.pts[s.pts.length - 1][0]; }));
    var st = { front: VX - 90, amp: 0, waveT: 2, phase: 'reveal' };
    var s = 1, dpr = 1, btnU = 1000, T = [1, 0, 0, 1, 0, 0], bakeCv = null, waveCv = null, shadowCv = null, waveShadowCv = null, bs = 1, sbs = 0.5, vx0 = 0, vx1 = 0;
    function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function layout() {
      var r = el.getBoundingClientRect();
      // Resolutie begrensd op 1.25: de vlag is breder dan het scherm en wordt elk frame opnieuw opgebouwd; op retina zie je het verschil niet
      dpr = Math.min(dprNow(), 1.25); s = r.width / VW;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * (VH + 2 * PAD) / VH * dpr);
      temp.width = cv.width; temp.height = cv.height;
      T = [s, 0, 0, s, -VX * s, (PAD - VY) * s];
      var sec = el.closest('section') || el.parentNode;
      var pin = sec && (sec.querySelector('[data-h-ribbon-pin]') || sec.querySelector('.home-hero_buttons, .page-hero_buttons'));
      var pr = pin && pin.getBoundingClientRect();
      btnU = pr && pr.width ? (pr.left + pr.width / 2 - r.left) / s + VX : 1000;
      bs = dpr * s; sbs = bs / 2;
      bakeCv = mk(Math.ceil(RW * bs), Math.ceil(RH * bs)); waveCv = mk(bakeCv.width, bakeCv.height);
      shadowCv = mk(Math.ceil(RW * sbs), Math.ceil(RH * sbs)); waveShadowCv = mk(shadowCv.width, shadowCv.height);
      // Alleen het deel dat in het scherm valt golft (in pixels van bakeCv); de rest van de vlag steekt buiten beeld
      var vw = document.documentElement.clientWidth;
      vx0 = clamp(Math.floor(-r.left * dpr + VX * bs), 0, bakeCv.width);
      vx1 = clamp(Math.ceil((vw - r.left) * dpr + VX * bs), vx0, bakeCv.width);
      var c = bakeCv.getContext('2d');
      c.setTransform(bs, 0, 0, bs, 0, 0);
      stripes.forEach(function (x) { c.fillStyle = x.color; c.fill(x.path); });
      var sh = shadowCv.getContext('2d'), OFF = RW + 400;
      sh.setTransform(sbs, 0, 0, sbs, -OFF * sbs, 0);
      sh.shadowColor = 'rgba(0,0,0,.1)'; sh.shadowBlur = 40 * sbs; sh.shadowOffsetX = OFF * sbs; sh.shadowOffsetY = 4 * sbs; sh.fillStyle = '#000';
      stripes.forEach(function (x) { sh.fill(x.path); });
    }
    function M() { return T.map(function (v) { return v * dpr; }); }
    function waveOffset(u, t) {
      var dist = Math.abs(u - btnU), env = 0.5 + 9.5 * smooth(170, 760, dist);
      return env * (0.72 * Math.sin(dist * TAU / 640 - t * TAU / 5.4) + 0.28 * Math.sin(dist * TAU / 330 - t * TAU / 3.7 + 1.3));
    }
    function drawReveal() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      var m = M();
      stripes.forEach(function (x, i) {
        var len = lenAtX(x, st.front - STAGGER[i]);
        if (len <= 0) return;
        tctx.globalCompositeOperation = 'source-over';
        tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, temp.width, temp.height);
        tctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
        tctx.fillStyle = x.color; tctx.fill(x.path);
        if (len < x.total) {
          tctx.globalCompositeOperation = 'destination-in';
          tctx.lineWidth = 260; tctx.lineCap = 'butt'; tctx.lineJoin = 'round';
          tctx.setLineDash([len, 1e6]); tctx.stroke(x.line); tctx.setLineDash([]);
          tctx.globalCompositeOperation = 'source-over';
        }
        ctx.drawImage(temp, 0, 0);
      });
    }
    function drawWave(t) {
      var amp = st.amp, wc = waveCv.getContext('2d');
      wc.setTransform(1, 0, 0, 1, 0, 0); wc.globalCompositeOperation = 'source-over'; wc.clearRect(vx0, 0, vx1 - vx0, waveCv.height);
      var strip = Math.max(2, Math.round(6 * dpr));
      for (var sx = vx0; sx < vx1; sx += strip) {
        var w = Math.min(strip, vx1 - sx);
        wc.drawImage(bakeCv, sx, 0, w, bakeCv.height, sx, waveOffset((sx + w / 2) / bs, t) * amp * bs, w, bakeCv.height);
      }
      if (amp > 0.01) {
        var g = wc.createLinearGradient(0, 0, waveCv.width, 0), n = 56, du = 6;
        for (var i = 0; i <= n; i++) {
          var u = (i / n) * waveCv.width / bs, slope = (waveOffset(u + du, t) - waveOffset(u - du, t)) / (2 * du) * amp, a = clamp(Math.abs(slope) * 1.1, 0, 0.07);
          g.addColorStop(i / n, slope > 0 ? 'rgba(0,0,0,' + a.toFixed(3) + ')' : 'rgba(255,255,255,' + (a * 0.8).toFixed(3) + ')');
        }
        wc.globalCompositeOperation = 'source-atop'; wc.fillStyle = g; wc.fillRect(vx0, 0, vx1 - vx0, waveCv.height); wc.globalCompositeOperation = 'source-over';
      }
      // De schaduw heeft de halve resolutie (sbs = bs / 2)
      var sc2 = waveShadowCv.getContext('2d'), sstrip = Math.max(4, Math.round(8 * dpr)), sx0 = Math.floor(vx0 / 2), sx1 = Math.min(waveShadowCv.width, Math.ceil(vx1 / 2));
      sc2.setTransform(1, 0, 0, 1, 0, 0); sc2.clearRect(sx0, 0, sx1 - sx0, waveShadowCv.height);
      for (var x2 = sx0; x2 < sx1; x2 += sstrip) {
        var w2 = Math.min(sstrip, sx1 - x2);
        sc2.drawImage(shadowCv, x2, 0, w2, shadowCv.height, x2, waveOffset((x2 + w2 / 2) / sbs, t) * amp * sbs, w2, shadowCv.height);
      }
      var m = M();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      if (sx1 > sx0) ctx.drawImage(waveShadowCv, sx0, 0, sx1 - sx0, waveShadowCv.height, sx0 / sbs, 0, (sx1 - sx0) / sbs, waveShadowCv.height / sbs);
      if (vx1 > vx0) ctx.drawImage(waveCv, vx0, 0, vx1 - vx0, waveCv.height, vx0 / bs, 0, (vx1 - vx0) / bs, waveCv.height / bs);
    }
    layout();
    var rt = 0;
    addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(layout, 120); });
    if (svg) svg.style.visibility = 'hidden';
    // Na het doek (loader of overgang) tekent de vlag meteen in, in 1,2 s (Figma); anders zoals altijd
    var late = !introDone;
    withGsap(function (gsap) {
      onIntro(function () {
        gsap.to(st, { front: lineEndX + STAGGER[2] + 20, duration: late ? 1.2 : 2.1, delay: late ? 0 : 0.35, ease: 'power2.inOut',
          onComplete: function () { st.phase = 'wave'; gsap.to(st, { amp: 1, duration: 1.6, ease: 'sine.inOut' }); } });
      });
    });
    onTicker(el, function (dt) {
      if (st.phase === 'reveal') drawReveal();
      else { st.waveT += dt; drawWave(st.waveT); }
    });
  });

  /* data-h-marquee (Section - Impressie): de kinderen zijn rijen; ze schuiven eindeloos, om en om naar links en naar
     rechts. data-h-marquee-speed in px per seconde (standaard 40). Pauzeert buiten beeld; bij reduced motion staan ze stil. */
  each('[data-h-marquee]', function (box) {
    if (reduce.matches) return;
    var speed = num(box, 'data-h-marquee-speed', 40);
    withGsap(function (gsap) {
      var tweens = [];
      [].forEach.call(box.children, function (row, i) {
        var items = [].slice.call(row.children);
        if (!items.length) return;
        row.style.justifyContent = 'flex-start';
        // Genoeg kopieën voor een naadloze lus, ook op een breed scherm
        var copies = Math.max(2, Math.ceil(box.offsetWidth * 2 / Math.max(1, row.scrollWidth)) + 1);
        for (var c = 0; c < copies; c++) items.forEach(function (it) { var k = it.cloneNode(true); k.setAttribute('aria-hidden', 'true'); row.appendChild(k); });
        var tween;
        function build() {
          if (tween) tween.kill();
          var w = row.children[items.length].offsetLeft - items[0].offsetLeft;
          var dir = i % 2 ? 1 : -1;
          tween = gsap.fromTo(row, { x: dir < 0 ? 0 : -w }, { x: dir < 0 ? -w : 0, duration: w / speed, ease: 'none', repeat: -1 });
          tweens[i] = tween;
        }
        build();
        var rt = 0;
        addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(build, 200); });
      });
      new IntersectionObserver(function (e) { tweens.forEach(function (t) { if (t) { if (e[0].isIntersecting) t.resume(); else t.pause(); } }); }).observe(box);
    });
  });

  /* data-h-tickets (Section - Tickets): bij elke paginalading twee willekeurige, verschillende artiesten, die altijd naar binnen kijken.
     De pool is een verborgen CMS-lijst met items data-h-tickets-artist en data-h-tickets-kijkt ("Naar links", "Naar rechts"
     of "Naar voren"). Iedereen kan op beide kanten komen: kijkt iemand naar buiten (links-slot en "Naar links", rechts-slot
     en "Naar rechts"), dan spiegelt GSAP de foto (scaleX -1). De vaste foto's in de slots (data-h-tickets-slot="links" en
     "rechts") blijven staan als de pool leeg is; met één artiest wisselt alleen links. */
  each('[data-h-tickets]', function (sec) {
    var pool = [].map.call(sec.querySelectorAll('[data-h-tickets-artist]'), function (it) {
      var img = it.querySelector('img');
      return img && img.getAttribute('src') && !img.classList.contains('w-dyn-bind-empty') ? { src: img.getAttribute('src'), alt: img.getAttribute('alt') || '', kijkt: (it.getAttribute('data-h-tickets-kijkt') || '').toLowerCase() } : null;
    }).filter(Boolean);
    if (!pool.length) return;
    var left = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    var right = pool[Math.floor(Math.random() * pool.length)];
    // Pas wisselen als GSAP er is, anders staat de nieuwe foto even verkeerd om
    withGsap(function (gsap) {
      [['links', left], ['rechts', right]].forEach(function (pair) {
        var img = sec.querySelector('[data-h-tickets-slot="' + pair[0] + '"]');
        if (!img || !pair[1]) return;
        img.removeAttribute('srcset'); img.removeAttribute('sizes');
        img.src = pair[1].src; img.alt = pair[1].alt;
        gsap.set(img, { scaleX: pair[1].kijkt.indexOf(pair[0]) > -1 ? -1 : 1 });
      });
    });
  });

  /* data-h-timetable (Section - Timetable): zet elke kaart (Item - Timetable) op zijn rij in het raster van halve uren en
     licht bij hover, toetsenbordfocus of tik (touch) één optreden uit. De tijdkolom is [data-h-timetable-times]: elk kind
     is één tijdstip, met eerst de lijn en als laatste het label; het eerste label is het begin van het raster (19:00),
     elk volgend kind een half uur later. Per podium een kolom [data-h-timetable-stage] met een CMS-lijst (CSS grid van
     5rem-rijen) en een kop [data-h-timetable-head] in dezelfde volgorde. Een kaart leest de tijden uit
     [data-h-timetable-start] en [data-h-timetable-eind] (UU:MM; voor 12:00 telt als na middernacht) en krijgt grid-row
     op zijn CMS-item; de items staan daarna op tijd in de DOM, voor de tabvolgorde. Uitlichten (GSAP, 0.25s): de kaart wit
     met oranje speeltijd en schaduw, de andere kaarten gedempt tot 45% (dekkend: het vlak krijgt de mengkleur met het oranje
     erachter en alleen de tekst vervaagt, zodat de lijnen nooit door een kaart schijnen), de kop van het andere podium 60%; de labels van begin tot eind
     helder, begin en eind groot en vet met een lichte band, de rest 25%; de lijnen op begin en eind wit, ertussen 60%,
     de rest 12%. Op touch opent de eerste tik het uitlichten en de tweede de artiestpagina. Bij reduced motion zonder
     animatie, wel dezelfde staat. */
  each('[data-h-timetable]', function (sec) {
    var times = sec.querySelector('[data-h-timetable-times]');
    if (!times) return;
    var ticks = [].slice.call(times.children);
    function mins(t) { var m = /(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return NaN; var h = +m[1]; return (h < 12 ? h + 24 : h) * 60 + +m[2]; }
    var start = mins(ticks[0] && ticks[0].lastElementChild && ticks[0].lastElementChild.textContent);
    var heads = [].slice.call(sec.querySelectorAll('[data-h-timetable-head]'));
    var cards = [];
    [].forEach.call(sec.querySelectorAll('[data-h-timetable-stage]'), function (stage, si) {
      var placed = [];
      [].forEach.call(stage.querySelectorAll('[data-h-timetable-start]'), function (st) {
        var link = st.closest('a'), en = link && link.querySelector('[data-h-timetable-eind]');
        if (!link || !en) return;
        // shortcut: tijden worden afgerond op halve uren; kwartieren vragen een fijner raster (meer rijen en ticks)
        var s = Math.round((mins(st.textContent) - start) / 30), e = Math.round((mins(en.textContent) - start) / 30);
        if (!(s >= 0 && e > s && e < ticks.length)) return; // onbekende of te late tijd: kaart blijft op zijn plek in de lijst
        var item = link.closest('.w-dyn-item') || link;
        item.style.gridRow = (s + 1) + ' / ' + (e + 1);
        placed.push({ item: item, s: s });
        cards.push({ link: link, name: link.firstElementChild, time: st.parentNode, item: item, stage: si, s: s, e: e });
      });
      placed.sort(function (a, b) { return a.s - b.s; }).forEach(function (p) { p.item.parentNode.appendChild(p.item); });
    });
    if (!cards.length) return;
    withGsap(function (gsap) {
      var labels = ticks.map(function (t) { return t.lastElementChild; }), lines = ticks.map(function (t) { return t.firstElementChild; });
      var links = cards.map(function (c) { return c.link; }), texts = cards.map(function (c) { return c.time; }), names = cards.map(function (c) { return c.name; });
      // Kleuren uit de variabelen (rgb), via een verborgen element
      var probe = document.createElement('i');
      probe.style.display = 'none'; sec.appendChild(probe);
      function color(v, a) { probe.style.color = 'var(' + v + ')'; var c = getComputedStyle(probe).color; return a == null ? c : c.replace('rgb(', 'rgba(').replace(')', ', ' + a + ')'); }
      var white = color('--_theme---surface--white'), accent = color('--_theme---text--accent');
      // Schaduw aan en uit in precies dezelfde vorm (kleur eerst, px, zoals de browser hem teruggeeft), alleen de dekking verschilt:
      // GSAP kan dan vloeiend interpoleren. Maten 0.5rem en 0.75rem, omgerekend met de huidige root-fontgrootte.
      var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      function shadowOf(a) { return color('--_theme---text--dark', a) + ' 0px ' + 0.5 * rem + 'px ' + 0.75 * rem + 'px 0px'; }
      var shadow = shadowOf(0.25), shadowOff = shadowOf(0);
      var band = color('--_theme---surface--white', 0.15), bandOff = color('--_theme---surface--white', 0);
      // Gedempte kaart: het kaartvlak voor 45% gemengd met het oranje verloop van de sectie op de hoogte van de kaart
      function rgb(c) { return c.match(/[\d.]+/g).slice(0, 3).map(Number); }
      var grad = (getComputedStyle(sec).backgroundImage.match(/rgba?\([^)]*\)/g) || [getComputedStyle(sec).backgroundColor]).map(rgb);
      function dimmed(el, bg) {
        var r = sec.getBoundingClientRect(), b = el.getBoundingClientRect(), t = clamp((b.top + b.height / 2 - r.top) / r.height, 0, 1);
        var a = grad[0], z = grad[grad.length - 1], c = rgb(bg);
        return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(0.45 * c[i] + 0.55 * (a[i] + (z[i] - a[i]) * t)); }).join(', ') + ')';
      }
      var dur = reduce.matches ? 0 : 0.25, active = null, last = null, touch = false;
      // Beginwaarde per element en eigenschap onthouden (uit de class); terug naar die waarde, daarna de inline stijl weg
      function orig(el, k) {
        if (el._tt && k in el._tt) return el._tt[k];
        var v = getComputedStyle(el)[k];
        return v === 'none' ? shadowOff : v === 'rgba(0, 0, 0, 0)' ? bandOff : v;
      }
      function tw(el, vars) {
        var b = el._tt || (el._tt = {});
        for (var k in vars) if (!(k in b)) b[k] = orig(el, k);
        // Vanaf 'none' zou GSAP de schaduw uit nul en zwart opbouwen: start vanuit dezelfde schaduw met dekking 0
        if (vars.boxShadow && getComputedStyle(el).boxShadow === 'none') gsap.set(el, { boxShadow: shadowOff });
        gsap.to(el, Object.assign({ duration: dur, ease: 'power2.out', overwrite: true }, vars));
      }
      function back(el) {
        var b = el._tt;
        if (!b) return;
        gsap.to(el, Object.assign({ duration: dur, ease: 'power2.out', overwrite: true, onComplete: function () { el._tt = null; gsap.set(el, { clearProps: Object.keys(b).join(',') }); } }, b));
      }
      function on(c) {
        if (active === c) return;
        active = c;
        var prev = last; last = c;
        var big = { fontSize: orig(labels[0], 'fontSize'), fontWeight: orig(labels[0], 'fontWeight') };
        labels.forEach(function (l, i) {
          var edge = i === c.s || i === c.e;
          tw(l, { opacity: i >= c.s && i <= c.e ? 1 : 0.25, fontSize: edge ? big.fontSize : orig(l, 'fontSize'), fontWeight: edge ? big.fontWeight : orig(l, 'fontWeight'), backgroundColor: edge ? band : bandOff });
        });
        lines.forEach(function (l, i) { tw(l, { opacity: i === c.s || i === c.e ? 1 : i > c.s && i < c.e ? 0.6 : 0.12 }); });
        heads.forEach(function (h, i) { tw(h, { opacity: i === c.stage ? 1 : 0.6 }); });
        cards.forEach(function (d) {
          var me = d === c;
          // De vorige kaart blijft boven zijn buren zolang zijn schaduw nog wegfadet
          gsap.set(d.item, { position: 'relative', zIndex: me ? 2 : d === prev ? 1 : 0 });
          tw(d.link, { backgroundColor: me ? white : dimmed(d.link, orig(d.link, 'backgroundColor')), boxShadow: me ? shadow : shadowOff });
          if (d.name) tw(d.name, { opacity: me ? 1 : 0.45 });
          tw(d.time, { opacity: me ? 1 : orig(d.time, 'opacity') * 0.45, color: me ? accent : orig(d.time, 'color') });
        });
      }
      function off() {
        if (!active) return;
        active = null;
        labels.concat(lines, heads, links, texts, names.filter(Boolean)).forEach(back);
        // De kaart blijft boven zijn buren tot de schaduw weg is; daarna pas opruimen (tenzij er intussen weer een kaart uitlicht)
        gsap.delayedCall(dur, function () { if (!active) cards.forEach(function (d) { gsap.set(d.item, { clearProps: 'position,zIndex' }); }); });
      }
      sec.addEventListener('pointerdown', function (e) { touch = e.pointerType !== 'mouse'; }, true);
      document.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' && !sec.contains(e.target)) off(); });
      sec.addEventListener('focusout', function (e) { if (!sec.contains(e.relatedTarget)) off(); });
      cards.forEach(function (c) {
        c.link.addEventListener('mouseenter', function () { if (!touch) on(c); });
        c.link.addEventListener('mouseleave', function () { if (!touch) off(); });
        c.link.addEventListener('focus', function () { if (c.link.matches(':focus-visible')) on(c); });
        // Touch: eerste tik licht uit, tweede tik volgt de link
        c.link.addEventListener('click', function (e) { if (touch && active !== c) { e.preventDefault(); on(c); } });
      });
    });
  });

  /* data-h-accordion (Item - FAQ): vraag en antwoord als accordeon. In het item een knop [data-h-accordion-toggle] (een echte
     button: klik, Enter en spatie werken vanzelf) en een paneel [data-h-accordion-panel]. site.js geeft de knop aria-expanded
     en aria-controls, het paneel een id, en sluit het paneel (hidden); zonder site.js staan de antwoorden dus open. GSAP
     animeert de hoogte (0.4s) en draait de verticale streep van het plusje [data-h-accordion-v] 90 graden tot een min.
     Daarna rekent ScrollTrigger (data-h-kleur) de posities opnieuw uit. Bij reduced motion zonder animatie. */
  var accN = 0;
  each('[data-h-accordion]', function (item) {
    var btn = item.querySelector('[data-h-accordion-toggle]'), panel = item.querySelector('[data-h-accordion-panel]');
    if (!btn || !panel) return;
    var bar = item.querySelector('[data-h-accordion-v]');
    if (!panel.id) panel.id = 'h-accordion-' + (++accN);
    btn.setAttribute('aria-controls', panel.id);
    btn.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      withGsap(function (gsap) {
        var d = reduce.matches ? 0 : 0.4;
        function done() { if (!open) panel.hidden = true; gsap.set(panel, { clearProps: 'height' }); if (window.ScrollTrigger) window.ScrollTrigger.refresh(); }
        if (open && panel.hidden) { panel.hidden = false; gsap.set(panel, { height: 0 }); }
        gsap.to(panel, { height: open ? 'auto' : 0, duration: d, ease: 'power2.inOut', overwrite: true, onComplete: done });
        if (bar) gsap.to(bar, { rotation: open ? 90 : 0, duration: d, ease: 'power2.inOut', overwrite: true });
      });
    });
  });

  /* data-h-video-stop (op de native Modal van Webflow, een <dialog>; nu de aftermovie-popup impressie_modal in Section -
     Impressie op Over ons). Een gesloten dialog verbergt een YouTube-iframe alleen, het geluid speelt door: bij sluiten
     (kruisje, Escape of klik naast de popup) vervangt deze module elke iframe door een verse kopie met dezelfde src (de oude
     speler verdwijnt, de kopie laadt bij de volgende keer openen; src via about:blank opnieuw zetten liet een lazy iframe
     leeg) en pauzeert hij een <video>.
     Zolang de dialog open is staat Lenis stil, zodat de pagina erachter niet meescrolt; geen overflow hidden, dus de
     scrollbalk blijft staan (scrollbar-gutter in de head). Geen animatie, dus niets met reduced motion. */
  each('[data-h-video-stop]', function (dlg) {
    dlg.addEventListener('close', function () {
      [].forEach.call(dlg.querySelectorAll('iframe[src]'), function (f) { f.parentNode.replaceChild(f.cloneNode(true), f); });
      [].forEach.call(dlg.querySelectorAll('video'), function (v) { v.pause(); });
    });
    // Openen gaat via commandfor van Webflow (geen eigen event): kijk naar het attribuut open
    new MutationObserver(function () {
      if (hvoLenis) { if (dlg.open) hvoLenis.stop(); else hvoLenis.start(); }
    }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  });

  /* data-h-anker-spy (Section - FAQ, op het blok met de categorie-navigatie en de kaarten): van de links naar een #anker in
     dit blok kleurt die van het onderdeel dat nu in beeld is oranje (--_theme---text--accent) en krijgt aria-current: het
     laatste doel waarvan de bovenkant boven 40% van de schermhoogte staat. GSAP, 0.2s; bij reduced motion zonder animatie. */
  each('[data-h-anker-spy]', function (box) {
    var links = [], targets = [];
    [].forEach.call(box.querySelectorAll('a[href^="#"]'), function (a) {
      var t = a.getAttribute('href').length > 1 && document.getElementById(a.getAttribute('href').slice(1));
      if (t) { links.push(a); targets.push(t); }
    });
    if (!links.length) return;
    withGsap(function (gsap) {
      var probe = document.createElement('i');
      probe.style.display = 'none'; box.appendChild(probe);
      probe.style.color = 'var(--_theme---text--accent)';
      var accent = getComputedStyle(probe).color, rest = getComputedStyle(links[0]).color;
      var current = -1, queued = false;
      function update() {
        queued = false;
        var line = innerHeight * 0.4, idx = 0;
        targets.forEach(function (t, i) { if (t.getBoundingClientRect().top <= line) idx = i; });
        if (idx === current) return;
        current = idx;
        links.forEach(function (a, i) {
          if (i === idx) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
          gsap.to(a, { color: i === idx ? accent : rest, duration: reduce.matches ? 0 : 0.2, overwrite: true });
        });
      }
      addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
      update();
    });
  });

  /* data-h-share (Section - Artikel, de deelknoppen onder een nieuwsartikel): waarde kopieer (link naar het klembord),
     whatsapp (wa.me met titel en link, nieuw tabblad), mail (mailto met de titel als onderwerp en de link) of deel (het
     deelmenu van het apparaat via de Web Share API; de knop verdwijnt als de browser dat niet kan). Titel en link komen uit
     document.title (zonder " | De Helden van Oranje") en het adres zonder query of hash. Feedback bij kopieer: het label
     [data-h-share-label] in dezelfde rij (nu "Deel dit bericht") wisselt met een korte fade (GSAP) twee seconden naar
     "Link gekopieerd" en wordt voorgelezen (aria-live); zonder label alleen via de aria-label van de knop. Lukt het klembord
     niet, dan een verborgen tekstvak met execCommand, en anders "Kopiëren lukte niet". Bij reduced motion zonder fade.
     De fade gebruikt overwrite 'auto' (alleen opacity): het label kleurt ook mee in data-h-kleur (data-h-kleur-mee). */
  each('[data-h-share]', function (btn) {
    var soort = btn.getAttribute('data-h-share');
    if (soort === 'deel' && !navigator.share) { btn.style.display = 'none'; return; }
    var row = btn.parentElement;
    var label = row && row.querySelector('[data-h-share-label]');
    if (label) label.setAttribute('aria-live', 'polite');
    function link() { return location.origin + location.pathname; }
    function titel() { return document.title.replace(/\s*\|\s*De Helden van Oranje\s*$/, ''); }
    function melding(tekst) {
      var oud = btn.getAttribute('aria-label');
      btn.setAttribute('aria-label', tekst);
      setTimeout(function () { btn.setAttribute('aria-label', oud); }, 2000);
      if (!label) return;
      var basis = label.getAttribute('data-h-share-tekst') || label.textContent;
      label.setAttribute('data-h-share-tekst', basis);
      clearTimeout(label.hvoTimer);
      withGsap(function (gsap) {
        var d = reduce.matches ? 0 : 0.15;
        gsap.to(label, { opacity: 0, duration: d, overwrite: 'auto', onComplete: function () {
          label.textContent = tekst;
          gsap.to(label, { opacity: 1, duration: d });
          label.hvoTimer = setTimeout(function () {
            gsap.to(label, { opacity: 0, duration: d, overwrite: 'auto', onComplete: function () {
              label.textContent = basis;
              gsap.to(label, { opacity: 1, duration: d });
            } });
          }, 2000);
        } });
      });
    }
    function oudeManier(tekst) {
      var t = document.createElement('textarea');
      t.value = tekst; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(t); t.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(t);
      return ok;
    }
    btn.addEventListener('click', function () {
      var url = link(), t = titel();
      if (soort === 'kopieer') {
        var klaar = function () { melding('Link gekopieerd'); };
        var mis = function () { melding(oudeManier(url) ? 'Link gekopieerd' : 'Kopiëren lukte niet'); };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(klaar, mis); else mis();
      } else if (soort === 'whatsapp') {
        window.open('https://wa.me/?text=' + encodeURIComponent(t + ' ' + url), '_blank', 'noopener');
      } else if (soort === 'mail') {
        location.href = 'mailto:?subject=' + encodeURIComponent(t) + '&body=' + encodeURIComponent(t + '\n\n' + url);
      } else if (soort === 'deel') {
        navigator.share({ title: t, url: url }).catch(function () {});
      }
    });
  });

  /* data-h-kleur="vorige" (op de onderste van twee secties die hard van kleur wisselen, nu Section - Impressie; de waarde
     doet niets, maar een leeg attribuut laat Webflow weg): de achtergrond loopt zacht over. Komt de rand tussen de secties
     op 60% van de schermhoogte, dan speelt een tijdlijn af (KLEUR_DUUR, nu 0.5s, geen scrub): over de vorige sectie komt een laag in de
     kleur van deze die opkomt, over deze een laag in de kleur van de vorige die wegtrekt. Beide lagen lopen samen, dus
     ook tijdens het afspelen heeft de rand aan beide kanten dezelfde kleur. Terug omhoog voorbij dat punt speelt hij
     terug; laadt de pagina al voorbij het punt (of springt het scrollen erover), dan meteen de eindstand. De lagen liggen
     boven de achtergrond (ook een verloop) en onder de inhoud; de kleuren komen uit de berekende stijl: de onderkant van
     het verloop of de achtergrondkleur van de vorige sectie, en de bovenkant van deze. Elementen in de vorige sectie met
     data-h-kleur-mee (bijvoorbeeld de muzieknootjes in Item - Line-up naam, een svg met currentColor, en het label Deel dit
     bericht en de naam bij het citaat in Section - Artikel) krijgen in dezelfde tijdlijn de tekstkleur (color) van deze
     sectie. Komt de onderrand van deze sectie in beeld voordat de tijdlijn klaar is (snel scrollen), dan springt hij
     naar de eindstand, zodat er nooit een naad is met wat eronder ligt. De confetti van deze sectie (data-h-confetti="sectie") is onzichtbaar
     en staat stil tot de overgang speelt, en komt dan in dezelfde tijdlijn op (een derde van de duur later). Bij reduced motion blijft de
     harde overgang. Op Global - Footer (die na main staat) is de vorige de laatste sectie in main; daar gebeurt niets als
     de kleur op de rand gelijk is (onder Section - Tickets) of als de tekstkleur verschilt (juridische pagina's: de donkere
     tekst op crème zou even op blauw staan), dan blijft de rand hard. Global - Nav kleurt in dezelfde tijdlijn mee: is de
     nieuwe kleur (de bovenkant van deze sectie) blauw (de waarde van --_theme---surface--accent of --_theme---surface--accent-end),
     dan gaan de nav en alles erin met dezelfde achtergrond als de nav (het embleem nav_logo; niet het mobiele menu, dat bij
     openen de navkleur overneemt) naar dat blauw; is hij een andere kleur, dan terug naar de eigen kleur van de nav (oranje). Terug omhoog speelt dat mee terug. */
  var kleurEls = document.querySelectorAll('[data-h-kleur]');
  // Confetti van de sectie (de canvassen van data-h-confetti="sectie") meteen verbergen, nog voor ScrollTrigger laadt: geen flits
  if (!reduce.matches) [].forEach.call(kleurEls, function (sec) { [].forEach.call(sec.querySelectorAll(':scope > canvas'), function (c) { c.style.opacity = '0'; }); });
  // Duur van de kleurovergang in seconden; de confetti en data-h-kleur-mee schalen mee
  var KLEUR_DUUR = 0.5;
  if (kleurEls.length && !reduce.matches) withScrollTrigger(function (gsap, ScrollTrigger) {
    function colors(el) { var cs = getComputedStyle(el); return cs.backgroundImage.match(/rgba?\([^)]*\)/g) || [cs.backgroundColor]; }
    function varKleur(naam) {
      var d = document.createElement('div');
      d.style.color = 'var(' + naam + ')';
      document.body.appendChild(d);
      var c = getComputedStyle(d).color;
      d.remove();
      return c;
    }
    // De nav en zijn delen met dezelfde achtergrond; navNu is de navkleur boven de sectie die aan de beurt is
    var nav = document.querySelector('[data-h-nav]'), navKleur = nav && getComputedStyle(nav).backgroundColor, navDelen = [];
    // Niet in het mobiele menu: dat neemt bij openen de navkleur over (data-h-nav), en een oranje knop daarin (Button Accent) moet oranje blijven
    if (navKleur && navKleur !== 'rgba(0, 0, 0, 0)') navDelen = [nav].concat([].filter.call(nav.querySelectorAll('*'), function (el) { return !el.closest('[data-h-nav-menu]') && getComputedStyle(el).backgroundColor === navKleur; }));
    var blauw = ['--_theme---surface--accent', '--_theme---surface--accent-end'].map(varKleur), navNu = navKleur;
    function layer(sec, color) {
      if (getComputedStyle(sec).position === 'static') sec.style.position = 'relative';
      sec.style.isolation = 'isolate';
      var d = document.createElement('div');
      d.setAttribute('aria-hidden', 'true');
      d.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;z-index:-1;pointer-events:none;background-color:' + color;
      sec.insertBefore(d, sec.firstChild);
      return d;
    }
    [].forEach.call(kleurEls, function (sec) {
      var top = sec.previousElementSibling, naMain = top && top.tagName === 'MAIN';
      if (naMain) top = top.lastElementChild;
      if (!top) return;
      var from = colors(top), to = colors(sec);
      if (naMain && (from[from.length - 1] === to[0] || getComputedStyle(top).color !== getComputedStyle(sec).color)) return;
      var overTop = layer(top, to[0]), overSec = layer(sec, from[from.length - 1]);
      var tl = gsap.timeline({ paused: true, defaults: { duration: KLEUR_DUUR, ease: 'power2.inOut' } })
        .fromTo(overTop, { opacity: 0 }, { opacity: 1 }, 0)
        .fromTo(overSec, { opacity: 1 }, { opacity: 0 }, 0);
      var mee = top.querySelectorAll('[data-h-kleur-mee]');
      if (mee.length) tl.to(mee, { color: getComputedStyle(sec).color }, 0);
      // De confetti komt iets later op, zodat hij pas op de nieuwe kleur verschijnt
      var cvs = sec.querySelectorAll(':scope > canvas');
      if (cvs.length) tl.fromTo(cvs, { opacity: 0 }, { opacity: 1 }, KLEUR_DUUR / 3);
      // Nav mee; alleen als hij echt van kleur wisselt, zodat tijdlijnen elkaar niet overschrijven. Niet meteen renderen:
      // de beginkleur hoort bij de vorige overgang
      var navNa = blauw.indexOf(to[0]) > -1 ? to[0] : navKleur;
      if (navDelen.length && navNa !== navNu) tl.fromTo(navDelen, { backgroundColor: navNu }, { backgroundColor: navNa, immediateRender: false }, 0);
      navNu = navNa;
      ScrollTrigger.create({ trigger: sec, start: 'top 60%', end: 'max',
        // Meer dan een half scherm voorbij het punt (de pagina laadde daar of het scrollen sprong erover), of de onderrand
        // is al in beeld: meteen de eindstand. Pauzeren, anders speelt een tijdlijn die eerder terugspeelde vanaf het eind verder terug
        onEnter: function (self) {
          if (self.scroll() - self.start > innerHeight / 2 || sec.getBoundingClientRect().bottom <= innerHeight) tl.progress(1).pause(); else tl.play();
        },
        onLeaveBack: function () { tl.reverse(); } });
      // Komt de onderrand in beeld terwijl de tijdlijn nog speelt (snel scrollen), dan meteen de eindstand: anders is er
      // even een naad met de sectie of footer eronder, die geen laag heeft. Geen end 'max': bij de footer ligt 'bottom bottom'
      // soms een pixel voorbij het einde van de pagina, dan komt end voor start en vuurt onEnter al bij het laden
      ScrollTrigger.create({ trigger: sec, start: 'bottom bottom',
        onEnter: function () { if (tl.progress() < 1 && !tl.reversed()) tl.progress(1); } });
    });
  });
})();
