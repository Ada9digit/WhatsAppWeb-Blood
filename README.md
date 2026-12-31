<p align="center"><img src="assets/icon-256.png" width="128" alt="WhatsAppWeb-Blood logo"></p>

<h1 align="center">WhatsAppWeb-Blood</h1>

<p align="center"><b>WhatsApp Web as its own Windows app.<br>One private profile per account, privacy blur, a call window that behaves like picture-in-picture.<br>Written in <a href="https://github.com/anomalyco/blood">Blood</a>.</b></p>

<p align="center">
  <a href="https://github.com/Ada9digit/WhatsAppWeb-Blood/actions/workflows/blood.yml"><img src="https://github.com/Ada9digit/WhatsAppWeb-Blood/actions/workflows/blood.yml/badge.svg" alt="Build"></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-0078d4" alt="Windows 10/11">
  <img src="https://img.shields.io/badge/engine-WebView2-5e5ce6" alt="WebView2">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="License MIT">
</p>

<p align="center"><img src="docs/app-window.png" width="860" alt="WhatsAppWeb-Blood with the settings menu open"></p>
<p align="center"><sub>Pictures come from an automated test run with made-up account names; the QR code is blurred on purpose.</sub></p>

**Contents:** [Why](#why) · [Install](#install-windows-1011) · [First sign-in](#first-sign-in) · [Use](#use) · [The buttons](#the-buttons) · [The menu](#the-menu) · [Accounts](#accounts) · [Calls](#calls) · [Your data](#your-data) · [Troubleshooting](#troubleshooting) · [Uninstall](#uninstall) · [Honest notes](#honest-notes) · [Build](#build)

## Why

- **A real app, not a browser tab.** Its own window, its own taskbar icon, no browser started or needed. It hosts Microsoft WebView2, the engine already in Windows.
- **Privacy at a glance.** Blur contact names and photos, images and videos, message previews, the open chat and your camera background. Hover over a blurred item to reveal it.
- **Several accounts.** Each account has its own sign-in in its own folder; the round account button on the left switches between them and closes the current window, so only one account runs.
- **A call window you can put anywhere.** Frameless, always on top, not snapped by Windows: drag it to any edge, even partly off the screen. A red X closes it.
- **Follows Windows.** The title bar is dark or light like your system.
- **Small and checkable.** One program plus `WebView2Loader.dll`. Updates are checked against a SHA-256 file.

## Install (Windows 10/11)

Open **Command Prompt** (Win+R, type `cmd`) and paste this one line. It makes a `WhatsAppWeb-Blood` folder in your user folder, downloads the program and `WebView2Loader.dll` (they must stay together), and starts it:

```cmd
mkdir "%USERPROFILE%\WhatsAppWeb-Blood" & cd /d "%USERPROFILE%\WhatsAppWeb-Blood" & curl.exe -f -L -O https://raw.githubusercontent.com/Ada9digit/WhatsAppWeb-Blood/main/app/bin/WhatsAppWeb-Blood.exe && curl.exe -f -L -O https://raw.githubusercontent.com/Ada9digit/WhatsAppWeb-Blood/main/app/bin/WebView2Loader.dll && WhatsAppWeb-Blood.exe
```

Needs the WebView2 Runtime (part of Windows 11 and of current Windows 10). `WhatsAppWeb-Blood.exe doctor` says what is missing. Linux and macOS are not supported.

## First sign-in

1. Start the program. The WhatsApp Web sign-in page opens with a QR code.
2. On your phone open WhatsApp, then **Linked devices**, then **Link a device**, and scan the code. "Log in with phone number" on the page also works.
3. Leave "Stay logged in on this browser" ticked. The sign-in is kept for the next start.

## Move to Program Files

In the menu under **App**, press **Move to Program Files**. It copies the program to `C:\Program Files\WhatsAppWeb-Blood` (64-bit), makes Start Menu and desktop shortcuts, deletes the old program files from your user folder, and starts the app again. Windows asks for administrator permission; so does a later update. Your sign-ins stay in `%LOCALAPPDATA%`, so you do not scan the QR code again. Files you added to the old folder yourself are left alone.

## Use

```
WhatsAppWeb-Blood                        start (default account)
WhatsAppWeb-Blood --profile "Account 2"  start another account, with its own sign-in
WhatsAppWeb-Blood update                 check for a newer build and install it (SHA-256 checked)
WhatsAppWeb-Blood version                commit this build comes from
WhatsAppWeb-Blood shortcut               put a desktop shortcut with the logo
WhatsAppWeb-Blood profiles               list the added accounts
WhatsAppWeb-Blood doctor                 what is installed, where the data is
```

Account data lives in `%LOCALAPPDATA%\WhatsAppWeb-Blood`. To remove everything, delete that folder and the program.

## The buttons

Three round buttons sit at the bottom left, over WhatsApp Web:

| Button | What it does |
|---|---|
| **Download arrow** (top) | Shows your downloaded files |
| **Logo** (middle) | Opens and closes the settings |
| **Initial** (bottom) | Switches account. With one account it offers to add one, with two it switches straight to the other, with three or more it asks which. It never opens the settings |

Links in your chats open in your default browser, not inside the app.

## The menu

| Section | What it does |
|---|---|
| **Privacy** | "Blur everything" turns all five blurs on or off at once |
| **Blur** | Contact names, contact photos, images and videos, message previews, messages in the open chat. Hover to read or peek |
| **Calls** | Blur camera background (applies when a call starts), keep the call window on top, frameless call window |
| **Accounts** | Switch account, add one, open the data folder |
| **App** | Reload, About (version), Check for update |

The menu follows the light or dark theme of WhatsApp. Its actions use a `whatsappweb-blood:` link type registered for the current user (no admin needed).

## Accounts

<p align="center"><img src="docs/accounts.png" width="620" alt="Choosing between accounts"></p>

- Add one with **Add account** in the menu, or start `WhatsAppWeb-Blood --profile "Name"`.
- Each account keeps its own sign-in in its own folder. Switching closes the current window, so one account runs at a time and does not receive messages while another is open.
- The button and the list show each account's WhatsApp name. An account you have not opened yet keeps its folder name ("Account 2") until you open it once.

## Calls

A call opens in its own window. By default it stays on top of other windows and has no title bar: drag it by the top strip to any edge, even partly off the screen, and close it with the red X at the top right. Both options can be turned off in the menu and apply at once. Camera, microphone and notifications are allowed without asking each time.

## Your data

Everything is in `%LOCALAPPDATA%\WhatsAppWeb-Blood`: one `edge-*` folder per account (your sign-in), the list of accounts and their names, your call window settings, and `launch.log`. Nothing is sent anywhere by the program apart from the update check on GitHub (and the icon download for the shortcut).

## Troubleshooting

| Problem | What to do |
|---|---|
| Nothing happens on start | Run `WhatsAppWeb-Blood.exe doctor`, then look at `launch.log` |
| "WebView2Loader.dll is missing" | Run the install line again; the two files must be in the same folder |
| "WebView2 Runtime is not installed" | Install it from [Microsoft](https://go.microsoft.com/fwlink/p/?LinkId=2124703) |
| A menu button does nothing | Start the program once from its folder: that re-registers the link type |
| Update fails | Check the internet connection. Nothing is replaced unless the SHA-256 matches |
| Button shows "Account 2" instead of a name | Open that account once |

## Uninstall

Close the program, then delete `%USERPROFILE%\WhatsAppWeb-Blood` or `C:\Program Files\WhatsAppWeb-Blood` (program), `%LOCALAPPDATA%\WhatsAppWeb-Blood` (accounts and settings; this signs you out) and the desktop shortcut. To remove the menu link type: `reg delete HKCU\Software\Classes\whatsappweb-blood /f`.

## Honest notes

- **An unofficial wrapper.** Not made by, affiliated with or endorsed by WhatsApp or Meta. "WhatsApp" is their trademark.
- **What it reads.** A small page script (`extension/war.js`) adds the buttons and the blur. It reads your own account name (or number) to label the account button. That and the settings are stored only on your computer; the script sends nothing anywhere.
- **No ban guarantee.** It loads the official web client and automates nothing, which keeps the risk low, but nobody can promise an account will never be restricted. Do not use it with bots or bulk-messaging tools.
- **Memory.** WhatsApp Web itself is heavy: expect roughly 0.7 to 1 GB while the window is open, most of it the page's own process. The program asks WebView2 to use less while the window is minimized.
- **Downloads** go to the default Windows Downloads folder; there is no option to change it. The download list can be empty after a restart; the files stay in the folder. The updater replaces only the program, not `WebView2Loader.dll` (re-run the install line if it ever changes).
- **Pre-alpha toolchain.** Blood 0.0.26 is pre-alpha; the program works around its gaps with a small C file (`wv2.c`) for the window.

## Coming from an older version

Older builds started a browser and wrote a browser extension and helper scripts. They are not needed now. Close the program, then delete `extension`, `extension-*`, `*.ps1`, `helper.ver` and `top-error.txt` in `%LOCALAPPDATA%\WhatsAppWeb-Blood`, and any old test folders with the program. Keep the `edge-*` folders: they hold your WhatsApp sign-in. If you once set `WA_BROWSER`, it is no longer used (remove it with `reg delete HKCU\Environment /v WA_BROWSER /f`). Starting the new program once re-registers the menu link type to its own folder.

## Build

| File | What is in it |
|---|---|
| `main.blood`, `launcher.blood` | Command line, accounts, updates, shortcut |
| `core.blood`, `core_tests.blood` | Pure logic and its tests |
| `install.blood` | Move to Program Files and administrator steps |
| `wv2.c`, `wv2.blood` | The WebView2 window and call window |
| `extension/war.js` | Buttons, menu and blur inside the page (after editing: `python tools/gen_ext.py`) |
| `uitest/` | Drives the real window on a Windows runner (Actions, "ui-test", run by hand) |

`blood build` (Blood 0.0.26), tests with `blood test`. CI (Windows) downloads the WebView2 header and loader from the Microsoft.Web.WebView2 NuGet package, builds, puts the logo into the program, and commits the program, `WebView2Loader.dll` and an `.info` checksum file into `app/bin/`; the `update` command reads those. The earlier Rust version is in the history, last at commit `13c3e70`.

## License

MIT. See [LICENSE](LICENSE).
