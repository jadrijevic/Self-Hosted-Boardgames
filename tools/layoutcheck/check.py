#!/usr/bin/env python3
"""Layoutkontroll i en riktig webbläsare.

Ritar varje läge från states.js på storbilden, mobilen och värdsidan och mäter:
- storbilden: inget hamnar utanför bilden, inget innehåll är bredare än sin ruta och
  ingen text är mindre än 3,5 % av bildhöjden (i 16:9 och 16:10, och på surfplattor liggande och stående,
  där gränsen följer enheten --u i style.css)
- skyltar och paneler märkta data-solo ligger inte över varandra
- lobbyn på storbilden: samma mått med wifi-kod och utan, med sex lag och med fyra, och hur breda koderna blir
- mobilen, värdsidan och startsidan: ingenting sticker ut i sidled
- länkarna mellan sidorna: storbilden och startsidan öppnar värdsidan i ett eget fönster
- värdsidans knappar: att ångra kräver två tryck, och ett tryck på något annat avbryter
- alla sidor: typsnittet som följer med appen är laddat, så att måtten gäller på alla skärmar
- fotona till kvällens program: knappen i lobbyn hämtar dem (från ett låtsat Wikimedia Commons), webbläsaren
  gör sex versioner av varje foto och servern sparar dem

Kräver Python med Playwright och en Chrome eller Chromium. Körs från repots rot:

    python3 tools/layoutcheck/check.py

Lägena mäts en skärmstorlek per process, så många åt gången som datorn har kärnor.

Miljövariabler: CHROME (sökväg till webbläsaren), SHOTS (mapp för skärmbilder), PORT.
Ett omprov efter en rättning går fortare med STORLEK (till exempel 820x1180,600x960) och LAGEN (ett uttryck
som lägenas namn ska matcha, till exempel slutstation|latlinjen). Utan dem mäts allt.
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
if os.environ.get("STORLEK"):
    STAGE_SIZES = [s for s in STAGE_SIZES if f"{s[0]}x{s[1]}" in os.environ["STORLEK"].split(",")]
# Spelen som ännu inte är ritade för surfplattan mäts bara på de breda skärmarna.
NOT_ON_TABLETS = ("grottan",)
PHONE_SIZES = [(390, 844), (360, 640)]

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
  for (const el of root.querySelectorAll('*')) {
    // Det som ligger inuti en SVG (kartor, fönster) klipps av bilden själv och mäts inte för sig.
    if (el.ownerSVGElement) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const name = '.' + String(el.getAttribute('class') || el.tagName).trim().split(' ').join('.');
    // En ruta märkt data-clip klipper sitt innehåll (landskapet i Slutstation, där lagren är bredare
    // än bilden och glider förbi). Rutan själv ska rymmas. Det som ligger i den mäts bara på textens storlek.
    const clip = el.closest('[data-clip]');
    const inside = clip && clip !== el;
    if (!inside && (r.left < -0.5 || r.right > vw + 0.5)) bad.add(name + ': sticker ut i sidled');
    if (!clip && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') bad.add(name + ': innehållet är bredare än rutan');
    if (!big) continue;
    if (!inside) {
      margin = Math.min(margin, r.top, vh - r.bottom);
      if (r.top < -0.5 || r.bottom > vh + 0.5) bad.add(name + ': utanför bilden i höjdled');
    }
    const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    // Värdens egna knappar på storbilden får vara mindre.
    if (text && !el.classList.contains('ctl') && parseFloat(getComputedStyle(el).fontSize) < min) bad.add(name + ': text under 3,5 % av bildhöjden');
  }
  // Rutor märkta data-solo är skyltar och paneler som ska kunna läsas hela. De får inte ligga över varandra.
  const solo = [...root.querySelectorAll('[data-solo]')].map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => r.width && r.height);
  const label = (el) => '.' + String(el.getAttribute('class') || el.tagName).trim().split(' ')[0];
  for (let i = 0; i < solo.length; i++) {
    for (let j = i + 1; j < solo.length; j++) {
      const [a, ra] = solo[i], [b, rb] = solo[j];
      const wide = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const high = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (wide > 1 && high > 1) bad.add(`${label(a)} och ${label(b)} ligger över varandra`);
    }
  }
  const fast = (el) => { for (let e = el; e; e = e.parentElement) if (['sticky', 'fixed'].includes(getComputedStyle(e).position)) return true; return false; };
  // En knapp som syns ska gå att trycka på. Inget får ligga framför mitten av den, inte heller något genomskinligt.
  for (const b of root.querySelectorAll('button, [data-stage]')) {
    const r = b.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (!r.width || !r.height || x < 0 || y < 0 || x >= vw || y >= vh) continue;
    const top = document.elementFromPoint(x, y);
    if (!big && fast(top)) continue; // på en sida som rullar går det att rulla fram knappen
    if (top && !b.contains(top)) bad.add(`${label(b)} (${b.textContent.trim().slice(0, 20)}): ${label(top)} ligger framför knappen`);
  }
  // Text på storbilden ska gå att läsa hela. Varje rad provas på fem ställen, och inget annat får ligga framför två av dem.
  const seen = (el) => { let o = 1; for (let e = el; e && o > 0.2; e = e.parentElement) o *= getComputedStyle(e).opacity; return o > 0.2; };
  for (const el of big ? root.querySelectorAll('*') : []) {
    if (el.ownerSVGElement || el.closest('[aria-hidden=true], [data-clip]') || getComputedStyle(el).pointerEvents === 'none' || !seen(el)) continue;
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width < 4 || r.height < 4 || r.top < 0 || r.bottom > vh || r.left < 0 || r.right > vw) continue;
        const over = [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => {
          const [x, y] = [r.left + r.width * k, r.top + r.height / 2];
          const top = document.elementFromPoint(x, y);
          // data-over är en ruta som med flit läggs över resten när det andra har lästs, som tågracet i Slutstation.
          if (!top || el.contains(top) || top.contains(el) || !seen(top) || top.closest('[data-over]')) return null;
          // Stora siffror tar emot tryck en bit utanför sin egen ruta. Där finns inget att se.
          const t = top.getBoundingClientRect();
          return x < t.left || x > t.right || y < t.top || y > t.bottom ? null : top;
        }).filter(Boolean);
        if (over.length > 1) bad.add(`${label(el)} (${n.textContent.trim().slice(0, 20)}): ${label(over[0])} ligger framför texten`);
      }
    }
  }
  // Kartor: namn, målpunkt och lagens nålar ska synas hela. Kartan klipper det som hamnar utanför dess ruta,
  // och rutans form ändras med antalet lag och med skärmen. På kartan som laget pekar på räcker det att
  // nålens spets syns: den står där laget tryckte, också vid kartans kant.
  for (const map of root.querySelectorAll('svg.ss-map')) {
    const m = map.getBoundingClientRect();
    if (!m.width || !m.height) continue;
    const out = (r) => r.left < m.left - 0.5 || r.right > m.right + 0.5 || r.top < m.top - 0.5 || r.bottom > m.bottom + 0.5;
    const whole = (el) => out(el.getBoundingClientRect());
    const tip = (el) => { const r = el.getBoundingClientRect(); const x = (r.left + r.right) / 2; return out({ left: x, right: x, top: r.bottom, bottom: r.bottom }); };
    // Namnet skrivs inte ut: i kvällens program är det resmålet, och värden ska kunna läsa en logg utan att få veta det.
    if ([...map.querySelectorAll('.ss-mlabel')].some(whole)) bad.add('kartan: ett namn sticker ut ur kartan');
    const names = [...map.querySelectorAll('.ss-mlabel')].map((el) => el.getBoundingClientRect());
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
      const [ra, rb] = [names[i], names[j]];
      if (Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) > 1 && Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top) > 1) bad.add('kartan: två namn ligger över varandra');
    }
    if ([...map.querySelectorAll('.ss-target')].some(whole)) bad.add('kartan: resmålets punkt sticker ut ur kartan');
    if ([...map.querySelectorAll('.ss-pin')].some(map.dataset.tap ? tip : whole)) bad.add('kartan: en nål sticker ut ur kartan');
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
  game.innerHTML = m.stage(state, now);
  game.querySelectorAll('[data-ends]').forEach((el) => el.removeAttribute('data-ends'));
  await document.fonts.ready;
  return (%s)(game, true);
}
""" % MEASURE

