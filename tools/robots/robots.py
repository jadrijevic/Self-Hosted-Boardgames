#!/usr/bin/env python3
"""Robotspelare: hela kvällar i alla spel, spelade genom sidorna i riktiga webbläsare mot en riktig server.

Varje mobil är en egen webbläsare med en roll: den snabba, den långsamma, sexåringen som trycker
på allt, den som tappar kontakten och laddar om, och publiken. Värden spelar från värdsidan, och
storbilden är en surfplatta som någon vid bordet trycker på då och då. Robotarna trycker bara på
det som syns på skärmen. Värden väntar oftast in lagen innan hen går vidare, och är ibland för snabb.
Sist står vilka knappar som syntes men som ingen robot tryckte på.

Kontrolleras hela tiden:
- inga fel i sidornas skript
- alla skärmar kommer ikapp serverns läge inom tre sekunder
- kvällen står inte still: något händer inom 40 sekunder
- en mobil som laddas om, somnar eller tappar nätet får tillbaka sin plats
- mobilens sida ryms i bredd
- en knapp som syns går att trycka på, och inget ligger framför den
- varje kväll kommer i mål
- i foajén: folket skriver in sig med namn och bild, rösterna syns på surfplattan, och efter spelet syns
  svaren på om de vill spela igen. Det går att spela en gång till och att välja ett annat spel från surfplattan

Sidorna visas med mindre rörelse, för en robot väntar på att knappen ska stå stilla innan den trycker.
Skärmbilder sparas för varje steg och roll, en per steg, till granskning.

    python3 tools/robots/robots.py [spel ...]          (standard: alla)

Miljövariabler: CHROME, PORT (8098), BILDER (mapp för skärmbilderna), FRO (frö), LAG (antal lag, 2),
STOLD (Låtlinjen: 1 är en i taget med stöld, 0 är alla samtidigt), MAL (Låtlinjens mål: 6, 8 eller 10),
RESOR (Slutstation: 2, 4 eller 6 resor), PROGRAM (Slutstation spelas med kvällens program, till exempel
jul2026) och FOTO (en bildfil som får vara programmets foton; annars en ritad toning).

Med PROGRAM hämtar värden programmets foton med knappen i lobbyn, från ett låtsat Wikimedia Commons,
och storbilden ska sedan visa ett foto under varje resa och när tåget är framme.
"""
import importlib.util
import json
import os
import pathlib
import random
import subprocess
import sys
import tempfile
import time
import urllib.request
from collections import Counter

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = os.environ.get("PORT", "8098")
URL = f"http://127.0.0.1:{PORT}"
SHOTS = pathlib.Path(os.environ.get("BILDER") or tempfile.mkdtemp(prefix="robotar-"))
RNG = random.Random(int(os.environ.get("FRO", "2026")))
TEAMS = ["rod", "bla", "gron", "gul", "lila", "rosa"][: int(os.environ.get("LAG", "2"))]
GAMES = sys.argv[1:] or ["syna", "grottan", "rummet", "kludd", "slutstation", "latlinjen"]
LIMIT_S = {"syna": 420, "grottan": 480, "rummet": 300, "kludd": 420, "slutstation": 600, "latlinjen": 600}

# Måtten från layoutkontrollen: ingenting får sticka ut i sidled på mobilen.
spec = importlib.util.spec_from_file_location("check", ROOT / "tools/layoutcheck/check.py")
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)

# En ny knapp tar inte emot tryck förrän den har stått framme en stund (public/vakt.js). Robotarna väntar in den där
# varje tryck måste gå fram. I spelet trycker de på måfå, och då får ett tryck gå förlorat.
SEE_MS = 350

# Knappar robotarna inte trycker på av sig själva: de avslutar kvällen eller tar bort andra.
DANGER = {"endGame", "reset", "kick", "leave", "personDel"}
# Folket vid mobilerna.
NAMES = ["Maja", "Oskar", "Farmor Inger", "Bo", "Signe", "Kusin Viggo", "Tyra", "Alexander", "Lo", "Ture", "Elsa", "Morfar", "Yasmin", "Nils", "Karin", "Sam"]


def usable(page, sel="button[data-do], button[data-ui], button[data-ink], button[data-undo], button[data-look], button[data-cat]"):
    # Knappar som syns och går att trycka på. Sidan ritas om när läget ändras, så en knapp kan
    # försvinna mellan att den hittas och att den kontrolleras. Den räknas då inte.
    out = []
    for b in page.query_selector_all(sel):
        try:
            if b.is_visible() and b.is_enabled() and b.get_attribute("data-do") not in DANGER:
                out.append(b)
        except Exception:
            pass
    return out


