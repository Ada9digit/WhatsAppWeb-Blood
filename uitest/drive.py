import ctypes, ctypes.wintypes as wt, json, os, subprocess, sys, time, traceback, urllib.request
import websocket
from PIL import ImageGrab

u = ctypes.windll.user32
u.SetProcessDPIAware()
OUT = "uitest/out"; os.makedirs(OUT, exist_ok=True)
DATA = os.path.join(os.environ["LOCALAPPDATA"], "WhatsAppWeb-Blood"); os.makedirs(DATA, exist_ok=True)
log = open(OUT + "/result.txt", "w", encoding="utf-8")
def say(*a):
    t = " ".join(str(x) for x in a); print(t, flush=True); log.write(t + "\n"); log.flush()
def check(name, ok, extra=""):
    say("PASS" if ok else "FAIL", name, extra)
def shot(n): ImageGrab.grab().save(f"{OUT}/{n}.png")
def read(n):
    try: return open(os.path.join(DATA, n), encoding="utf-8").read()
    except OSError: return ""
def wait(f, secs=40):
    end = time.time() + secs
    while time.time() < end:
        try:
            v = f()
            if v: return v
        except Exception: pass
        time.sleep(0.5)
    return None

def windows(cls=None):
    res = []
    @ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)
    def cb(h, l):
        c = ctypes.create_unicode_buffer(200); u.GetClassNameW(h, c, 200)
        t = ctypes.create_unicode_buffer(300); u.GetWindowTextW(h, t, 300)
        if u.IsWindowVisible(h) and (cls is None or c.value == cls): res.append((h, c.value, t.value))
        return True
    u.EnumWindows(cb, 0)
    return res

def targets():
    return [t for t in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=3)) if t["type"] == "page"]
class Page:
    def __init__(self, t):
        self.ws = websocket.create_connection(t["webSocketDebuggerUrl"], timeout=20); self.n = 0
    def call(self, m, **p):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": m, "params": p}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get("id") == self.n: return r.get("result", {})
    def js(self, e, gesture=True):
        return self.call("Runtime.evaluate", expression=e, returnByValue=True, userGesture=gesture).get("result", {}).get("value")

def main_page():
    for t in targets():
        if t["url"].startswith("https://web.whatsapp.com"):
            p = Page(t)
            if p.js("!window.opener && !!document.getElementById('war-acc')"): return p
    return None

def click_screen(x, y):
    u.SetCursorPos(int(x), int(y)); time.sleep(0.3)
    u.mouse_event(2, 0, 0, 0, 0); time.sleep(0.05); u.mouse_event(4, 0, 0, 0, 0); time.sleep(0.5)
def click_el(p, sel):
    h = windows("WhatsAppWebBloodHost")[0][0]
    u.SetForegroundWindow(h)
    r = p.js(f"(()=>{{const r=document.querySelector({sel!r}).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,devicePixelRatio]}})()")
    at = wt.POINT(int(r[0] * r[2]), int(r[1] * r[2])); u.ClientToScreen(h, ctypes.byref(at))
    click_screen(at.x, at.y)

def hosts(): return [l for l in read("launch.log").splitlines() if l.startswith("wv2 host ") and " data=" in l]
def active(): return hosts()[-1].split(" data=")[0][len("wv2 host "):] if hosts() else ""

def browser_opened(mark):
    ps = f"(Get-CimInstance Win32_Process | Where-Object {{ $_.CommandLine -like '*{mark}*' -and $_.CommandLine -notlike '*embedded-browser-webview*' -and $_.Name -notlike 'powershell*' }}).Name"
    def f():
        o = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True).stdout.strip()
        return o or " | ".join(t for _, _, t in windows() if "Example Domain" in t)
    return wait(f, 25)

def kill_browser():
    subprocess.run(["taskkill", "/F", "/IM", "msedge.exe"], capture_output=True); time.sleep(3)

