# Piplo Browser

Search inside Piplo, compare two pages and save the sources behind an answer. Built for Windows with vertical tabs, a local notebook and built-in ad and tracker filtering.

[Download for Windows](https://getpiplo.pages.dev/Piplo-Setup.exe) · [Try the web preview](https://getpiplo.pages.dev/app/) · [Installer checksum](https://getpiplo.pages.dev/SHA256.txt)

**Preview 0.4 · 24 December 2026**\
Windows 10 or 11, x64. This evaluation release has a self-signed development signature. Windows may show an unknown publisher warning. Installation and live browsing still need testing on Windows.

## Piplo Search

Type in the address bar or the new tab search field. Results appear **inside your Piplo tab**. Plain searches use Piplo by default, including when upgrading a previous Google configuration. You can select another engine in Settings. Enter a full web address to visit a site directly.

| Collection | Where the query goes |
| --- | --- |
| Web | Mwmbl and English Wikipedia |
| Wikipedia | English Wikipedia only |
| Code | GitHub public repositories |
| Books | Open Library |

Piplo requests results directly from the selected providers without sending browser cookies. They receive the query and connection information. If one Web provider fails, you can keep using the other provider’s results. Try another collection if a query returns few matches. Website links open in new Piplo tabs on Windows and in separate browser tabs in the web preview.

**Ask AI** sends a question and up to eight numbered snippets to your configured local Ollama model on Windows. In the web preview, the interface can use an already available on-device browser language model. If unavailable, it labels a matching source passage instead. The initial excerpt comes directly from a result. Check citations before relying on an answer.

**Save sources** keeps the links and any generated answer together in your current notebook. Bookmarks and history keep the search URL. Restoring the tab after closure lets you decide when to run the search again.

## Install or update

1. Check for .NET Framework 4.8 and the [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
2. Download the installer above. In PowerShell, run the following command from the download folder and compare the result to the published SHA-256. If they differ, discard the file.
3. Close any running copy of Piplo. If you trust the download, run the installer for your Windows account. Windows may display an unknown publisher warning.

```powershell
Get-FileHash .\Piplo-Setup.exe -Algorithm SHA256
```

The installer and Piplo.exe carry SHA-256 Authenticode signatures from the same self-signed development certificate. The [certificate fingerprint](https://getpiplo.pages.dev/SIGNER.txt) identifies the preview key. These signatures have no publicly trusted publisher verification or trusted timestamp. Do not add the certificate to Windows trust stores. The checksum detects a mismatch but cannot establish publisher identity. For evaluation, use a separate Windows profile and avoid sensitive accounts.

## Protection

Open a website in Piplo for Windows and select the **shield**. The counter resets on navigation. Embedded frames are included in the total. Expand **Blocked hosts** to see up to 40 distinct hosts.

| Mode | What it does |
| --- | --- |
| Standard | Blocks listed resources and embedded frames on unrelated sites. This is the default. |
| Strict | Adds rules that hide common ad containers, including slots inserted after the page loads. |
| Paused | Allows requests on this host. Choose Resume or a protection mode to turn filtering back on. |

**If part of a page disappears**, return to Standard first. If a sign-in or checkout still fails, try pausing for that site. Changes reload the active tab and apply to future requests on the same host in this window. Close the window to reset exceptions.

The release includes **103,306 distinct domain rules**. Direct visits remain available. Ads served with the site’s own content, sponsored posts and some video ads can still appear. The domain checker reports list membership only. A missing match tells you nothing about the safety of a site.

Piplo ships a fixed snapshot with each release. Updating the browser manually also installs the bundled list. There is no background subscription.

## Reading and research

1. Open an article. Select the **book** to see plain text, then use the minus and plus controls to change its size. Choose **Close reader** to return. Complex layouts may lose some text or formatting.
2. Open a second source and select **Split view**. Click a pane to make it active. Select the split control again to return to one page.
3. Select text or open **Research** on the page. Use **Compare with** for a second tab. Piplo ranks sentences by recurring terms and keeps the source links when you save passages to notes.
4. Use **Privacy → Clean a link** before sharing. Check the result on signed or time-limited URLs.

**Optional local Q&A** uses Ollama on Windows. Run a local model, enter its installed name in Settings, then ask a question in Research. Leave the name blank to disable Q&A. A request sends the question and up to 18,000 characters of page text to `127.0.0.1:11434`, or up to 9,000 characters per page for a comparison. Use a model you trust, avoid cloud-backed models for private content and check answers against the original pages.

## Spaces and privacy

Each space keeps its own tabs, notes and tasks. Use the space selector to switch projects. Bookmarks, history and website sign-ins are shared. Searches go to the provider you choose in Settings.

**Private windows** use a separate WebView2 InPrivate session and skip saving the interface’s tabs, notes and history. Downloads and files you export remain on disk. Sites and network providers may still see your activity.

**Storage** lives in `%LOCALAPPDATA%\Piplo\Data`. Uninstalling through Windows Settings leaves user data in place. Only remove that directory if you intend to erase the profile.

## Keyboard shortcuts

| Action | Windows |
| --- | --- |
| Focus the address bar | Ctrl + L |
| Open or close a tab | Ctrl + T or Ctrl + W |
| Reopen a closed tab | Ctrl + Shift + T |
| Next or previous tab | Ctrl + Tab or Ctrl + Shift + Tab |
| Reload or bookmark | Ctrl + R or Ctrl + D |
| Toggle sidebar or open notes | Ctrl + B or Ctrl + K |
| Show history or downloads | Ctrl + H or Ctrl + J |

## Web preview

The [interactive preview](https://getpiplo.pages.dev/app/) runs in your current browser. [Try an in-tab search](https://getpiplo.pages.dev/app/?q=solar%20system). Try spaces, tasks, notes, the focus timer, domain lookup and link cleanup. Paste text into Research to compare sources. External websites open in separate tabs. Request blocking, private windows, reader extraction and the Ollama integration require the Windows app.

The preview saves its own state in the current browser. Clearing site data removes it. It does not sync with the desktop app.

## Build and test

The Windows host in `native/Piplo.cs` runs the local interface and remote pages in separate WebView2 controls. Web messaging is disabled for remote pages. The shared interface lives in `web/app`. The product site and this guide are static files.

**Windows build** requires the .NET Framework compiler, PowerShell and NSIS 3. Run the command below from the source root. The script verifies the pinned WebView2 SDK 1.0.3537.50 package, builds the x64 host, then writes the installer and checksum under `web`.

```powershell
.\build.ps1
```

**Signing your own build** is optional. Set the PIPLO_SIGNING_THUMBPRINT environment variable to a code-signing certificate in the current user’s Windows certificate store and PIPLO_TIMESTAMP_URL to your provider’s timestamp URL. The script signs and verifies both executables with the Windows SDK SignTool. Without those settings, local builds remain unsigned. Keep keys and credentials out of the repository.

**Local preview** uses Python 3. Open the loopback address on port 8000 after starting the server.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

**Browser tests** start their own server. Set CHROME to an existing Chromium executable or AXE to a local axe-core script to customize the run. Screenshots go to the directory set by QA_DIR, which defaults to `qa`.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/verify.py
```

**Release checks** are documented in VERIFICATION.md in the source package. The published installer was cross-compiled with Mono and NSIS. The Windows build script, native network interception, profile isolation and Ollama integration still need a Windows test run.

**Publishing** requires a fresh installer build before uploading the contents of `web` as the Cloudflare Pages root. To rebuild the guide after editing README.md, run `npm ci` and `npm run docs` with Node.js 22 or later. No JavaScript build step is required to serve the published files.

## Preview limits and credits

This preview denies camera, microphone and location requests. Some login popups and protected video may fail. Piplo has no automatic app updater, extension catalog, cloud sync, publicly trusted signing identity or independent security audit.

The filter bundle contains the unmodified [HaGeZi Multi LIGHT snapshot](https://getpiplo.pages.dev/app/filters/light.txt) from 23 December 2026 and [18 additional domains](https://getpiplo.pages.dev/app/filters/extra.txt). The snapshot has 103,288 entries and is distributed under [GPL-3.0](https://getpiplo.pages.dev/app/filters/COPYING.txt). See the [source notice](https://getpiplo.pages.dev/app/filters/NOTICE.txt) or [report a list issue upstream](https://github.com/hagezi/dns-blocklists/issues).

The interface uses Inter, Instrument Serif and Lucide. Licenses are bundled in `web/app/licenses`. The installer includes the WebView2 notices. Piplo’s original bird and frosted reveal draw inspiration from [Aspen](https://www.aspenbrowser.com/).

[Piplo homepage](https://getpiplo.pages.dev/) · [Online guide](https://getpiplo.pages.dev/guide/) · [Plain README](https://getpiplo.pages.dev/README.md)