def press(page, button, rep, who, finger=False):
    """Trycker som en människa: på det som ligger överst på skärmen. Ligger något annat framför knappen
    provas en gång till efter en stund, för en blink eller en skakning går över. Sedan är det ett fel."""
    step = "document.documentElement.dataset.step || ''"
    before = page.evaluate(step)
    for attempt in (1, 2):
        try:
            button.tap(timeout=1500) if finger else button.click(timeout=1500)
            return True
        except Exception as e:
            if "intercepts pointer events" not in str(e):
                raise
            over = next((line.strip() for line in str(e).splitlines() if "intercepts pointer events" in line), "")
            page.wait_for_timeout(700)
            # Sidan har gått vidare, eller så ligger pausen över allt.
            if page.evaluate(step) != before or page.evaluate("document.body.classList.contains('paus')"):
                return False
    try:
        name = (button.inner_text() or button.get_attribute("data-do") or "").strip()[:40]
    except Exception:
        return False  # knappen hann försvinna
    rep.fail("något ligger framför en knapp", f"{who} i {before}: {name}: {over[:90]}")
    return False


def patience():
    """Så länge väntar värden innan hen trycker på stora knappen: oftast tills lagen har hunnit, ibland för tidigt."""
    return RNG.uniform(4, 12) if RNG.random() < 0.3 else RNG.uniform(20, 45)


def lage():
    with urllib.request.urlopen(URL + "/lage", timeout=2) as r:
        return json.loads(r.read())


class Report:
    def __init__(self):
        self.errors = Counter()
        self.examples = {}
        self.toasts = Counter()
        self.counts = Counter()
        self.seen = {}  # vilka knappar som har synts på mobilerna och värdsidan, per spel
        self.used = {}  # och vilka som har tryckts

    def note(self, where, page, button=None):
        """Minns vilka knappar som syns, och den som trycks, så att en körning visar vad den inte har provat."""
        game = (page.evaluate("document.documentElement.dataset.step || ''")).split(":")[0]
        if button is None:
            self.seen.setdefault((game, where), set()).update(page.evaluate("[...document.querySelectorAll('button[data-do]')].filter((b) => b.offsetParent && !b.disabled).map((b) => b.dataset.do)"))
        elif button:
            self.used.setdefault((game, where), set()).add(button)

    def fail(self, kind, detail):
        self.errors[kind] += 1
        self.examples.setdefault(kind, []).append(detail[:200])


