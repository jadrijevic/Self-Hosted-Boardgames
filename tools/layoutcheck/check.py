#!/usr/bin/env python3
"""Layoutkontroll i en riktig webbläsare.

Ritar varje läge från states.js på storbilden, mobilen och värdsidan och mäter:
- storbilden: inget hamnar utanför bilden, inget innehåll är bredare än sin ruta och
  ingen text är mindre än 3,5 % av bildhöjden (i 16:9 och 16:10, och på surfplattor liggande och stående,
  där gränsen följer enheten --u i style.css)
- skyltar och paneler märkta data-solo rymmer sitt innehåll och ligger inte över varandra, ingen text ligger på annan text,
  och inget ord bryts mitt i
- foajén på storbilden och i mobilen: två till sex lag, tom och full, med och utan wifi-kod, i omröstningen, lottningen
  och när spelet är valt, och hur breda koderna blir
- mobilen, värdsidan och startsidan: ingenting sticker ut i sidled
- länkarna på startsidan: storbilden och värdsidan öppnas i egna fönster
- foajén med fingret: välja affisch och antal lag, sätta sig i laget med namn och foto, rösta, räkna och starta
- värdsidans knappar: att ångra kräver två tryck, och ett tryck på något annat avbryter
- alla sidor: typsnittet som följer med appen är laddat, så att måtten gäller på alla skärmar
- nödbromsen i Slutstation hålls in i mobilen, laget väljer biljett och värden stämplar åt laget utan mobil
- fotona till kvällens program: knappen i lobbyn hämtar dem (från ett låtsat Wikimedia Commons), webbläsaren
  gör sex versioner av varje foto och servern sparar dem

Kräver Python med Playwright och en Chrome eller Chromium. Körs från repots rot:

    python3 tools/layoutcheck/check.py

Lägena mäts en skärmstorlek per process, så många åt gången som datorn har kärnor.

Miljövariabler: CHROME (sökväg till webbläsaren), SHOTS (mapp för skärmbilder), PORT.
Ett omprov efter en rättning går fortare med STORLEK (till exempel 820x1180,390x844, eller finger för proven med
riktiga tryck) och LAGEN (ett uttryck som lägenas namn ska matcha, till exempel slutstation|latlinjen). Utan dem
provas allt. LUFT=102 ritar bokstäverna två procent större, så att det som ryms här också ryms i en webbläsare som
ritar texten bredare.
"""
import concurrent.futures
import json
import os
import pathlib
import re
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request
import zlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = os.environ.get("PORT", "8097")
URL = f"http://127.0.0.1:{PORT}"
SHOTS = pathlib.Path(os.environ["SHOTS"]) if os.environ.get("SHOTS") else None
STAGE_SIZES = [(1920, 1080), (1280, 720), (1280, 800), (1180, 820), (1024, 768), (820, 1180), (600, 960)]
TABLETS = STAGE_SIZES[3:]
# Spelen som ännu inte är ritade för surfplattan mäts bara på de breda skärmarna.
NOT_ON_TABLETS = ()
PHONE_SIZES = [(390, 844), (360, 640)]
ONLY = os.environ["STORLEK"].split(",") if os.environ.get("STORLEK") else None
if ONLY:
    STAGE_SIZES, PHONE_SIZES = ([s for s in sizes if f"{s[0]}x{s[1]}" in ONLY] for sizes in (STAGE_SIZES, PHONE_SIZES))

