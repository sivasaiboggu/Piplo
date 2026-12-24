# Piplo Browser

Plan a search in Pilot, save the passages you choose in Memory and compare them in TruthLens. Piplo 0.5 is a Windows evaluation build with reusable flows, isolated tabs and a local activity log.

[Get the latest evaluation build from Actions](https://github.com/sivasaiboggu/Piplo/actions/workflows/check.yml) · [Test results and limitations](https://github.com/sivasaiboggu/Piplo/blob/main/VERIFICATION.md)

### Earlier website preview

[Download for Windows](https://getpiplo.pages.dev/Piplo-Setup.exe) · [Try the web preview](https://getpiplo.pages.dev/app/) · [Installer checksum](https://getpiplo.pages.dev/SHA256.txt)

**Preview 0.4 · 24 December 2026**\
Windows 10 or 11, x64. This evaluation release has a self-signed development signature. Windows may show an unknown publisher warning. Installation and live browsing still need testing on Windows.

## Piplo 0.5 on main

The [Windows workflow](https://github.com/sivasaiboggu/Piplo/actions/workflows/check.yml) builds the current source. Its x64 evaluation artifact includes an unsigned installer and SHA-256. The separate website download above is still the 0.4 preview. Use a disposable Windows profile with public test content.

### Pilot

Choose the compass and select **Try example**. For a custom plan, enter your steps and select **Preview steps**. Review every destination, search term and permission. **Approve and run** starts only the displayed plan. You can type up to eight steps, one per line. On Windows, **Plan with Ollama** sends only your goal to the configured model to suggest steps. A suggestion must pass the same parser and needs your review. Websites cannot supply a plan through the page bridge.

```text
Search for solar panels
Save page
Checkpoint
Compare solar panels
```

Search sends the query to Mwmbl and Wikipedia. Save page stores up to five result excerpts, or up to 12,000 characters from a selection or page. **Checkpoint** pauses before the next action. **Compare** examines all saved sources in this space. Use **Pause** between actions or **Stop** to discard pending steps. Stop cannot recall a request already sent. Undo removes a saved item or closes an unchanged tab created by the run. It does not undo network requests or clear website fields.

On Windows, try **open https://example.org/**. While a plan runs, its new website tabs block top-level redirects to other addresses, pop-ups and downloads. A changed destination or failed load stops the plan. On an HTTPS test form, **fill city with Pune** targets a single visible, empty field. Other supported labels are Search, Subject, Company and Title. Check the address and text in the separate approval dialog. A site can see edits immediately. Pilot does not press Submit. Use only non-sensitive text. Avoid accounts, payment forms and secrets. Notes and draft values cannot be saved as reusable steps.

### Memory and TruthLens

In **Memory**, save a page, a selected passage, your space notes or a manually entered note. Memory holds up to 100 items per space, subject to browser storage capacity. It does not index your browsing history. Search by words, inspect the original excerpt and follow a citation to its tab or URL. Related sources share terms. A saved excerpt is a snapshot and the live page can change.

Select sources and open **TruthLens**. Enter a claim or topic to see matching passages, possible numerical or wording differences, and coverage by source host. With no selection this check uses the entire space. Missing matches do not disprove a claim. Similar words, negation and quantities can be misleading. Inspect the quotations and dates.

On Windows, choose up to six sources to ask a model. Review the prompt and up to 1,900 characters per source. **Ollama** uses the model in Settings. **Gemini** sends the reviewed text to Google using your model ID and API key for one request. Provider fees may apply. The key is removed from the input before review and is not saved in Piplo settings, Memory or the action log. The activity indicator names the provider. Answers are displayed as text. Check citations yourself.

### Flow Studio

Use **Flows → Start recording** and enter addresses or searches in the browser. Click the Recording indicator and finish. Browser redirects, clicks, form data and addresses with query strings or fragments are excluded. Review search terms and paths for private data. Preview a plan, name it and save. Up to 25 routines can be stored per space. Run them manually when needed. With **Save page** in a routine, later runs compare a local fingerprint of the captured excerpts. There is no background polling. The local activity log keeps the latest 100 events per space and can be cleared.

### Isolation and recovery

On Windows, **Privacy → Open isolated tab** uses a new temporary WebView2 profile, strict tracking prevention, HTTPS navigation and tighter restrictions on cross-host frames and web resources. Some canvas exports, hardware hints and graphics extensions are restricted. Isolation can break sites and cannot guarantee anonymity. It separates site storage between tabs. It does not partition every cookie by top-level origin within one tab. Normal tab URLs still appear in history. Enable **Require HTTPS** to apply HTTPS navigation to future visits in the window. InPrivate skips saving browser state.

Piplo mirrors the latest saved interface state locally for recovery from a damaged primary record. An interface renderer restart reloads the shell. Unsaved form data and running plans are not restored. **Settings → Check for updates** requests the latest stable GitHub release and offers a link for manual review. Nothing installs automatically.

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

The 0.4 website installer and Piplo.exe carry SHA-256 Authenticode signatures from the same self-signed development certificate. The [certificate fingerprint](https://getpiplo.pages.dev/SIGNER.txt) identifies the preview key. These signatures have no publicly trusted publisher verification or trusted timestamp. Do not add the certificate to Windows trust stores. The checksum detects a mismatch but cannot establish publisher identity. For evaluation, use a separate Windows profile and avoid sensitive accounts.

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

**Signing your own build** is optional. Set the PIPLO_SIGNING_THUMBPRINT environment variable to a code-signing certificate in the current user’s Windows certificate store and PIPLO_TIMESTAMP_URL to your provider’s timestamp URL. The script signs and verifies both executables with the Windows SDK SignTool. Use the -RequireTrustedSignature switch to make missing signing credentials fatal. Signing checks the timestamp, certificate thumbprint and Windows trust result for both files. Without credentials, ordinary builds remain unsigned. Keep keys and credentials out of the repository.

**Local preview** uses Python 3. Open the loopback address on port 8000 after starting the server.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

**Browser tests** start their own server. Set CHROME to an existing Chromium executable or AXE to a local axe-core script to customize the run. Screenshots go to the directory set by QA_DIR, which defaults to `qa`.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/verify.py
python tests/workbench.py
```

**Release checks** are documented in VERIFICATION.md in the source package. The 0.4 website installer was cross-compiled with Mono and NSIS. On a clean Windows test machine, run tests/windows.ps1 after build.ps1. The workflow also supports an optional local inference check through manual dispatch. See each run for results.

**Publishing** requires a fresh installer build before uploading the contents of `web` as the Cloudflare Pages root. To rebuild the guide after editing README.md, run `npm ci` and `npm run docs` with Node.js 22 or later. No JavaScript build step is required to serve the published files.

## Preview limits and credits

This preview denies camera, microphone and location requests. Some login popups and protected video may fail. Piplo has no automatic app updater, extension catalog, cloud sync, publicly trusted signing identity or independent security audit.

The filter bundle contains the unmodified [HaGeZi Multi LIGHT snapshot](https://getpiplo.pages.dev/app/filters/light.txt) from 23 December 2026 and [18 additional domains](https://getpiplo.pages.dev/app/filters/extra.txt). The snapshot has 103,288 entries and is distributed under [GPL-3.0](https://getpiplo.pages.dev/app/filters/COPYING.txt). See the [source notice](https://getpiplo.pages.dev/app/filters/NOTICE.txt) or [report a list issue upstream](https://github.com/hagezi/dns-blocklists/issues).

The interface uses Inter, Instrument Serif and Lucide. Licenses are bundled in `web/app/licenses`. The installer includes the WebView2 notices. Piplo’s original bird and frosted reveal draw inspiration from [Aspen](https://www.aspenbrowser.com/).

[Piplo homepage](https://getpiplo.pages.dev/) · [Online guide](https://getpiplo.pages.dev/guide/) · [Plain README](https://getpiplo.pages.dev/README.md)