class Phone:
    """En mobil med en roll. Mobilen är en egen webbläsare med eget minne, alltså en egen enhet."""

    def __init__(self, browser, name, persona, role, team, rep):
        self.browser, self.name, self.persona, self.role, self.team, self.rep = browser, name, persona, role, team, rep
        self.offline_until = 0
        self.open()

    def open(self):
        self.ctx = self.browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, reduced_motion="reduce")
        self.page = self.ctx.new_page()
        self.page.on("pageerror", lambda e: self.rep.fail("fel i sidans skript", f"{self.name}: {e}"))
        self.page.goto(URL + "/")
        self.page.wait_for_selector("html[data-v]")
        self.join()

    def join(self):
        if self.role == "team":
            self.click(f"button[data-role=team][data-team={self.team}]")
        else:
            self.click(f"button[data-role={self.role}]")

    def people(self, n):
        """Den som håller i mobilen skriver in vilka som sitter vid den, och den första tar en bild av sig."""
        for k in range(n):
            if k or not self.page.query_selector(".mf-blad"):  # rutan öppnas själv när laget är valt
                self.sure("[data-do=mf-ny]")
            self.page.fill("#mf-namn", NAMES.pop(0))
            self.sure(".mf-blad .mf-knapp >> nth=0")
            self.page.wait_for_selector(".mf-blad.person")
            if k == 0:
                self.page.set_input_files("input[data-foto] >> nth=1", files=[{"name": "ansikte.png", "mimeType": "image/png", "buffer": check.png(400, 300)}])
                self.page.wait_for_selector(".mf-blad.person img.foto")
            self.sure(".mf-blad.person .mf-falt .mf-knapp")
            self.page.wait_for_selector(".mf-ruta")

    def sure(self, sel):
        self.page.wait_for_selector(sel)
        self.page.wait_for_timeout(SEE_MS)
        self.page.tap(sel)

    def click(self, sel):
        try:
            self.page.wait_for_selector(sel, timeout=1500)
            self.page.wait_for_timeout(SEE_MS)
            self.page.click(sel, timeout=1500)
            return True
        except Exception:
            return False

    def buttons(self):
        return usable(self.page)

    def act(self):
        now = time.time()
        if now < self.offline_until:
            return
        if self.offline_until:
            self.ctx.set_offline(False)
            self.offline_until = 0
            self.expect_seat("efter att nätet kom tillbaka")
        p = self.persona
        if p == "långsam" and RNG.random() > 0.15:
            return
        if p == "tappar":
            r = RNG.random()
            if r < 0.04:
                self.rep.counts["omladdningar"] += 1
                self.page.reload()
                self.page.wait_for_selector("html[data-v]")
                self.expect_seat("efter omladdning")
                return
            if r < 0.06:
                self.rep.counts["tappat nätet"] += 1
                self.ctx.set_offline(True)
                self.offline_until = now + RNG.uniform(2, 6)
                return
        if self.page.query_selector("h1") and "Vilka är ni" in (self.page.inner_text("h1") or ""):
            self.join()
            return
        if p == "barn" and RNG.random() < 0.05:
            # Sexåringen trycker på länken längst ner. Spelet ska antingen låsa platsen eller låta laget välja igen.
            link = self.page.query_selector("button.link[data-do=leave]")
            if link and link.is_visible():
                if not press(self.page, link, self.rep, self.name):
                    return
                self.page.wait_for_timeout(300)
                # Mitt i ett spel frågar mobilen först. Ibland ångrar sig sexåringen.
                yes = RNG.random() < 0.6
                if self.page.query_selector(".lamna"):
                    self.click("[data-do=leaveYes]" if yes else ".lamna [data-do=stay]")
                    self.page.wait_for_timeout(300)
                    if not yes:
                        self.rep.counts["stannade i laget"] += 1
                        return
                self.rep.counts["bytte plats"] += 1
                if RNG.random() < 0.3 and self.role == "team":
                    other = RNG.choice(TEAMS)
                    self.click(f"button[data-role=team][data-team={other}]")
                    self.page.wait_for_timeout(300)
                self.join()
                return
        pad = self.page.query_selector("[data-pad]")
        if pad and RNG.random() < 0.7:
            self.draw(pad)
            return
        # Kartan på plats i Slutstation: ett tryck någonstans blir lagets nål.
        tap = self.page.query_selector("svg[data-tap]")
        if tap and RNG.random() < 0.5:
            box = tap.bounding_box()
            if box:
                self.page.mouse.click(box["x"] + RNG.uniform(5, box["width"] - 5), box["y"] + RNG.uniform(5, box["height"] - 5))
                self.rep.counts["nålar"] += 1
                return
        # Spaken i Slutstation hålls in en stund. Sexåringen släpper ibland för tidigt.
        lever = self.page.query_selector("[data-hold]")
        if lever and RNG.random() < 0.25:
            box = lever.bounding_box()
            if box:
                m = self.page.mouse
                m.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                m.down()
                self.page.wait_for_timeout(400 if p == "barn" and RNG.random() < 0.3 else 1400)
                m.up()
                self.rep.counts["spaken"] += 1
                return
        bs = self.buttons()
        self.rep.note("mobilen", self.page)
        if bs:
            b = RNG.choice(bs)
            what = b.get_attribute("data-do")
            if press(self.page, b, self.rep, self.name):
                self.rep.counts["tryck"] += 1
                self.rep.note("mobilen", self.page, what or "")
        toast = self.page.query_selector("#toast:not([hidden])")
        if toast:
            self.rep.toasts[toast.inner_text()] += 1

    def draw(self, pad):
        box = pad.bounding_box()
        if not box:
            return
        m = self.page.mouse
        x, y = box["x"] + RNG.uniform(10, box["width"] - 10), box["y"] + RNG.uniform(10, box["height"] - 10)
        m.move(x, y)
        m.down()
        for _ in range(RNG.randint(3, 25)):
            x = min(box["x"] + box["width"] - 2, max(box["x"] + 2, x + RNG.uniform(-40, 40)))
            y = min(box["y"] + box["height"] - 2, max(box["y"] + 2, y + RNG.uniform(-30, 30)))
            m.move(x, y)
        m.up()
        self.rep.counts["streck"] += 1

    def expect_seat(self, when):
        # Mobilen ska få tillbaka sin plats: ingen fråga om lag, och rätt lagnamn överst.
        try:
            self.page.wait_for_function("document.documentElement.dataset.v", timeout=5000)
            self.page.wait_for_timeout(400)
        except Exception:
            self.rep.fail("mobilen kom inte tillbaka", f"{self.name} {when}")
            return
        h1 = self.page.query_selector("h1")
        if h1 and "Vilka är ni" in h1.inner_text() and self.persona != "barn":
            self.rep.fail("mobilen tappade sin plats", f"{self.name} {when}")

    def close(self):
        self.ctx.close()