MEASURE = """
(root, big) => {
  const vw = innerWidth, vh = innerHeight;
  // Måtten gäller när allt har landat: rörelser som tar slut hoppar till slutet, och de som aldrig gör det tas bort.
  // Webbläsaren minns ändå hur mycket som stack ut när rörelsen började. Den räknar om det när rutan runt omkring
  // ändras, och därför får den en pixel till och sedan tillbaka.
  const boxes = new Map();
  for (const a of document.getAnimations()) {
    const box = a.effect?.target?.parentElement;
    if (box) boxes.set(box, box.style.paddingBottom);
    try { a.finish(); } catch { a.cancel(); }
  }
  for (const box of boxes.keys()) box.style.paddingBottom = `${parseFloat(getComputedStyle(box).paddingBottom) + 1}px`;
  root.getBoundingClientRect();
  for (const [box, was] of boxes) box.style.paddingBottom = was;
  // Minsta text räknas i storbildens enhet --u: 1 % av höjden på en bred skärm, mindre på en surfplatta (style.css).
  const unit = vh > vw ? Math.min(0.0072 * vh, 0.011 * vw) : Math.min(0.01 * vh, 0.00625 * vw);
  const min = 3.5 * unit - 0.01;
  const bad = new Set();
  let margin = Infinity;
  // Är det bara något märkt som gör rutan bredare, som de som springer ut ur bilden i Grottan, är rutan hel ändå.
  const allowed = (el, edge) => {
    const out = [...el.querySelectorAll('*')].filter((c) => !c.ownerSVGElement && c.getBoundingClientRect().right > edge);
    return out.length > 0 && out.every((c) => c.closest('[data-clip], [data-bred]'));
  };
  for (const el of root.querySelectorAll('*')) {
    // Det som ligger inuti en SVG (kartor, fönster) klipps av bilden själv och mäts inte för sig.
    if (el.ownerSVGElement) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || (r.width <= 1 && r.height <= 1)) continue; // det sista: filväljaren som göms bakom sin knapp
    const name = '.' + String(el.getAttribute('class') || el.tagName).trim().split(' ').join('.');
    // Lapparna i resväskan (data-bred) är med flit bredare än sin plats. De får ändå inte täcka varandra.
    // En ruta märkt data-clip klipper sitt innehåll (landskapet i Slutstation, där lagren är bredare
    // än bilden och glider förbi). Rutan själv ska rymmas. Det som ligger i den mäts bara på textens storlek.
    const clip = el.closest('[data-clip]');
    const inside = el.parentElement?.closest('[data-clip]');
    if (!inside && (r.left < -0.5 || r.right > vw + 0.5)) bad.add(name + ': sticker ut i sidled');
    if (!clip && !el.closest('[data-bred]') && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline' && !allowed(el, r.right + 1)) bad.add(name + ': innehållet är bredare än rutan');
    if (!big) continue;
    if (!inside) {
      margin = Math.min(margin, r.top, vh - r.bottom);
      if (r.top < -0.5 || r.bottom > vh + 0.5) bad.add(name + ': utanför bilden i höjdled');
    }
    // Titeln på en affisch hör till bilden (data-bild): på de små affischerna känns den igen, den behöver inte läsas.
    const text = !el.closest('[data-bild]') && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    // Värdens egna knappar på storbilden får vara mindre.
    if (text && !el.classList.contains('ctl') && parseFloat(getComputedStyle(el).fontSize) < min) bad.add(name + ': text under 3,5 % av bildhöjden');
  }
  // Rutor märkta data-solo är skyltar och paneler som ska kunna läsas hela. De får inte ligga över varandra.
  // En ruta utan egen bakgrund och kant är bara en plats. Då är det sakerna i den som räknas, var för sig: bilder,
  // knappar och själva raderna i en text. Prydnader (aria-hidden) räknas inte.
  const panel = (el) => { const c = getComputedStyle(el); return c.backgroundImage !== 'none' || !/, 0[)]$/.test(c.backgroundColor) || parseFloat(c.borderTopWidth) > 0; };
  const paints = (el) => el.ownerSVGElement || ['IMG', 'svg', 'CANVAS', 'VIDEO'].includes(el.tagName) || panel(el);
  const words = (el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => { const range = document.createRange(); range.selectNodeContents(n); return [...range.getClientRects()]; });
  const parts = (el) => (getComputedStyle(el).visibility === 'hidden' || el.getAttribute('aria-hidden') === 'true' ? [] : paints(el) ? [el.getBoundingClientRect()] : [...words(el), ...[...el.children].flatMap(parts)]);
  const solo = [...root.querySelectorAll('[data-solo]')].map((el) => [el, parts(el).filter((r) => r.width && r.height)]).filter(([, r]) => r.length);
  const label = (el) => '.' + String(el.getAttribute('class') || el.tagName).trim().split(' ')[0];
  for (let i = 0; i < solo.length; i++) {
    for (let j = i + 1; j < solo.length; j++) {
      const [a, as] = solo[i], [b, bs] = solo[j];
      if (as.some((ra) => bs.some((rb) => Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) > 1 && Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top) > 1))) bad.add(`${label(a)} och ${label(b)} ligger över varandra`);
    }
  }
  // Det som hör till en sådan ruta ska också rymmas i den på höjden. Det som är placerat för sig (stämplar, märken) räknas inte.
  // Rutor som bara är en plats får svämma över så länge inget annat täcks.
  if (big) for (const [box, [rb]] of solo.filter(([el]) => panel(el))) for (const el of box.querySelectorAll('*')) {
    if (el.ownerSVGElement || el.closest('[data-clip]')) continue;
    let own = false;
    for (let e = el; e !== box; e = e.parentElement) if (['absolute', 'fixed'].includes(getComputedStyle(e).position)) { own = true; break; }
    const r = el.getBoundingClientRect();
    if (!own && r.width && r.height && (r.bottom > rb.bottom + 2 || r.top < rb.top - 2)) { bad.add(`${label(el)} sticker ut ur ${label(box)} på höjden`); break; }
  }
  const fast = (el) => { for (let e = el; e; e = e.parentElement) if (['sticky', 'fixed'].includes(getComputedStyle(e).position)) return true; return false; };
  // En knapp som syns ska gå att trycka på. Inget får ligga framför mitten av den, inte heller något genomskinligt.
  for (const b of root.querySelectorAll('button, [data-stage]')) {
    const r = b.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (!r.width || !r.height || x < 0 || y < 0 || x >= vw || y >= vh || getComputedStyle(b).visibility === 'hidden') continue;
    const top = document.elementFromPoint(x, y);
    if (!big && fast(top)) continue; // på en sida som rullar går det att rulla fram knappen
    if (top && !b.contains(top)) bad.add(`${label(b)} (${b.textContent.trim().slice(0, 20)}): ${label(top)} ligger framför knappen`);
  }
  // Text på storbilden ska gå att läsa hela. Varje rad provas på fem ställen, upptill, i mitten och nedtill på bokstäverna,
  // och inget annat får ligga framför två av dem på samma höjd.
  // data-over är en ruta som med flit läggs över resten när det andra har lästs, som tågracet i Slutstation. Med värdet
  // utanfor får den täcka allt utom det som står i samma ruta som den själv.
  const lies = (top, el) => { const o = top.closest('[data-over]'); return Boolean(o) && !(o.dataset.over === 'utanfor' && o.parentElement.contains(el)); };
  const seen = (el) => { let o = 1; for (let e = el; e && o > 0.2; e = e.parentElement) o *= getComputedStyle(e).opacity; return o > 0.2; };
  for (const el of big ? root.querySelectorAll('*') : []) {
    if (el.ownerSVGElement || el.closest('[aria-hidden=true], [data-clip]') || getComputedStyle(el).pointerEvents === 'none' || !seen(el)) continue;
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width < 4 || r.height < 4 || r.top < 0 || r.bottom > vh || r.left < 0 || r.right > vw) continue;
        const over = [0.3, 0.5, 0.7].map((h) => [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => {
          const [x, y] = [r.left + r.width * k, r.top + r.height * h];
          const top = document.elementFromPoint(x, y);
          if (!top || el.contains(top) || top.contains(el) || !seen(top) || !paints(top) || lies(top, el)) return null;
          // Stora siffror tar emot tryck en bit utanför sin egen ruta. Där finns inget att se.
          const t = top.getBoundingClientRect();
          return x < t.left || x > t.right || y < t.top || y > t.bottom ? null : top;
        }).filter(Boolean)).sort((a, b) => b.length - a.length)[0];
        if (over.length > 1) bad.add(`${label(el)} (${n.textContent.trim().slice(0, 20)}): ${label(over[0])} ligger framför texten`);
      }
    }
  }
  // Ett ansikte på storbilden får inte gömmas bakom en ruta. En bild räknas bara om den ligger i en: hjälmen i Grottan är
  // genomskinlig nedtill.
  const cover = (top, el) => { for (let e = top; e && !e.contains(el); e = e.parentElement) if (panel(e)) return e; return null; };
  for (const el of big ? root.querySelectorAll('.ans') : []) {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || el.closest('[aria-hidden=true], [data-over]') || r.top < 0 || r.bottom > vh || r.left < 0 || r.right > vw || !seen(el)) continue;
    const over = [0.25, 0.5, 0.75].flatMap((h) => [0.2, 0.5, 0.8].map((k) => {
      const top = document.elementFromPoint(r.left + r.width * k, r.top + r.height * h);
      return !top || el.contains(top) || !seen(top) || top.closest('.ans, [aria-hidden=true]') || lies(top, el) ? null : cover(top, el);
    })).filter(Boolean);
    if (over.length > 3) bad.add(`${label(el)} i ${label(el.parentElement)}: ${label(over[0])} ligger framför ansiktet`);
  }
  // Ett ord får inte brytas mitt i utan bindestreck, som när ett lagnamn har fått för lite plats bredvid sin poäng.
  for (const el of root.querySelectorAll('*')) {
    if (el.ownerSVGElement || el.closest('[aria-hidden=true], [data-clip]')) continue;
    const c = getComputedStyle(el);
    if ((c.overflowWrap === 'normal' && c.wordBreak === 'normal') || c.hyphens === 'auto' || c.visibility === 'hidden') continue;
    for (const n of el.childNodes) {
      if (n.nodeType !== 3) continue;
      for (const m of n.textContent.matchAll(/[\\p{L}\\p{N}]{2,}/gu)) {
        if (/[@_./]/.test(n.textContent.slice(m.index - 1, m.index + m[0].length + 1).trim().replace(/[.]$/, ''))) continue; // en adress eller ett användarnamn
        const range = document.createRange();
        range.setStart(n, m.index);
        range.setEnd(n, m.index + m[0].length);
        const rows = [...range.getClientRects()].filter((r) => r.width > 1);
        if (rows.some((r) => r.top > rows[0].top + rows[0].height / 2)) bad.add(`${label(el)}: ordet ${m[0].slice(0, 24)} bryts mitt i`);
      }
    }
  }
  // Text får inte ligga på annan text. Varje rad blir en ruta lika hög som bokstäverna, vriden som texten är vriden,
  // och prövas mot alla andra rader i ett rutnät av punkter.
  const lines = [];
  for (const el of root.querySelectorAll('*')) {
    if (el.ownerSVGElement || el.closest('[aria-hidden=true], [data-clip], [data-over]') || !seen(el) || getComputedStyle(el).visibility === 'hidden' || el.checkVisibility?.() === false) continue;
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      let turn = 0;
      for (let e = el; e && e !== root; e = e.parentElement) { const t = getComputedStyle(e).transform; if (t !== 'none') { const m = new DOMMatrix(t); turn += Math.atan2(m.b, m.a); } }
      const [sin, cos] = [Math.abs(Math.sin(turn)), Math.cos(turn)];
      const range = document.createRange();
      range.selectNodeContents(n);
      // Text som en ruta klipper eller rullar syns bara innanför rutan.
      const frames = [];
      for (let e = el; e && e !== root; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') frames.push(e.getBoundingClientRect());
      for (const whole of range.getClientRects()) {
        const [left, right] = [Math.max(whole.left, ...frames.map((f) => f.left)), Math.min(whole.right, ...frames.map((f) => f.right))];
        const [top, bottom] = [Math.max(whole.top, ...frames.map((f) => f.top)), Math.min(whole.bottom, ...frames.map((f) => f.bottom))];
        const r = { left, top, width: right - left, height: bottom - top };
        if (r.width < 4 || r.height < 4) continue;
        const det = cos * cos - sin * sin;
        lines.push({ el, n, turn, x: r.left + r.width / 2, y: r.top + r.height / 2, w: (r.width * cos - r.height * sin) / det, h: 0.58 * (r.height * cos - r.width * sin) / det });
      }
    }
  }
  const hit = (a, b) => {
    let hits = 0;
    for (const u of [-0.48, -0.32, -0.16, 0, 0.16, 0.32, 0.48]) for (const v of [-0.5, 0, 0.5]) {
      const [x, y] = [a.x + u * a.w * Math.cos(a.turn) - v * a.h * Math.sin(a.turn) - b.x, a.y + u * a.w * Math.sin(a.turn) + v * a.h * Math.cos(a.turn) - b.y];
      const [p, q] = [x * Math.cos(b.turn) + y * Math.sin(b.turn), y * Math.cos(b.turn) - x * Math.sin(b.turn)];
      if (Math.abs(p) < b.w / 2 - 1 && Math.abs(q) < b.h / 2 - 1) hits++;
    }
    return hits;
  };
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const [a, b] = [lines[i], lines[j]];
    if (a.el.parentElement === b.el.parentElement && a.n.length + b.n.length === 2) continue; // bokstäverna i en titel får gå omlott
    if (a.n === b.n || a.el.contains(b.el) || b.el.contains(a.el) || (!big && fast(a.el) !== fast(b.el))) continue; // i mobilen rullar texten fram under knapparna
    if (hit(a, b) || hit(b, a)) bad.add(`${label(a.el)} (${a.n.textContent.trim().slice(0, 20)}) ligger på texten i ${label(b.el)} (${b.n.textContent.trim().slice(0, 20)})`);
  }
  // Kartor: namn, målpunkt och lagens nålar ska synas hela. Kartan klipper det som hamnar utanför dess ruta,
  // och rutans form ändras med antalet lag och med skärmen. På kartan som laget pekar på räcker det att
  // nålens spets syns: den står där laget tryckte, också vid kartans kant.
  for (const map of root.querySelectorAll('svg.tg-over')) {
    const m = map.getBoundingClientRect();
    if (!m.width || !m.height) continue;
    const out = (r) => r.left < m.left - 0.5 || r.right > m.right + 0.5 || r.top < m.top - 0.5 || r.bottom > m.bottom + 0.5;
    const whole = (el) => out(el.getBoundingClientRect());
    const tip = (el) => { const r = el.getBoundingClientRect(); const x = (r.left + r.right) / 2; return out({ left: x, right: x, top: r.bottom, bottom: r.bottom }); };
    if ([...map.querySelectorAll('text')].some(whole)) bad.add('kartan: ett namn sticker ut ur kartan');
    const names = [...map.querySelectorAll('text')].map((el) => el.getBoundingClientRect());
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
      const [ra, rb] = [names[i], names[j]];
      if (Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) > 1 && Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top) > 1) bad.add('kartan: två namn ligger över varandra');
    }
    if ([...map.querySelectorAll('.tg-malet')].some(whole)) bad.add('kartan: resmålets punkt sticker ut ur kartan');
    if ([...map.querySelectorAll('.tg-nal')].some(map.dataset.tap ? tip : whole)) bad.add('kartan: en nål sticker ut ur kartan');
  }
  // Måtten gäller bara om sidan ritas med typsnittet som följer med appen, inte med ett som råkar finnas här.
  const own = [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Syna' && f.status === 'loaded');
  if (!own || !getComputedStyle(document.body).fontFamily.startsWith('Syna')) bad.add('typsnittet som följer med appen är inte laddat');
  return { bad: [...bad], margin: big ? Math.round((margin / vh) * 1000) / 10 : null, height: document.documentElement.scrollHeight };
}
"""

