import ctypes, ctypes.wintypes as wt, json, os, subprocess, sys, time, traceback, urllib.request
import websocket
from PIL import ImageGrab

u = ctypes.windll.user32
u.SetProcessDPIAware()
OUT = "uitest/out"; os.makedirs(OUT, exist_ok=True)
DATA = os.path.join(os.environ["LOCALAPPDATA"], "WhatsAppWeb-Blood"); os.makedirs(DATA, exist_ok=True)
log = open(OUT + "/shots.txt", "w", encoding="utf-8")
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

def grab(n):
    h = windows("WhatsAppWebBloodHost")[0][0]
    r = wt.RECT(); u.GetWindowRect(h, ctypes.byref(r))
    ImageGrab.grab((r.left + 8, r.top, r.right - 8, r.bottom - 8)).save(f"{OUT}/{n}.png")

def run():
    open(os.path.join(DATA, "profiles.txt"), "w").write("Account 2\nAccount 3\n")
    open(os.path.join(DATA, "names.txt"), "w", encoding="utf-8").write("default\tAkun Pribadi\nAccount 2\tAkun Kerja\nAccount 3\tAkun Toko\n")
    subprocess.run([os.path.abspath("whatsapprs.exe")], timeout=60)
    p = wait(main_page, 90); time.sleep(8)
    u.MoveWindow(windows("WhatsAppWebBloodHost")[0][0], 200, 20, 1100, 1000, True); time.sleep(3)
    click_el(p, "#war-gear"); time.sleep(2); grab("doc-settings")
    p.js("document.getElementById('war-panel').scrollTop=99999"); time.sleep(1); grab("doc-settings-bottom")
    click_el(p, "#war-gear"); time.sleep(1)
    click_el(p, "#war-acc"); time.sleep(2); u.SetCursorPos(900, 900); time.sleep(1); grab("doc-accounts")
    say("ok")

try:
    run()
except BaseException:
    say(traceback.format_exc()); shot("99-error")
finally:
    for h, _, _ in windows("WhatsAppWebBloodHost"): u.PostMessageW(h, 0x10, 0, 0)
    log.close()