def main():
    data = tempfile.mkdtemp(prefix="robotar-data-")
    env = dict(os.environ, PORT=PORT, DATA_DIR=data, ADMIN_PIN="1234")
    server = subprocess.Popen(["node", "server/index.js"], cwd=ROOT, env=env, stdout=subprocess.DEVNULL)
    rep = Report()
    results = {}
    shots = set()
    log = ""
    try:
        for _ in range(50):
            try:
                lage()
                break
            except OSError:
                time.sleep(0.1)
        SHOTS.mkdir(parents=True, exist_ok=True)
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--no-sandbox"])
            host_ctx = browser.new_context(viewport={"width": 480, "height": 900})
            host = host_ctx.new_page()
            host.on("pageerror", lambda e: rep.fail("fel i sidans skript", f"värd: {e}"))
            host.goto(URL + "/admin")
            host.fill("#pinform input", "1234")
            host.click("#pinform button")
            host.wait_for_selector("button[data-do=setGame]")
            stage = browser.new_context(viewport={"width": 1180, "height": 820}, has_touch=True, reduced_motion="reduce").new_page()
            stage.on("pageerror", lambda e: rep.fail("fel i sidans skript", f"storbild: {e}"))
            stage.goto(URL + "/scen")
            stage.tap("#borja")  # första trycket på en surfplatta: då släpps ljudet fram och skärmen hålls tänd
            # Lagen: en snabb, en långsam, en sexåring och en som tappar kontakten, sedan om igen.
            want = len(TEAMS)
            while host.inner_text(".step span") != str(want):
                host.click("button[data-do=teams][data-n='%d']" % (int(host.inner_text(".step span")) + (1 if int(host.inner_text(".step span")) < want else -1)))
                host.wait_for_timeout(200)
            personas = ["snabb", "långsam", "barn", "tappar"]
            phones = [Phone(browser, f"Lag {t} ({personas[i % 4]})", personas[i % 4], "team", t, rep) for i, t in enumerate(TEAMS)]
            phones.append(Phone(browser, "Lag rod, andra mobilen (barn)", "barn", "team", TEAMS[0], rep))
            phones.append(Phone(browser, "publik (tappar)", "tappar", "audience", None, rep))
            pages = {"storbild": stage, "värd": host, **{ph.name: ph.page for ph in phones}}
            for ph in phones[:-1]:
                ph.people(2)
            try:
                stage.wait_for_function(f"document.querySelectorAll('.fo-lagkort .ans').length === {2 * (len(phones) - 1)}", timeout=5000)
            except Exception:
                rep.fail("folket syns inte på surfplattan", stage.inner_text(".fo-lag"))

            foton = {"hämtade": False, "antal": 0, "sedda": set(), "saknas": set()}

            def fetch_photos():
                # Värden trycker på Hämta fotona. Commons är låtsat: samma bild till alla resor.
                cors = {"access-control-allow-origin": "*"}
                real = os.environ.get("FOTO")
                body = pathlib.Path(real).read_bytes() if real else check.png(960, 640)
                kind = "image/jpeg" if real and real.lower().endswith((".jpg", ".jpeg")) else "image/png"
                info = {"width": 960, "height": 640, "thumbwidth": 960, "thumbheight": 640, "thumburl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/Robot.jpg/960px-Robot.jpg?utm_source=commons.wikimedia.org",
                        "extmetadata": {"Artist": {"value": "Robotarnas fotograf"}, "LicenseShortName": {"value": "CC BY-SA 4.0"}}}
                host.route("https://commons.wikimedia.org/w/api.php*", lambda route: route.fulfill(json={"query": {"pages": {"1": {"imageinfo": [info]}}}}, headers=cors))
                host.route("https://thumb.wikimedia.org/**", lambda route: route.fulfill(content_type=kind, body=body, headers=cors))
                host.click("[data-ui=foton]")
                try:
                    host.wait_for_function("document.querySelector('#tg-fotolage')?.textContent.startsWith('Alla ')", timeout=30000)
                    foton["hämtade"] = True
                    foton["antal"] = int(host.inner_text("#tg-fotolage").split()[1])  # "Alla 4 foton är hämtade."
                except Exception:
                    rep.fail("fotona hämtades inte", host.inner_text("#tg-fotolage"))

            def vote():
                # Alla trycker på en affisch i mobilen, och rösterna ska synas på surfplattan. Värden väljer ändå spelet.
                for ph in phones:
                    ph.page.tap(f"[data-do=vote] >> nth={RNG.randrange(ph.page.locator('[data-do=vote]').count())}")
                rep.counts["röster"] += len(phones)
                try:
                    stage.wait_for_function(f"[...document.querySelectorAll('.fo-roster')].reduce((n, e) => n + Number(e.textContent.replace(/\\D/g, '')), 0) === {len(phones)}", timeout=5000)
                except Exception:
                    rep.fail("rösterna syns inte på surfplattan", stage.inner_text(".fo-tummar"))

            def again(game):
                # Frågan efter spelet: vill ni spela igen? I Rummet svarar har alla redan svarat med handen.
                asked = [ph for ph in phones if ph.page.query_selector("[data-do=fun]")]
                if bool(asked) == (game == "rummet"):
                    rep.fail("frågan om att spela igen", f"{game}: {len(asked)} mobiler fick den")
                for ph in asked:
                    ph.page.tap(f"[data-do=fun][data-a={RNG.choice(['yes', 'maybe', 'no'])}]")
                if asked:
                    rep.counts["svar på om de vill igen"] += len(asked)
                    try:
                        stage.wait_for_function(f"[...document.querySelectorAll('.slut-svar span b')].reduce((n, e) => n + Number(e.textContent), 0) === {len(asked)}", timeout=5000)
                    except Exception:
                        rep.fail("svaren syns inte på surfplattan", f"{game}: {stage.inner_text('#slut')!r}")
                stage.screenshot(path=str(SHOTS / f"{game}-slutet-storbild.png"))

            def table():
                # Någon vid bordet trycker på en av knapparna på surfplattan.
                bs = usable(stage, "button[data-stage]")
                if bs and press(stage, RNG.choice(bs), rep, "surfplattan", finger=True):
                    rep.counts["tryck på surfplattan"] += 1

            def shoot(game):
                step = host.evaluate("document.documentElement.dataset.step || ''")
                for role, pg, ph in (("storbild", stage, None), ("värd", host, None), ("lag", phones[0].page, phones[0]), ("publik", phones[-1].page, phones[-1])):
                    key = (step, role)
                    # En mobil som är utan nät visar ett gammalt läge. Den fotograferas när den är ikapp.
                    if key in shots or (ph and ph.offline_until):
                        continue
                    try:
                        pg.wait_for_function(f"Number(document.documentElement.dataset.v) >= {lage()['v']}", timeout=3000)
                    except Exception:
                        continue
                    shots.add(key)
                    pg.screenshot(path=str(SHOTS / f"{step.replace(':', '-')}-{role}.png"), full_page=role != "storbild")
                    if role in ("lag", "publik", "värd"):
                        for bad in pg.evaluate(check.PAGE)["bad"]:
                            rep.fail("sidan ryms inte i bredd", f"{step} {role}: {bad}")

            def photo_check():
                # Med programmets foton på servern ska storbilden visa ett under resan och när tåget är framme,
                # en ny version för varje station. Varje version fotograferas en gång. När någon har dragit i
                # nödbromsen ligger biljetten där fotot var.
                if not foton["hämtade"]:
                    return
                last = "[...document.querySelectorAll(\"img.tg-foto[data-photo^='foto:']\")].pop()"
                key = stage.evaluate(f"document.querySelector('.s-ride:not(.stopp), .s-arrive') ? ({last}?.dataset.photo ?? '') : null")
                if key is None or key in foton["sedda"]:
                    return
                step = stage.evaluate("document.documentElement.dataset.step || ''")
                if key == "":
                    if step not in foton["saknas"]:
                        foton["saknas"].add(step)
                        rep.fail("fotot saknas på storbilden", step)
                    return
                foton["sedda"].add(key)
                try:
                    stage.wait_for_function(f"(() => {{ const i = {last}; return i && i.dataset.photo === {json.dumps(key)} && i.complete && i.naturalWidth > 0 && i.classList.contains('ok'); }})()", timeout=4000)
                except Exception:
                    rep.fail("fotot laddas inte på storbilden", f"{step}: {key}")
                    return
                rep.counts["versioner av foton på storbilden"] += 1
                stage.wait_for_timeout(650)  # fotot tonar in
                _, resa, version = key.split(":")
                stage.screenshot(path=str(SHOTS / f"foto-resa{int(resa.split('.')[0]) + 1}-version{version}-storbild.png"))

            def caught_up():
                # Alla skärmar ska visa serverns läge inom tre sekunder.
                v = lage()["v"]
                deadline = time.time() + 3
                lag = []
                for name, pg in pages.items():
                    ph = next((x for x in phones if x.page is pg), None)
                    if ph and ph.offline_until:
                        continue
                    while True:
                        try:
                            got = int(pg.evaluate("document.documentElement.dataset.v || -1"))
                        except Exception:
                            got = -1
                        if got >= v or time.time() > deadline:
                            break
                        pg.wait_for_timeout(100)
                    if got < v:
                        lag.append(f"{name} visar {got}, servern {v}")
                return lag

            for turn, game in enumerate(GAMES):
                vote()
                host.click(f"button[data-do=setGame][data-game={game}]")
                host.wait_for_selector(f"button.game.on[data-game={game}]")
                if game == "latlinjen" and os.environ.get("STOLD") in ("0", "1"):
                    host.click(f"button[data-do=setSteal][data-on='{os.environ['STOLD']}']")
                    host.wait_for_selector(f"button.on[data-do=setSteal][data-on='{os.environ['STOLD']}']")
                if game == "latlinjen" and os.environ.get("MAL"):
                    host.click(f"button[data-do=setMal][data-n='{os.environ['MAL']}']")
                    host.wait_for_selector(f"button.on[data-do=setMal][data-n='{os.environ['MAL']}']")
                if game == "slutstation" and os.environ.get("RESOR"):
                    host.click(f"button[data-do=setResor][data-n='{os.environ['RESOR']}']")
                    host.wait_for_selector(f"button.on[data-do=setResor][data-n='{os.environ['RESOR']}']")
                if game == "slutstation" and os.environ.get("PROGRAM"):
                    host.click(f"button[data-do=setProgram][data-id='{os.environ['PROGRAM']}']")
                    host.wait_for_selector(f"button.on[data-do=setProgram][data-id='{os.environ['PROGRAM']}']")
                    LIMIT_S[game] = 720  # programmet har tre frågor på plats per resa och förklaringar vid ankomsten
                    fetch_photos()
                host.click("button[data-do=start]")
                started = time.time()
                last_v, last_change = -1, time.time()
                last_asked, asked_since, wait = '', time.time(), patience()
                clicks = 0
                while True:
                    step = host.evaluate("document.documentElement.dataset.step || ''")
                    if step.endswith(":end"):
                        break
                    if time.time() - started > LIMIT_S[game]:
                        rep.fail("kvällen blev inte klar i tid", f"{game} står i {step}")
                        break
                    # Någon pausade spelet. Då ligger pausen över allt annat på skärmarna, tills värden sätter i gång det igen.
                    resume = host.query_selector("button[data-do=paus][data-on='0']")
                    if resume:
                        rep.counts["pauser"] += 1
                        host.wait_for_timeout(RNG.randint(300, 3000))
                        resume.click(timeout=1500)
                        host.wait_for_timeout(200)
                        continue
                    # Värden väntar in lagen: stora knappen trycks först när steget har stått en stund,
                    # som en värd som ser att alla är klara. Ibland trycker värden på något annat.
                    # Ett steg kan ha flera klockor efter varandra, som ritarna i Kludd. Då börjar väntan om.
                    asked = step + host.evaluate("[...document.querySelectorAll('[data-ends]')].map((e) => e.dataset.ends).join()")
                    if asked != last_asked:
                        last_asked, asked_since, wait = asked, time.time(), patience()
                    patient = time.time() - asked_since > wait
                    if RNG.random() < 0.35 and (patient or RNG.random() < 0.1):
                        big = next(iter(usable(host, "button.big2[data-do]")), None)
                        others = usable(host)
                        target = big if big and RNG.random() < 0.75 else (RNG.choice(others) if others else None)
                        rep.note("värdsidan", host)
                        if target:
                            try:
                                what = target.get_attribute("data-do")
                                target.click(timeout=1500)
                                clicks += 1
                                rep.note("värdsidan", host, what or "")
                            except Exception:
                                pass
                    for act in [*(ph.act for ph in phones), *([table] if RNG.random() < 0.15 else [])]:
                        try:
                            act()
                        except Exception:
                            rep.counts["tryck som missade"] += 1
                    shoot(game)
                    photo_check()
                    v = lage()["v"]
                    if v != last_v:
                        last_v, last_change = v, time.time()
                    elif time.time() - last_change > 40:
                        rep.fail("kvällen står still", f"{game} i {step} i 40 sekunder")
                        host.screenshot(path=str(SHOTS / f"star-still-{game}.png"), full_page=True)
                        break
                    if RNG.random() < 0.08:
                        for lagging in caught_up():
                            rep.fail("en skärm kom inte ikapp", f"{game} {step}: {lagging}")
                shoot(game)
                ended = host.evaluate("document.documentElement.dataset.step || ''").endswith(":end")
                if foton["hämtade"] and ended:
                    # Varje resa i programmet ska ha visat sitt skarpa foto när tåget var framme.
                    sharp = {k.split(":")[1].split(".")[0] for k in foton["sedda"] if k.endswith(":5")}
                    if len(sharp) < foton["antal"]:
                        rep.fail("det skarpa fotot visades inte för alla resor", f"{len(sharp)} av {foton['antal']} resor: {sorted(foton['sedda'])}")
                results[game] = {"klar": ended, "sekunder": round(time.time() - started), "värdens tryck": clicks}
                for lagging in caught_up():
                    rep.fail("en skärm kom inte ikapp", f"{game} slutet: {lagging}")
                for ph in phones:
                    if ph.offline_until:
                        ph.ctx.set_offline(False)
                        ph.offline_until = 0
                        ph.page.wait_for_timeout(1500)
                if ended:
                    again(game)
                # Vartannat spel går de vidare från surfplattan. Annars spelar de en gång till, och värden avslutar med två tryck.
                if ended and turn % 2:
                    stage.tap("[data-rum=toLobby]")
                else:
                    if ended:
                        stage.tap("[data-rum=again]")
                        host.wait_for_function("!(document.documentElement.dataset.step || '').endsWith(':end')", timeout=5000)
                    host.click("button[data-do=endGame]")
                    host.click("button[data-do=endGame]")
                host.wait_for_selector("button[data-do=setGame]")
                stage.wait_for_selector(".fo")
            with urllib.request.urlopen(URL + "/logg", timeout=5) as r:
                log = r.read().decode()
            for ph in phones:
                ph.close()
            browser.close()
    finally:
        server.terminate()

    print(f"Robotspelare: {len(TEAMS)} lag, {len(TEAMS) + 2} mobiler, värd och storbild. Skärmbilder i {SHOTS}")
    for game, r in results.items():
        print(f"  {game:8} {'i mål' if r['klar'] else 'INTE i mål'} på {r['sekunder']} s, värden tryckte {r['värdens tryck']} gånger")
    print("  " + ", ".join(f"{k} {v}" for k, v in rep.counts.most_common()))
    print("  " + "\n  ".join(log.split("Så har spelen gått hem", 1)[-1].split("\n\n", 1)[0].splitlines()))
    if rep.toasts:
        print("Fel som servern svarade mobilerna (oftast tryck som kom efter att läget ändrats):")
        for text, n in rep.toasts.most_common(12):
            print(f"  {n:4}  {text}")
    for game in results:
        for where in ("mobilen", "värdsidan"):
            left = rep.seen.get((game, where), set()) - rep.used.get((game, where), set()) - DANGER
            if left:
                print(f"Syntes på {where} i {game} men trycktes aldrig: {', '.join(sorted(left))}")
    if not rep.errors:
        print("Inga fel.")
        return 0
    for kind, n in rep.errors.most_common():
        print(f"\nFEL {n} gånger: {kind}")
        for e in rep.examples[kind][:4]:
            print(f"    {e}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