STAGE = """
async ({ state, now }) => {
  const m = await (await import('/common.js')).loadGame(state.game);
  document.body.dataset.spel = state.game;
  document.body.classList.add('ingame');
  const game = document.getElementById('game');
  game.hidden = false;
  document.getElementById('lobby').innerHTML = '';
  game.innerHTML = ''; // vyn hoppar annars över tunga bilder som redan står på sidan
  game.innerHTML = m.stage(state, now);
  game.querySelectorAll('[data-ends]').forEach((el) => el.removeAttribute('data-ends'));
  // När spelet är slut ligger raden med frågan och knapparna längst ner, och spelets slutbild ska rymmas ovanför.
  const slut = document.getElementById('slut');
  slut.innerHTML = (await import('/slut.js')).slutrad(state);
  document.body.classList.toggle('slut', Boolean(state.fun));
  await document.fonts.ready;
  return (%s)(state.fun ? document.body : game, true);
}
""" % MEASURE

PHONE = """
async ({ state, now, host }) => {
  const m = await (await import('/common.js')).loadGame(state.game);
  document.body.dataset.spel = state.game;
  document.body.classList.toggle('ingame', !host);
  document.body.classList.remove('foaje');
  const app = document.getElementById('app');
  app.innerHTML = '';
  app.innerHTML = host
    ? '<h1>Värd</h1>' + m.admin(state, now, false)
    : m.player(state, now) + (await import('/lamna.js')).lamna(state, Boolean(state.leaving)) + (await import('/slut.js')).slutfraga(state);
  app.querySelectorAll('[data-ends]').forEach((el) => el.removeAttribute('data-ends'));
  await document.fonts.ready;
  return (%s)(app, false);
}
""" % MEASURE

FOYER = """
async ({ state, now, net }) => {
  const { foaje } = await import('/foaje.js');
  const lobby = document.getElementById('lobby');
  document.body.classList.remove('ingame', 'slut');
  document.getElementById('game').hidden = true;
  document.getElementById('slut').innerHTML = '';
  lobby.innerHTML = foaje(state, now, net);
  lobby.querySelectorAll('[data-ends]').forEach((el) => el.removeAttribute('data-ends'));
  await document.fonts.ready;
  const res = (%s)(lobby, true);
  // Kodernas bredd avgör hur långt ifrån de går att skanna.
  res.codes = [...lobby.querySelectorAll('.fo-kod img')].map((i) => Math.round((i.offsetWidth / innerWidth) * 1000) / 10);
  return res;
}
""" % MEASURE

FOYER_PHONE = """
async ({ state, now }) => {
  const { foajeMobil, valjLag } = await import('/sallskap.js');
  const app = document.getElementById('app');
  document.body.classList.remove('ingame');
  document.body.classList.add('foaje');
  app.innerHTML = state.me.role ? foajeMobil(state, now) : valjLag(state);
  app.querySelectorAll('[data-ends]').forEach((el) => el.removeAttribute('data-ends'));
  await document.fonts.ready;
  return (%s)(app, false);
}
""" % MEASURE

PAGE = "() => (%s)(document.body, false)" % MEASURE

# Fotot som servern annars hämtar ur Kiwix: en bild med fotots mått, så att vykortet och fönstret mäts med en bild i.
PHOTO = ('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="427" viewBox="0 0 640 427">'
         '<rect width="640" height="427" fill="#4A7A9C"/><circle cx="480" cy="110" r="60" fill="#F3D27A"/>'
         '<path d="M0 330 L160 210 L300 300 L450 180 L640 320 V427 H0Z" fill="#2E4E3A"/></svg>')