def run():
    open(os.path.join(DATA, "profiles.txt"), "w").write("Account 2\n")
    exe = os.path.abspath("whatsapprs.exe")
    subprocess.run([exe], timeout=60)
    p = wait(main_page, 90)
    if not p:
        try:
            say(json.dumps([(t["type"], t["url"][:90]) for t in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=5))]))
            main_page(); say("main_page found nothing")
        except Exception:
            say(traceback.format_exc())
        say(subprocess.run(["powershell","-NoProfile","-Command","Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" | Select-Object -First 1 -ExpandProperty CommandLine; netstat -ano | findstr 9222"],capture_output=True,text=True).stdout[:3000])
        shot("00-nothing"); say(read("launch.log")); raise SystemExit("no page with the account button")
    time.sleep(6); shot("01-start")
    say("version of page:", p.js("location.href"))
    check("starts on default", active() == "default", active())
    check("label before a name is known", p.js("document.getElementById('war-acc').title") == "Account 1", p.js("document.getElementById('war-acc').title"))

    p.js("""(()=>{let s=window.localStorage; if(!s){const f=document.createElement('iframe');document.body.append(f);s=f.contentWindow.localStorage}
            s.setItem('me-display-name','"Renaldi Uji"');return true})()""")
    ok = wait(lambda: "default\tRenaldi Uji" in read("names.txt"), 20)
    title = p.js("document.getElementById('war-acc').title")
    check("button shows the account name", title == "Renaldi Uji", title)
    check("name stored for the other accounts", bool(ok), repr(read("names.txt")))
    shot("02-name")

    click_el(p, "#war-acc")
    switched = wait(lambda: active() == "Account 2", 30)
    check("2 accounts: one click switches", bool(switched), active())
    p = wait(main_page, 90); time.sleep(5)
    check("old window closed", len(windows("WhatsAppWebBloodHost")) == 1, len(windows("WhatsAppWebBloodHost")))
    check("no settings panel after switching", p.js("document.getElementById('war-panel').hidden") is True)
    shot("03-account2")
    click_el(p, "#war-acc")
    back = wait(lambda: active() == "default", 30)
    check("one click switches back", bool(back), active())
    p = wait(main_page, 90); time.sleep(5)

    open(os.path.join(DATA, "profiles.txt"), "w").write("Account 2\nAccount 3\n")
    p.ws.close()
    for h, _, _ in windows("WhatsAppWebBloodHost"): u.PostMessageW(h, 0x10, 0, 0)
    time.sleep(4); subprocess.run([exe], timeout=60)
    p = wait(main_page, 90); time.sleep(5)
    click_el(p, "#war-acc"); time.sleep(1.5); shot("04-chooser")
    items = p.js("[...document.querySelectorAll('#war-pick button .war-t')].map(e=>e.textContent)")
    check("3 accounts: asks which", items == ["Account 2", "Account 3"], items)
    check("chooser does not open settings", p.js("document.getElementById('war-panel').hidden") is True)
    check("nothing switched yet", active() == "default", active())
    click_el(p, "#war-pick button:nth-child(2)")
    third = wait(lambda: active() == "Account 3", 30)
    check("chooser switches to the picked one", bool(third), active())
    p = wait(main_page, 90); time.sleep(5)
    click_el(p, "#war-acc"); time.sleep(1.5); shot("05-chooser-names")
    items = p.js("[...document.querySelectorAll('#war-pick button .war-t')].map(e=>e.textContent)")
    check("chooser shows stored names", items == ["Renaldi Uji", "Account 2"], items)
    p.js("document.body.click(); document.getElementById('war-pick').remove()")

    check("download button is there", p.js("!!document.getElementById('war-dl')"))
    folder = os.path.join(os.environ["USERPROFILE"], "Downloads")
    p.js("(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['uji']));a.download='uji-unduhan.txt';document.body.append(a);a.click();return true})()")
    got = wait(lambda: os.path.exists(os.path.join(folder, "uji-unduhan.txt")), 20)
    check("a download is saved to Downloads", bool(got))
    time.sleep(2); shot("06a-downloaded")
    p.ws.close()
    for h, _, _ in windows("WhatsAppWebBloodHost"): u.PostMessageW(h, 0x10, 0, 0)
    time.sleep(4); subprocess.run([exe], timeout=60)
    p = wait(main_page, 90); time.sleep(5)
    shot("06b-before-button")
    click_el(p, "#war-dl"); time.sleep(3); shot("06c-list")
    check("app stays on WhatsApp after the button", p.js("location.host") == "web.whatsapp.com")
    click_el(p, "#war-dl"); time.sleep(2); shot("06d-closed")

    kill_browser()
    before = len(targets())
    p.js("(()=>{const a=document.createElement('a');a.href='https://example.com/newtab-link';a.target='_blank';a.rel='noopener noreferrer';document.body.append(a);a.click();return true})()")
    got = browser_opened("newtab-link"); time.sleep(3); shot("06-link")
    check("chat link opens in the default browser", bool(got), got)
    check("no window inside the app for it", not windows("WhatsAppWebBloodCall") and len(targets()) == before, len(targets()))
    kill_browser()
    p.js("location.href='https://example.org/samewindow-link'")
    got = browser_opened("samewindow-link"); time.sleep(3)
    check("same-window link opens outside", bool(got), got)
    check("app stays on WhatsApp", p.js("location.host") == "web.whatsapp.com", p.js("location.href"))
    kill_browser()
    p.js("window.open('about:blank','x').location.href='https://example.net/blank-then-link'; true")
    got = browser_opened("blank-then-link")
    check("blank window then link opens outside", bool(got), got)
    gone = wait(lambda: not windows("WhatsAppWebBloodCall"), 10)
    check("its empty window is closed", bool(gone), len(windows("WhatsAppWebBloodCall")))
    for h, c, t in windows():
        if "Edge" in t: u.ShowWindow(h, 6)

    for n, url in (("07-call-blank", "about:blank"), ("08-call-url", "https://web.whatsapp.com/call-test")):
        u.SetForegroundWindow(windows("WhatsAppWebBloodHost")[0][0])
        p.js(f"window.__c=window.open('{url}','call{n}','width=480,height=700'); true")
        w = wait(lambda: windows("WhatsAppWebBloodCall"), 30)
        check(f"call window opens ({url})", bool(w))
        time.sleep(5)
        x = windows("WhatsAppWebBloodClose")
        check("it has an X", len(x) == 1, len(x))
        shot(n)
        if x:
            r = wt.RECT(); u.GetWindowRect(x[0][0], ctypes.byref(r))
            c = wt.RECT(); u.GetWindowRect(w[0][0], ctypes.byref(c))
            check("X is inside the top right of the call window", c.left < r.left and r.right <= c.right and c.top <= r.top < c.top + 60 and c.right - r.right < 40, (r.left, r.top, r.right, r.bottom, c.left, c.top, c.right, c.bottom))
            u.MoveWindow(w[0][0], c.left - 300, c.top + 40, c.right - c.left, c.bottom - c.top, True); time.sleep(1)
            m = wt.RECT(); u.GetWindowRect(x[0][0], ctypes.byref(m))
            check("X moves with the window", m.left == r.left - 300 and m.top == r.top + 40, (m.left, m.top))
            click_screen((m.left + m.right) / 2, (m.top + m.bottom) / 2)
            gone = wait(lambda: not windows("WhatsAppWebBloodCall") and not windows("WhatsAppWebBloodClose"), 10)
            check("X closes the call window", bool(gone))
    check("main window still open", len(windows("WhatsAppWebBloodHost")) == 1)
    shot("09-end")

try:
    run()
except BaseException:
    say(traceback.format_exc()); shot("99-error")
finally:
    say("--- launch.log ---"); say(read("launch.log"))
    for h, _, _ in windows("WhatsAppWebBloodHost"): u.PostMessageW(h, 0x10, 0, 0)
    log.close()