PHONE = """
async ({ state, now, host }) => {
  const m = await (await import('/common.js')).loadGame(state.game);
  document.body.dataset.spel = state.game;
  document.body.classList.toggle('ingame', !host);
  const app = document.getElementById('app');
  app.innerHTML = host
    ? '<h1>Värd</h1>' + m.admin(state, now, false)
    : m.player(state, now) + '<button class="link" data-do="leave">Byt lag eller roll</button>';
  app.querySelectorAll('[data-ends]').forEach((el) => el.removeAttribute('data-ends'));
  await document.fonts.ready;
  return (%s)(app, false);
}
""" % MEASURE

LOBBY = """
() => {
  const res = (%s)(document.body, true);
  // Kodernas bredd avgör hur långt ifrån de går att skanna.
  res.codes = [...document.querySelectorAll('.join img')].filter((i) => i.offsetWidth).map((i) => Math.round((i.offsetWidth / innerWidth) * 1000) / 10);
  return res;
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


# Öppnar en sida mot servern. Den har ett gästnät inställt; med wifi=False får sidan svaret att inget är inställt.
def opener(browser, errors):
    def open_page(path, w, h, wait, wifi=True):
        page = browser.new_context(viewport={"width": w, "height": h}).new_page()
        page.on("pageerror", lambda e: errors.append(f"{path}: {e}"))
        if not wifi:
            page.route("**/wifi", lambda route: route.fulfill(json={"ssid": None}))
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
def part(kind, w, h, statefile):
    cases = json.loads(pathlib.Path(statefile).read_text())
    size, failures, tightest, tall, errors = f"{w}x{h}", [], {}, {}, []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--no-sandbox"])
        open_page = opener(browser, errors)
        if kind == "stage":
            page = open_page("/scen", w, h, "#lobby .others:not(:empty)", False)
            for c in cases:
                if (w, h) in TABLETS and c["stage"]["game"] in NOT_ON_TABLETS:
                    continue
                res = page.evaluate(STAGE, {"state": c["stage"], "now": c["now"]})
                failures += [f"storbild {size}, {c['name']}: {b}" for b in res["bad"]]
                if size not in tightest or res["margin"] < tightest[size][1]:
                    tightest[size] = (c["name"], res["margin"])
                if SHOTS and w == 1920:
                    page.screenshot(path=str(SHOTS / f"scen-{c['name']}.png"))
        else:
            page = open_page("/", w, h, "button.big")
            host = open_page("/admin", w, h, "#pinform")
            for c in cases:
                views = [(f"mobil {role}", page, s, False) for role, s in c["phones"].items()] + [("värd", host, c["admin"], True)]
                for label, pg, state, is_host in views:
                    res = pg.evaluate(PHONE, {"state": state, "now": c["now"], "host": is_host})
                    failures += [f"{label} {size}, {c['name']}: {b}" for b in res["bad"]]
                    if not is_host and res["height"] > h and res["height"] > tall.get(label, ("", 0))[1]:
                        tall[label] = (c["name"], res["height"])
                    if SHOTS and w == 390:
                        pg.screenshot(path=str(SHOTS / f"{label.replace(' ', '-')}-{c['name']}.png"), full_page=True)
        browser.close()
    failures += [f"fel i sidan: {e}" for e in errors]
    print(json.dumps({"failures": failures, "tightest": tightest, "tall": [[size, label, name, height] for label, (name, height) in tall.items()]}))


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

            def check_lobby(w, h, teams, wifi):
                size, label = f"{w}x{h}", f"lobbyn med {teams} lag" + (" och wifi-kod" if wifi else "")
                page = open_page("/scen", w, h, "body.wifi #wificode:not([hidden])" if wifi else "#lobby .others:not(:empty)", wifi)
                page.wait_for_function(f"document.querySelectorAll('.tile').length === {teams}")
                res = page.evaluate(LOBBY)
                lobby[size, wifi] = min(res["margin"], lobby.get((size, wifi), 100))
                codes[size, teams, wifi] = res["codes"]
                failures.extend(f"storbild {size}, {label}: {b}" for b in res["bad"])
                if len(res["codes"]) != (2 if wifi else 1):
                    failures.append(f"storbild {size}, {label}: {len(res['codes'])} koder visas")
                if SHOTS:
                    page.screenshot(path=str(SHOTS / f"scen-{label.replace(' ', '-')}-{size}.png"))
                return page

            for w, h in STAGE_SIZES:
                check_lobby(w, h, 6, True).context.close()
                check_lobby(w, h, 6, False).context.close()
            # Lägena, en process per skärmstorlek
            statefile = pathlib.Path(tmp, "lagen.json")
            cases = [c for c in cases if re.search(os.environ.get("LAGEN", ""), c["name"])]
            statefile.write_text(json.dumps(cases))
            jobs = [("stage", w, h) for w, h in STAGE_SIZES] + [("phone", w, h) for w, h in PHONE_SIZES]
            run = lambda job: json.loads(subprocess.run([sys.executable, __file__, "--del", *map(str, job), str(statefile)], cwd=ROOT, stdout=subprocess.PIPE, check=True).stdout)
            with concurrent.futures.ThreadPoolExecutor(max(2, os.cpu_count() or 2)) as pool:
                for part in pool.map(run, jobs):
                    failures += part["failures"]
                    tightest.update(part["tightest"])
                    tall.update({(size, label): (name, height) for size, label, name, height in part["tall"]})

            # Värden loggar in och minskar till fyra lag, som en riktig värd gör. Då får koderna mer plats.
            host = open_page("/admin", 390, 844, "#pinform")
            host.fill("#pinform input", "1234")
            host.click("#pinform button")
            for left in (5, 4):
                host.click("button[data-do=teams] >> nth=0")
                host.wait_for_function(f"document.querySelector('.step span')?.textContent === '{left}'")
            host.context.close()
            for w, h in STAGE_SIZES:
                check_lobby(w, h, 4, True).context.close()
                check_lobby(w, h, 4, False).context.close()

            # Omröstningen: två mobiler röstar olika, så att tavlan och sedan lyckohjulet visas.
            voters = []
            for game in ("rummet", "slutstation"):
                phone = open_page("/", 390, 844, "button.big")
                phone.click("button.big >> nth=0")
                phone.wait_for_selector(f"button[data-game={game}]")
                phone.click(f"button[data-game={game}]")
                phone.wait_for_selector(f"button.vrow.mine[data-game={game}]")
                voters.append(phone)
            failures += [f"mobil 390x844, omröstningen: {b}" for b in voters[0].evaluate(PAGE)["bad"]]
            for w, h in STAGE_SIZES:
                for wifi in (True, False):
                    page = check_lobby(w, h, 4, wifi)
                    page.wait_for_selector(".vrow")
                    res = page.evaluate(LOBBY)
                    failures += [f"storbild {w}x{h}, omröstningen{' med wifi-kod' if wifi else ''}: {b}" for b in res["bad"]]
                    if SHOTS and w == 1920 and not wifi:
                        page.screenshot(path=str(SHOTS / "scen-omrostning.png"))
                    page.context.close()
            host = open_page("/admin", 390, 844, "#pinform")
            host.fill("#pinform input", "1234")
            host.click("#pinform button")
            host.click("button[data-do=voteClose]")
            for w, h in STAGE_SIZES:
                page = check_lobby(w, h, 4, False)
                page.wait_for_selector(".vwheel", timeout=20000)
                page.wait_for_timeout(5000 if w == 1920 else 300)
                res = page.evaluate(LOBBY)
                failures += [f"storbild {w}x{h}, lyckohjulet: {b}" for b in res["bad"]]
                if SHOTS and w == 1920:
                    page.screenshot(path=str(SHOTS / "scen-lyckohjul.png"))
                page.context.close()
            if SHOTS:
                voters[0].screenshot(path=str(SHOTS / "mobil-lyckohjul.png"), full_page=True)
            failures += [f"mobil 390x844, lyckohjulet: {b}" for b in voters[0].evaluate(PAGE)["bad"]]
            # Tillbaka till Syna och utan röster, som resten av kontrollen väntar sig.
            host.click("button[data-do=voteReset]")
            host.click("button[data-do=setGame][data-game=syna]")
            host.wait_for_selector("button.game.on[data-game=syna]")
            for pg in voters + [host]:
                pg.context.close()

            # Länkarna som gör att bara startsidans adress behöver kommas ihåg.
            for path, link, target in (("/scen", "a[href='/admin']", "/admin"), ("/scen", "a[href='/start']", "/start"),
                                       ("/start", "a[href='/admin']", "/admin"), ("/start", "a[href='/scen']", "/scen")):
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

            # Sist, eftersom det startar spel.
            host = open_page("/admin", 390, 844, "#pinform")
            host.fill("#pinform input", "1234")
            host.click("#pinform button")

            # Fotona till kvällens program i Slutstation: knappen i lobbyn hämtar dem från Wikimedia Commons (här
            # ett låtsat), webbläsaren gör sex versioner av varje foto och servern sparar dem.
            # Det första fotot är ett panorama, 2,5 gånger så brett som högt: i bredden 1920 blir det för lågt, så
            # webbläsaren ska fråga en gång till efter den större versionen. De andra tre är vanliga foton.
            cors = {"access-control-allow-origin": "*"}
            meta = {"Artist": {"value": "<a href='//commons.wikimedia.org/wiki/User:A'>Anna Andersson</a>"}, "LicenseShortName": {"value": "CC BY-SA 4.0"}}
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
            if "0 av 4 foton finns" not in host.inner_text("#ss-fotolage"):
                failures.append(f"värdsidan: lobbyn säger {host.inner_text('#ss-fotolage')!r} innan något foto är hämtat")
            failures += [f"värdsidan i Slutstations lobby: {b}" for b in host.evaluate(PAGE)["bad"]]
            host.click("[data-ui=foton]")
            try:
                host.wait_for_function("document.querySelector('#ss-fotolage')?.textContent.startsWith('Alla 4 foton')", timeout=30000)
            except Exception:
                failures.append(f"fotona hämtades inte: {host.inner_text('#ss-fotolage')!r}")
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
            if sorted(saved.get("foton", {})) != [f"jul2026-{n}" for n in range(1, 5)] or any(f.get("by") != "Anna Andersson" or f.get("licens") != "CC BY-SA 4.0" for f in saved.get("foton", {}).values()):
                failures.append(f"servern har sparat fotona som {saved.get('foton')}")
            if "Hämta fotona igen" not in host.inner_text("[data-ui=foton]"):
                failures.append("värdsidan: knappen säger inte att fotona redan finns")
            if SHOTS:
                host.screenshot(path=str(SHOTS / "vard-slutstation-foton.png"), full_page=True)
            host.unroute("https://commons.wikimedia.org/w/api.php*")
            host.unroute("https://thumb.wikimedia.org/**")
            host.click("button[data-do=setProgram][data-id='']")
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
            table.tap("[data-stage=go]")
            table.wait_for_selector(".sy-kort button")
            table.wait_for_timeout(1200)  # korten delas ut
            table.tap(".sy-kort button >> nth=1")
            table.wait_for_selector(".sy-namn")
            first = table.inner_text(".sy-namn")
            host.click("button[data-do=redeal]")  # då väljer laget om, bland tre nya kort
            table.wait_for_selector(".sy-kort button")
            table.wait_for_timeout(1200)
            table.tap(".sy-kort button >> nth=0")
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
            table.tap("[data-stage=flip]")
            table.wait_for_selector(".sy-stampel.dov")
            if "+3" not in table.inner_text(".sy-fick") or "Kusinerna Berg" not in table.inner_text(".sy-fick"):
                failures.append(f"surfplattan: den ändrade domen säger {table.inner_text('.sy-fick')!r}")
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
            phone.click("button[data-role=team][data-team=rod]")
            phone.wait_for_selector(".seat")
            host.click("button[data-do=start]")
            for _ in range(2):  # början och kortet
                host.wait_for_selector("button[data-do=next]")
                host.click("button[data-do=next]")
                host.wait_for_timeout(200)
            phone.tap("button[data-do=open]")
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
                phone.mouse.move(box["x"] + 20, y)
                phone.mouse.down()
                for k in range(1, 20):
                    phone.mouse.move(box["x"] + 20 + k * (box["width"] - 40) / 19, y + (k % 4) * 6)
                phone.mouse.up()
                phone.wait_for_function(f"{drawn} === {stroke + 1}")
            inks = phone.evaluate("[...document.querySelectorAll('[data-pad] .ink path')].map((p) => p.getAttribute('stroke'))")
            if len(set(inks)) != 2:
                failures.append(f"mobilen: de två strecken i Kludd har färgerna {inks}")
            phone.tap("[data-undo]")
            phone.wait_for_function(f"{drawn} === 1")
            failures += [f"mobilen när Kludd ritas: {b}" for b in phone.evaluate(PAGE)["bad"]]
            if SHOTS:
                phone.screenshot(path=str(SHOTS / "mobil-kludd-ritar.png"), full_page=True)
            phone.tap("button[data-do=done]")
            phone.wait_for_selector("text=Väntar på de andra")
            phone.context.close()
            host.context.close()
            browser.close()
            failures += [f"fel i sidan: {e}" for e in errors]
    finally:
        server.terminate()

    print(f"{len(cases)} lägen provade på storbild ({', '.join(f'{w}x{h}' for w, h in STAGE_SIZES)}) och mobil ({', '.join(f'{w}x{h}' for w, h in PHONE_SIZES)})")
    for size, (name, margin) in tightest.items():
        print(f"storbild {size}: minsta luft över och under innehållet är {margin} % av bildhöjden i spelet ({name}), {lobby[size, False]} % i lobbyn och {lobby[size, True]} % i lobbyn med wifi-kod")
        print(f"storbild {size}: koden är {codes[size, 6, False][0]} % av bildbredden. Med wifi-kod är de två koderna {codes[size, 4, True][0]} % var med fyra lag och {codes[size, 6, True][0]} % med sex")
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