# Ett stående foto ur familjens album (Låtlinjen med foton).
PORTRAIT = ('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640" viewBox="0 0 480 640">'
            '<rect width="480" height="640" fill="#7A5C9C"/><circle cx="240" cy="230" r="110" fill="#F3D2B0"/></svg>')

# Ett foto som det kommer från Wikimedia Commons, som PNG: en toning i färg, bredare än 16:10 så att det beskärs.
def png(w, h):
    rows = b"".join(b"\x00" + b"".join(bytes((x * 255 // w, y * 255 // h, 140)) for x in range(w)) for y in range(h))
    chunk = lambda kind, body: struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")


# Bredd och höjd ur en JPEG-fil, eller None om det inte är en.
def jpeg_size(body):
    if body[:3] != b"\xff\xd8\xff":
        return None
    i = 2
    while i + 9 < len(body):
        if body[i] != 0xFF:
            return None
        kind, size = body[i + 1], struct.unpack(">H", body[i + 2:i + 4])[0]
        if kind in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack(">HH", body[i + 5:i + 9])
            return w, h
        i += 2 + size
    return None


# Ett nätnamn på 32 tecken, det längsta som finns, och ett långt lösenord: den tätaste koden och den längsta texten.
WIFI = {"WIFI_SSID": "Gästnätet på övervåningen jul 26", "WIFI_PASSWORD": "ett-langt-losenord-for-provet-0123456789"}


# LUFT=102 ritar alla bokstäver två procent större. Webbläsare och plattor ritar text olika brett: det som bara nätt och
# jämnt får plats här får det inte överallt.
def roomy(route):
    sheet = (ROOT / "public" / route.request.url.split("/")[-1].split("?")[0]).read_text()
    route.fulfill(content_type="text/css", body=re.sub(r"@font-face\s*{", f"@font-face{{size-adjust:{os.environ['LUFT']}%;", sheet))


# Medan lägena mäts ritar bara kontrollen i sidan. Servern skickar ett nytt läge varje gång någon annan sida ansluter,
# och sidans eget skript hann ibland byta vy mellan ritningen och måttet.
SOCKETS = "window.sockets = []; window.WebSocket = class extends WebSocket { constructor(url) { super(url); window.sockets.push(this); } };"
SILENCE = "() => { for (const s of window.sockets) s.onmessage = s.onclose = null; }"


# Öppnar en sida mot servern. Den har ett gästnät inställt; med wifi=False får sidan svaret att inget är inställt.
def opener(browser, errors):
    def open_page(path, w, h, wait, wifi=True):
        page = browser.new_context(viewport={"width": w, "height": h}).new_page()
        page.on("pageerror", lambda e: errors.append(f"{path}: {e}"))
        page.add_init_script(SOCKETS)
        if os.environ.get("LUFT"):
            page.route("**/*.css", roomy)
        if not wifi:
            page.route("**/wifi", lambda route: route.fulfill(json={"ssid": None}))
        page.route("**/ansikte/*", lambda route: route.fulfill(content_type="image/svg+xml", body=PORTRAIT) if route.request.method == "GET" and "v=1" in route.request.url[-4:] else route.continue_())
        page.route("**/bild/nu*", lambda route: route.fulfill(content_type="image/svg+xml", body=PHOTO))
        page.route("**/foto/nu/*", lambda route: route.fulfill(content_type="image/svg+xml", body=PHOTO))
        page.route("**/fotolinjen/*", lambda route: route.fulfill(content_type="image/svg+xml", body=PORTRAIT if "/hog" in route.request.url else PHOTO))
        page.goto(URL + path)
        page.wait_for_selector(wait)
        page.wait_for_function("[...document.images].filter((i) => i.getAttribute('src')).every((i) => i.complete && i.naturalWidth)")
        page.wait_for_timeout(300)
        return page
    return open_page


# En del av kontrollen: alla lägen i en skärmstorlek, på storbilden eller på mobilen och värdsidan.
# Omritningen (paint i kit.js): det som står kvar får inte flyttas, för det som flyttas börjar om sin rörelse.
# Varje rad är sidan före, sidan efter och vad som får flyttas. Stora bokstäver har nyckel, i saknar.
REDRAW = """async (cases) => {
  const { paint } = await import('/kit.js');
  const draw = (s) => [...s].map((c) => (c === ' ' ? '\\n    ' : c === 'i' ? '<i></i>' : `<p data-k="${c}">${c}</p>`)).join('');
  const root = document.body.appendChild(document.createElement('div'));
  const wrong = [];
  for (const [before, after, moves] of cases) {
    root.innerHTML = '';
    paint(root, draw(before));
    const seen = new MutationObserver(() => {});
    seen.observe(root, { childList: true });
    paint(root, draw(after));
    const moved = seen.takeRecords().flatMap((r) => [...r.removedNodes]).filter((n) => n.isConnected && n.dataset?.k).map((n) => n.dataset.k).join('');
    seen.disconnect();
    if (root.innerHTML !== draw(after)) wrong.push(`${before} till ${after}: blev ${root.textContent.trim()}`);
    if (moved !== moves) wrong.push(`${before} till ${after}: ${moved || 'inget'} flyttades`);
  }
  root.remove();
  return wrong;
}"""
# Byter en surfplatta spel gäller bara det nya spelets stilmall, också när två hämtas samtidigt.
SHEETS = """async () => {
  const { loadGame } = await import('/common.js');
  const on = () => [...document.querySelectorAll('link[rel=stylesheet]')].filter((l) => l.media !== 'not all').map((l) => l.href.split('/').pop().split('.')[0]).filter((n) => !['style', 'foaje'].includes(n)).join(' ');
  const seen = [];
  for (const id of ['slutstation', 'rummet', 'slutstation']) { await loadGame(id); seen.push(on()); }
  await Promise.all(['kludd', 'syna'].map(loadGame));
  return [...seen, on()];
}"""
REDRAWS = [["ABC", "BC", ""], ["ABC", "AC", ""], ["ABC", "XABC", ""], ["ABC", "AXC", ""], ["A B C", " B C", ""], ["A B C D", "A  C D", ""],
           ["A BiC", "A C", ""], ["iAB", "AB", ""], ["AB", "iAB", ""], ["ABC", "BAC", "B"], ["ABCD", "XBYD", ""], ["A B", "C D", ""]]


def told(case, bad):
    """Felen i ett läge. Texter ur kvällens program skrivs inte ut: värden ska kunna läsa en logg utan att få veta resmålen."""
    return [re.sub(r"\(.*?\)(?=:| ligger|$)", "(dold text)", b) for b in bad] if "program" in case["name"] else bad


def part(kind, w, h, statefile):
    data = json.loads(pathlib.Path(statefile).read_text())
    cases, foyers = data["cases"], data["foajeer"]
    size, failures, tightest, tall, errors = f"{w}x{h}", [], {}, {}, []
    lobby, codes = {}, {}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--no-sandbox"])
        open_page = opener(browser, errors)
        if kind == "stage":
            page = open_page("/scen", w, h, "#lobby .fo", False)
            page.evaluate("document.getElementById('borja').style.display = 'none'")
            page.evaluate(SILENCE)
            for c in foyers:
                # Med wifi-kod, det vanliga fallet, och utan. Nätets namn är så långt som det får vara.
                for ssid in (WIFI["WIFI_SSID"], None):
                    label = f"{c['name']}{' med wifi-kod' if ssid else ''}"
                    res = page.evaluate(FOYER, {"state": c["stage"], "now": c["now"], "net": {"url": "syna.example-hemma.ts.net", "ssid": ssid, **c.get("net", {})}})
                    failures += [f"storbild {size}, {label}: {b}" for b in res["bad"]]
                    lobby[bool(ssid)] = min(res["margin"], lobby.get(bool(ssid), 100))
                    codes[f"{len(c['stage']['teams'])}{'w' if ssid else ''}"] = res["codes"]
                    if len(res["codes"]) != (2 if ssid else 1):
                        failures.append(f"storbild {size}, {label}: {len(res['codes'])} koder visas")
                    if SHOTS:
                        page.screenshot(path=str(SHOTS / f"scen-{label.replace(' ', '-')}-{size}.png"))
            for c in cases:
                if (w, h) in TABLETS and c["stage"]["game"] in NOT_ON_TABLETS:
                    continue
                res = page.evaluate(STAGE, {"state": c["stage"], "now": c["now"]})
                failures += [f"storbild {size}, {c['name']}: {b}" for b in told(c, res["bad"])]
                if size not in tightest or res["margin"] < tightest[size][1]:
                    tightest[size] = (c["name"], res["margin"])
                if SHOTS and w == 1920:
                    page.screenshot(path=str(SHOTS / f"scen-{c['name']}.png"))
        else:
            page = open_page("/", w, h, "button.big")
            host = open_page("/admin", w, h, "#pinform")
            page.evaluate(SILENCE)
            host.evaluate(SILENCE)
            for c in foyers:
                for role, state in c["phones"].items():
                    failures += [f"mobil {role} {size}, {c['name']}: {b}" for b in page.evaluate(FOYER_PHONE, {"state": state, "now": c["now"]})["bad"]]
            for c in cases:
                views = [(f"mobil {role}", page, s, False) for role, s in c["phones"].items()] + [("värd", host, c["admin"], True)]
                for label, pg, state, is_host in views:
                    res = pg.evaluate(PHONE, {"state": state, "now": c["now"], "host": is_host})
                    failures += [f"{label} {size}, {c['name']}: {b}" for b in told(c, res["bad"])]
                    if not is_host and res["height"] > h and res["height"] > tall.get(label, ("", 0))[1]:
                        tall[label] = (c["name"], res["height"])
                    if SHOTS and w == 390:
                        pg.screenshot(path=str(SHOTS / f"{label.replace(' ', '-')}-{c['name']}.png"), full_page=True)
        browser.close()
    failures += [f"fel i sidan: {e}" for e in errors]
    print(json.dumps({"failures": failures, "lobby": [lobby.get(True), lobby.get(False)], "codes": codes, "tightest": tightest, "tall": [[size, label, name, height] for label, (name, height) in tall.items()]}))


def swipe(page, points):
    """Ett riktigt finger som dras genom punkterna och lyfts i farten."""
    finger = page.context.new_cdp_session(page)
    for k, (x, y) in enumerate(points):
        finger.send("Input.dispatchTouchEvent", {"type": "touchMove" if k else "touchStart", "touchPoints": [{"x": x, "y": y}]})
    finger.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


def tap(page, sel):
    """Trycker som en människa: först när knappen har stått framme så länge att den går att se (public/vakt.js)."""
    page.wait_for_selector(sel)
    page.wait_for_timeout(350)
    page.tap(sel)


def fingers(browser, open_page, errors, tmp, data):
    """Sidorna som de är, med riktiga tryck: foajén, startsidan, värdens knappar och spelen med fingret. Ger felen."""
    failures = []
    # Foajén med fingret, på en liggande surfplatta och två mobiler.
    def touch(path, w, h):
        page = browser.new_context(viewport={"width": w, "height": h}, has_touch=True, reduced_motion="reduce").new_page()
        page.on("pageerror", lambda e: errors.append(f"{path} (foajén): {e}"))
        page.goto(URL + path)
        return page

    table = touch("/scen", 1180, 820)
    table.tap("#borja")
    for n in (5, 4, 3, 2):
        tap(table, "[data-rum=setTeamCount] >> nth=0")
        table.wait_for_selector(f".fo.lag{n}")
    tap(table, ".fo-tumme[data-game=kludd]")
    table.wait_for_selector(".fo-nu .aff-kludd")
    if table.is_enabled("[data-rum=start]"):
        failures.append("surfplattan: spelet går att starta fast ingen mobil är med")
    phones = [touch("/", 390, 844) for _ in range(2)]
    measure = lambda page, label: failures.extend(f"mobil 390x844, {label}: {b}" for b in page.evaluate(PAGE)["bad"])
    phones[0].wait_for_selector("button.big")
    measure(phones[0], "valet av lag")
    for phone, team in zip(phones, ("rod", "bla")):
        tap(phone, f"button[data-role=team][data-team={team}]")
        phone.wait_for_selector("text=Vem är du?")  # mobilen frågar direkt, utan att någon letar efter det
    first = phones[0]
    measure(first, "vem är du")
    tap(phones[1], "text=Hoppa över")
    phones[1].wait_for_selector(".mf-blad", state="detached")
    tap(phones[1], "[data-do=mf-ny]")
    phones[1].wait_for_selector(".mf-blad")
    tap(phones[1], "[data-do=mf-stang] >> nth=-1")
    first.fill("#mf-namn", "Maja")
    tap(first, ".mf-blad .mf-knapp >> nth=0")
    first.wait_for_selector(".mf-blad.person")
    measure(first, "en person i laget")
    first.set_input_files("input[data-foto] >> nth=1", files=[{"name": "ansikte.png", "mimeType": "image/png", "buffer": png(400, 300)}])
    first.wait_for_selector(".mf-blad.person img.foto")
    faces = list(pathlib.Path(tmp, "ansikten").glob("*.jpg"))
    if len(faces) != 1 or jpeg_size(faces[0].read_bytes()) != (256, 256):
        failures.append(f"servern har sparat ansiktet som {[(f.name, jpeg_size(f.read_bytes())) for f in faces]}")
    tap(first, ".mf-blad.person .mf-falt .mf-knapp")
    table.wait_for_selector(".fo-lagkort.med img.foto")
    if "Maja" not in table.inner_text(".fo-lagkort.med >> nth=0"):
        failures.append(f"surfplattan: laget visas som {table.inner_text('.fo-lagkort.med >> nth=0')!r}")
    for phone, game in zip(phones, ("rummet", "slutstation")):
        tap(phone, f"[data-do=vote][data-game={game}]")
        phone.wait_for_selector(f".mitt[data-game={game}]")
    measure(first, "omröstningen")
    table.wait_for_function("document.querySelectorAll('.fo-roster').length === 2")
    if table.query_selector("[data-rum=start]"):
        failures.append("surfplattan: det går att starta ett spel som ingen har röstat på, utan att rösterna räknas")
    tap(table, "[data-rum=voteClose]")
    table.wait_for_selector(".fo.lottas", timeout=20000)
    measure(first, "lottningen")
    table.wait_for_function("!document.querySelector('.fo.lottas') && /Ni har valt/.test(document.querySelector('.fo-rubrik').innerText)", timeout=10000)
    chosen = table.get_attribute(".fo-tumme.vald", "data-game")
    if chosen not in ("rummet", "slutstation"):
        failures.append(f"surfplattan: lotten föll på {chosen}")
    tap(table, "[data-rum=start]")
    table.wait_for_selector(".stage.ingame")
    first.wait_for_selector(".player.ingame")
    host = open_page("/admin", 390, 844, "#pinform")
    host.fill("#pinform input", "1234")
    host.click("#pinform button")
    host.click("button[data-do=endGame]")
    host.click("button[data-do=endGame]")
    first.wait_for_selector(".mf-ruta")
    for phone in phones:  # resten av kontrollen spelar utan mobiler
        tap(phone, "button[data-do=leave]")
        phone.wait_for_selector("button.big")
    host.click("button[data-do=setGame][data-game=syna]")
    host.wait_for_selector("button.game.on[data-game=syna]")
    for page in [table, host, *phones]:
        page.context.close()

    # Länkarna som gör att bara startsidans adress behöver kommas ihåg.
    for path, link, target in (("/start", "a[href='/admin']", "/admin"), ("/start", "a[href='/scen']", "/scen")):
        page = open_page(path, 1280, 720, link)
        with page.expect_popup() as opened:
            page.click(link)
        if not opened.value.url.endswith(target):
            failures.append(f"länken {link} på {path} öppnade {opened.value.url}")
        page.context.close()

    for w, h in PHONE_SIZES + [(1280, 720)]:
        for label, wifi in (("startsidan med gästnät", True), ("startsidan", False)):
            page = open_page("/start", w, h, "#wifistep:not([hidden])" if wifi else "h1", wifi)
            failures += [f"{label} {w}x{h}: {b}" for b in page.evaluate(PAGE)["bad"]]
            if SHOTS and w != 360:
                page.screenshot(path=str(SHOTS / f"{label.replace(' ', '-')}-{w}x{h}.png"), full_page=True)
            page.context.close()

    page = open_page("/start", 1280, 720, "h1", False)
    failures += [f"omritningen, {b}" for b in page.evaluate(REDRAW, REDRAWS)]
    if (sheets := page.evaluate(SHEETS)) != ["slutstation", "rummet", "slutstation", "syna"]:
        failures.append(f"stilmallarna: fel spels regler gäller efter ett byte av spel ({sheets})")
    page.context.close()

    # Sist, eftersom det startar spel.
    host = open_page("/admin", 390, 844, "#pinform")
    host.fill("#pinform input", "1234")
    host.click("#pinform button")

    # Fotona till kvällens program i Slutstation: knappen i lobbyn hämtar dem från Wikimedia Commons (här
    # ett låtsat), webbläsaren gör sex versioner av varje foto och servern sparar dem.
    # Det första fotot är ett panorama, 2,5 gånger så brett som högt: i bredden 1920 blir det för lågt, så
    # webbläsaren ska fråga en gång till efter den större versionen. De andra tre är vanliga foton.
    cors = {"access-control-allow-origin": "*"}
    meta = {"Artist": {"value": "<a href='//commons.wikimedia.org/wiki/User:A'>Astrid Andersson</a>"}, "LicenseShortName": {"value": "CC BY-SA 4.0"}}
    asked = []

    def commons(route):
        url = route.request.url
        asked.append(url)
        big = "iiurlwidth=3840" in url
        wide = url.split("titles=")[1] == asked[0].split("titles=")[1]
        # Adresserna ser ut som Commons egna: en annan värd än API:et, och en fråga efter filnamnet.
        thumb = lambda name, w: f"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/{name}.jpg/{w}px-{name}.jpg?utm_source=commons.wikimedia.org&utm_content=thumbnail"
        info = ({"width": 6000, "height": 2400, "thumbwidth": 3840 if big else 1920, "thumbheight": 1536 if big else 768, "thumburl": thumb("stor" if big else "panorama", 3840 if big else 1920)} if wide
                else {"width": 4000, "height": 3000, "thumbwidth": 1920, "thumbheight": 1440, "thumburl": thumb("vanlig", 1920)})
        route.fulfill(json={"query": {"pages": {"1": {"imageinfo": [{**info, "extmetadata": meta}]}}}}, headers=cors)

    pictures = {"panorama": png(960, 384), "stor": png(1920, 768), "vanlig": png(960, 720)}
    fetched = []

    def upload(route):
        name = route.request.url.split("px-")[1].split(".")[0]
        fetched.append(name)
        route.fulfill(content_type="image/png", body=pictures[name], headers=cors)

    host.route("https://commons.wikimedia.org/w/api.php*", commons)
    host.route("https://thumb.wikimedia.org/**", upload)
    host.click("button[data-do=setGame][data-game=slutstation]")
    host.wait_for_selector("button.game.on[data-game=slutstation]")
    host.click("button[data-do=setProgram][data-id=jul2026]")
    host.wait_for_selector("[data-ui=foton]")
    if "0 av 4 foton finns" not in host.inner_text("#tg-fotolage"):
        failures.append(f"värdsidan: lobbyn säger {host.inner_text('#tg-fotolage')!r} innan något foto är hämtat")
    failures += [f"värdsidan i Slutstations lobby: {b}" for b in host.evaluate(PAGE)["bad"]]
    host.click("[data-ui=foton]")
    try:
        host.wait_for_function("document.querySelector('#tg-fotolage')?.textContent.startsWith('Alla 4 foton')", timeout=30000)
    except Exception:
        failures.append(f"fotona hämtades inte: {host.inner_text('#tg-fotolage')!r}")
    if len(asked) != 5 or fetched != ["stor", "vanlig", "vanlig", "vanlig"]:
        failures.append(f"Commons fick {len(asked)} frågor om fyra foton och lämnade ut {fetched}: panoramat ska hämtas i den större bredden")
    host.wait_for_timeout(600)  # läget sparas strax efter den sista uppladdningen
    for n in range(1, 5):
        sizes = []
        for level in range(6):
            f = pathlib.Path(tmp, "foton", f"jul2026-{n}", f"{level}.jpg")
            sizes.append(jpeg_size(f.read_bytes()) if f.exists() else None)
        # Fem små versioner för stationerna, i de bredder programmet säger, och den skarpa. Alla är
        # beskurna till 16:10 kring mitten.
        small = [(w, max(1, int(w / 1.6 + 0.5))) for w in data["fotosteg"][n - 1]]
        if sizes != small + [(1229, 768) if n == 1 else (960, 600)]:
            failures.append(f"fotot till resa {n} har versionerna {sizes}")
    saved = json.loads(pathlib.Path(tmp, "room.json").read_text())
    if sorted(saved.get("foton", {})) != [f"jul2026-{n}" for n in range(1, 5)] or any(f.get("by") != "Astrid Andersson" or f.get("licens") != "CC BY-SA 4.0" for f in saved.get("foton", {}).values()):
        failures.append(f"servern har sparat fotona som {saved.get('foton')}")
    if "Hämta fotona igen" not in host.inner_text("[data-ui=foton]"):
        failures.append("värdsidan: knappen säger inte att fotona redan finns")
    if SHOTS:
        host.screenshot(path=str(SHOTS / "vard-slutstation-foton.png"), full_page=True)
    host.unroute("https://commons.wikimedia.org/w/api.php*")
    host.unroute("https://thumb.wikimedia.org/**")
    host.click("button[data-do=setProgram][data-id='']")

    # Slutstation med fingret: avgång från surfplattan, ett lag drar i nödbromsen i sin mobil genom att hålla in
    # den, väljer biljett, och värden stämplar åt laget utan mobil.
    phone = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, reduced_motion="reduce").new_page()
    phone.on("pageerror", lambda e: errors.append(f"/ (Slutstation): {e}"))
    phone.goto(URL + "/")
    tap(phone, "button[data-role=team][data-team=rod]")
    host.click("button[data-do=start]")
    table = browser.new_context(viewport={"width": 800, "height": 1280}, has_touch=True, reduced_motion="reduce").new_page()
    table.on("pageerror", lambda e: errors.append(f"/scen (Slutstation): {e}"))
    table.goto(URL + "/scen")
    table.tap("#borja")
    table.wait_for_timeout(2600)  # knappen tar emot tryck när alla har hunnit läsa de tre bilderna
    tap(table, "[data-stage=lok]")
    table.wait_for_selector(".s-ride")
    # Det som står kvar när sidan ritas om får inte flyttas: en flyttad sak börjar om sin rörelse, och då hoppade
    # saken ur väskan en gång till varje gång någon bromsade.
    for page in (table, phone):
        page.evaluate("""() => { window.moved = new Set(); new MutationObserver((list) => list.forEach((r) => r.removedNodes.forEach((n) => { if (n.isConnected) moved.add(n.dataset?.k ?? n.className ?? n.nodeName); }))).observe(document.querySelector('.tg').parentElement, { childList: true, subtree: true }); }""")
    lever = phone.locator("[data-hold=brake]")
    box = lever.bounding_box()
    for hold in (300, 1300):  # ett kort tryck räknas inte
        phone.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        phone.mouse.down()
        phone.wait_for_timeout(hold)
        phone.mouse.up()
        phone.wait_for_timeout(300)
        if bool(table.query_selector(".tg-larm")) != (hold > 1000):
            failures.append(f"nödbromsen: {hold} ms ger {'inget stopp' if hold > 1000 else 'ett stopp'}")
    phone.wait_for_selector(".tm-valj button[data-do=pick]")
    for page, where in ((table, "surfplattan"), (phone, "mobilen")):
        if moved := page.evaluate("[...moved]"):
            failures.append(f"{where} när någon bromsar: {', '.join(map(str, moved))} flyttades och började om")
    failures += [f"mobilen när laget väljer biljett: {b}" for b in phone.evaluate(PAGE)["bad"]]
    if SHOTS:
        phone.screenshot(path=str(SHOTS / "mobil-slutstation-valjer.png"), full_page=True)
    tap(phone, ".tm-valj button[data-do=pick] >> nth=0")
    tap(phone, "button[data-do=done]")
    host.click("[data-ui=lag][data-team=bla]")
    host.click(".tm-vard button[data-do=stamp] >> nth=1")
    table.wait_for_function("document.querySelector('.tg-fraga .stamplat')")
    if SHOTS:
        table.screenshot(path=str(SHOTS / "platta-slutstation-stopp.png"))
    # Nästa resa är allas, och orterna väljs ur en lista som är längre än skärmen. Klara-knappen får inte ligga över
    # den: då gav ett tryck på en ort långt ner det som redan var valt. Listan stängs när en ort är vald.
    for _ in range(60):
        if phone.query_selector("text=Resa 2 av") and phone.query_selector("[data-hold=brake]"):
            break
        host.click("button[data-do=next]")
        phone.wait_for_timeout(120)
    box = phone.locator("[data-hold=brake]").bounding_box()
    phone.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    phone.mouse.down()
    phone.wait_for_timeout(1300)
    phone.mouse.up()
    tap(phone, "[data-ui=letter][data-l=S]")
    phone.wait_for_selector(".tm-lista")
    covered = phone.evaluate("""() => { const k = document.querySelector('.tm-klar').getBoundingClientRect();
      return [...document.querySelectorAll('.tm-lista button')].filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > k.top + 1 && r.top < k.bottom - 1; }).map((b) => b.innerText.split('\\n')[0]); }""")
    if covered:
        failures.append(f"mobilen när laget väljer ort: Klara-knappen ligger över {', '.join(covered)}")
    tap(phone, ".tm-lista [data-do=pick] >> nth=-1")
    phone.wait_for_selector(".tm-roster .vald")
    phone.wait_for_selector(".tm-lista", state="detached", timeout=3000)
    phone.wait_for_selector("button[data-do=done]:not([disabled])")
    table.context.close()
    phone.context.close()
    host.click("button[data-do=endGame]")
    host.click("button[data-do=endGame]")
    host.wait_for_selector("button[data-do=setGame][data-game=syna]")
    host.click("button[data-do=setGame][data-game=syna]")
    host.wait_for_selector("button.game.on[data-game=syna]")

    # Syna med fingret på surfplattan: ridån upp, ett kort och en ändrad dom. Ingen har en mobil, så värden
    # byter numret, bjuder och synar åt lagen.
    host.click("button[data-do=start]")
    # Knappar som andas utan slut blir aldrig stilla, och webbläsarstyrningen väntar på att de ska bli det.
    table = browser.new_context(viewport={"width": 1180, "height": 820}, has_touch=True, reduced_motion="reduce").new_page()
    table.on("pageerror", lambda e: errors.append(f"/scen (Syna): {e}"))
    table.goto(URL + "/scen")
    table.tap("#borja")
    # Ett barn trycker två gånger på Starta. Det andra trycket hamnade förut på ett av korten och valde nummer åt laget.
    table.wait_for_selector("[data-stage=go]")
    table.wait_for_timeout(400)
    box = table.locator("[data-stage=go]").bounding_box()
    for _ in range(2):
        table.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        table.wait_for_timeout(180)
    if (step := table.evaluate("document.documentElement.dataset.step")) != "syna:game:choose":
        failures.append(f"surfplattan: ett dubbeltryck på Starta i Syna gick till {step}")
    table.wait_for_selector(".sy-kort button")
    table.wait_for_timeout(1200)  # korten delas ut
    tap(table, ".sy-kort button >> nth=1")
    table.wait_for_selector(".sy-namn")
    first = table.inner_text(".sy-namn")
    host.click("button[data-do=redeal]")  # då väljer laget om, bland tre nya kort
    table.wait_for_selector(".sy-kort button")
    table.wait_for_timeout(1200)
    tap(table, ".sy-kort button >> nth=0")
    table.wait_for_function("n => document.querySelector('.sy-namn') && document.querySelector('.sy-namn').innerText !== n", arg=first)
    host.click("button[data-do=next]")
    host.click("button[data-do=raise][data-team=rod]")
    host.click("button[data-do=call][data-team=bla]")
    table.wait_for_selector(".sy.synad")
    for _ in range(12):
        if host.query_selector("button[data-do=verdict]"):
            break
        host.click("button[data-do=next]")
        host.wait_for_timeout(250)
    host.click("button[data-do=verdict][data-made='1']")
    table.wait_for_selector(".sy-stampel.guld")
    table.wait_for_timeout(600)
    tap(table, "[data-stage=flip]")
    table.wait_for_selector(".sy-stampel.dov")
    # I ett nummer med saker eller ord står poängen bara på lagets spade, så det är där den läses av.
    gained = table.evaluate("Object.fromEntries([...document.querySelectorAll('.sy-plus')].map((e) => [e.closest('.sy-spade').querySelector('b').textContent, e.textContent]))")
    if gained != {"Kusinerna Berg": "+3"}:
        failures.append(f"surfplattan: den ändrade domen ger poängen {gained}")
    if SHOTS:
        table.screenshot(path=str(SHOTS / "platta-syna-dom.png"))
    table.context.close()

    # Att avsluta kräver två tryck, och ett tryck på något annat avbryter.
    quit = "button[data-do=endGame]"
    host.click(quit)
    if host.inner_text(quit) != "Säker? Tryck igen":
        failures.append("värdsidan: första trycket på Avsluta spelet ber inte om ett till")
    host.click("button[data-do=verdict][data-made='1']")
    host.wait_for_function(f"document.querySelector('{quit}')?.textContent === 'Avsluta spelet'")

    # Valet av spel och ritytan i Kludd, med riktiga knappar och ett riktigt finger.
    host.click("button[data-do=endGame]")
    host.click("button[data-do=endGame]")
    host.wait_for_selector("button[data-do=setGame][data-game=kludd]")
    host.click("button[data-do=setGame][data-game=kludd]")
    host.wait_for_selector("button.game.on[data-game=kludd]")
    phone = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, reduced_motion="reduce").new_page()
    phone.on("pageerror", lambda e: errors.append(f"/ (Kludd): {e}"))
    phone.goto(URL + "/")
    tap(phone, "button[data-role=team][data-team=rod]")
    phone.fill("#mf-namn", "Signe")
    tap(phone, ".mf-blad .mf-knapp >> nth=0")
    tap(phone, ".mf-blad.person .mf-falt .mf-knapp")
    phone.wait_for_selector(".mf-ruta")
    host.click("button[data-do=start]")
    for _ in range(2):  # början och kortet
        host.wait_for_selector("button[data-do=next]")
        host.click("button[data-do=next]")
        host.wait_for_timeout(200)
    phone.wait_for_selector("[data-do=open][data-person]")
    failures += [f"mobilen när laget väljer vem som ritar: {b}" for b in phone.evaluate(PAGE)["bad"]]
    tap(phone, "[data-do=open][data-person] >> nth=0")
    phone.wait_for_selector(".kp-titt .kb")
    failures += [f"mobilen när bilden i Kludd visas: {b}" for b in phone.evaluate(PAGE)["bad"]]
    phone.wait_for_selector("[data-pad]", timeout=8000)
    if phone.query_selector(".kp-titt"):
        failures.append("mobilen: bilden i Kludd syns fortfarande när ritandet har börjat")
    drawn = "document.querySelectorAll('[data-pad] .ink path').length"
    box = phone.locator("[data-pad]").bounding_box()
    for stroke in range(2):
        y = box["y"] + box["height"] * (0.3 + 0.3 * stroke)
        phone.tap(f"[data-ink='{stroke + 1}']")
        swipe(phone, [(box["x"] + 20 + k * (box["width"] - 40) / 19, y + (k % 4) * 6) for k in range(20)])
        phone.wait_for_function(f"{drawn} === {stroke + 1}")
    inks = phone.evaluate("[...document.querySelectorAll('[data-pad] .ink path')].map((p) => p.getAttribute('stroke'))")
    if len(set(inks)) != 2:
        failures.append(f"mobilen: trycket på en färg direkt efter ett streck i Kludd försvann, och strecken har färgerna {inks}")
    # Ett tryck direkt efter ett streck som avslutas i farten får inte försvinna.
    phone.tap("[data-undo]")
    phone.wait_for_timeout(400)
    if phone.evaluate(drawn) != 1:
        failures.append("mobilen: trycket på Ångra direkt efter ett streck i Kludd försvann")
    failures += [f"mobilen när Kludd ritas: {b}" for b in phone.evaluate(PAGE)["bad"]]
    if SHOTS:
        phone.screenshot(path=str(SHOTS / "mobil-kludd-ritar.png"), full_page=True)
    tap(phone, "button[data-do=done]")
    phone.wait_for_selector(".kp-smyg")  # den som är klar smygtittar på motståndarna

    # Svaren: frågan byts mitt under fingret. Ett tryck till direkt efteråt får inte bli ett svar på nästa fråga.
    for _ in range(12):
        if phone.query_selector(".kp-svar"):
            break
        host.click("button[data-do=next]")
        phone.wait_for_timeout(250)
    question = "document.querySelector('.kp-fraga')?.innerText"
    box = phone.locator(".kp-svar button >> nth=0").bounding_box()
    spot = (box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    phone.wait_for_timeout(600)
    asked = phone.evaluate(question)
    phone.touchscreen.tap(*spot)
    phone.wait_for_function(f"{question} !== {json.dumps(asked)}")
    asked = phone.evaluate(question)
    phone.touchscreen.tap(*spot)
    phone.wait_for_timeout(600)
    if phone.evaluate(question) != asked:
        failures.append(f"mobilen: ett tryck i samma ögonblick som frågan i Kludd byttes blev ett svar på nästa fråga ({asked})")
    phone.touchscreen.tap(*spot)
    phone.wait_for_function(f"{question} !== {json.dumps(asked)}", timeout=3000)

    # Rummet svarar: fingret dras över figurerna och lyfts i farten, och sedan trycker man på Lås med en gång.
    host.click("button[data-do=endGame]")
    host.click("button[data-do=endGame]")
    host.click("button[data-do=setGame][data-game=rummet]")
    host.wait_for_selector("button.game.on[data-game=rummet]")
    host.click("button[data-do=start]")
    for _ in range(2):  # början och kortet
        host.wait_for_selector("button[data-do=next]")
        host.click("button[data-do=next]")
        host.wait_for_timeout(200)
    phone.wait_for_selector("[data-dra] [data-i='4']")
    people = [phone.locator(f"[data-dra] [data-i='{i}']").bounding_box() for i in range(1, 5)]
    swipe(phone, [(p["x"] + p["width"] / 2, p["y"] + p["height"] / 2) for p in people])
    phone.tap(".rp-las-fast")
    phone.wait_for_timeout(400)
    if phone.query_selector(".rp-las-fast"):
        failures.append("mobilen: trycket på Lås direkt efter att fingret har dragits i Rummet svarar försvann")
    phone.context.close()
    host.context.close()
    return failures


def main():
    data = json.loads(subprocess.check_output(["node", "tools/layoutcheck/states.js"], cwd=ROOT))
    cases = data["cases"]
    tmp = tempfile.mkdtemp(prefix="layout-")
    pathlib.Path(tmp, "room.json").write_text(json.dumps(data["lobby"]))
    env = dict(os.environ, PORT=PORT, DATA_DIR=tmp, ADMIN_PIN="1234", **WIFI)
    server = subprocess.Popen(["node", "server/index.js"], cwd=ROOT, env=env, stdout=subprocess.DEVNULL)
    failures, lobby, codes, tightest, tall = [], {}, {}, {}, {}
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(URL + "/halsa", timeout=1)
                break
            except OSError:
                time.sleep(0.1)
        if SHOTS:
            SHOTS.mkdir(parents=True, exist_ok=True)
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--no-sandbox"])
            errors = []

            open_page = opener(browser, errors)

            # Lägena, en process per skärmstorlek
            statefile = pathlib.Path(tmp, "lagen.json")
            cases, foyers = ([c for c in data[k] if re.search(os.environ.get("LAGEN", ""), c["name"])] for k in ("cases", "foajeer"))
            statefile.write_text(json.dumps({"cases": cases, "foajeer": foyers}))
            jobs = [("stage", w, h) for w, h in STAGE_SIZES] + [("phone", w, h) for w, h in PHONE_SIZES]
            run = lambda job: json.loads(subprocess.run([sys.executable, __file__, "--del", *map(str, job), str(statefile)], cwd=ROOT, stdout=subprocess.PIPE, check=True).stdout)
            with concurrent.futures.ThreadPoolExecutor(max(2, os.cpu_count() or 2)) as pool:
                for (kind, w, h), part in zip(jobs, pool.map(run, jobs)):
                    failures += part["failures"]
                    if kind == "stage":
                        lobby[f"{w}x{h}"], codes[f"{w}x{h}"] = part["lobby"], part["codes"]
                    tightest.update(part["tightest"])
                    tall.update({(size, label): (name, height) for size, label, name, height in part["tall"]})
            if not ONLY or "finger" in ONLY:
                failures += fingers(browser, open_page, errors, tmp, data)
            browser.close()
            failures += [f"fel i sidan: {e}" for e in errors]
    finally:
        server.terminate()

    print(f"{len(cases)} lägen och {len(foyers)} i foajén provade på storbild ({', '.join(f'{w}x{h}' for w, h in STAGE_SIZES)}) och mobil ({', '.join(f'{w}x{h}' for w, h in PHONE_SIZES)})")
    for size, (name, margin) in tightest.items():
        print(f"storbild {size}: minsta luft över och under innehållet är {margin} % av bildhöjden i spelet ({name}), {lobby[size][1]} % i foajén och {lobby[size][0]} % i foajén med wifi-kod")
        if {"2", "2w", "6w"} <= codes[size].keys():
            print(f"storbild {size}: koden är {codes[size]['2'][0]} % av bildbredden. Med wifi-kod är de två koderna {codes[size]['2w'][0]} % var med två lag och {codes[size]['6w'][0]} % med sex")
    for (size, label), (name, height) in sorted(tall.items()):
        print(f"{label} {size}: högsta sidan är {height} px och kräver rullning ({name})")
    if failures:
        print(f"\n{len(failures)} fel:")
        for f in sorted(set(failures)):
            print("  " + f)
        sys.exit(1)
    print("Inga fel.")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--del"]:
        part(sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5])
    else:
        main()
