# Piplo 0.4 verification

## Release package

The Windows x64 executable was cross-compiled using Mono 6.12 and the pinned WebView2 SDK. NSIS 3.11 produced a per-user installer. The unpacked executable, loader, WebView2 libraries, notices and bundled interface were compared byte for byte with the build inputs. The local landing page served the same installer.

## Filter checks

The compiled Windows assembly was loaded under Mono. For every one of the 103,306 rules, HostChecks.cs tested a matching subdomain on an unrelated page and an exception when that domain was the page itself. Other checks covered deceptive suffixes, case, trailing dots, unsafe URL schemes and JSON decoding. These are matching tests. They do not measure real-world ad coverage.

Chromium rendered a fixture containing ordinary text, an ad slot and a delayed slot. Strict hid both slots and kept the ordinary content visible. Reader extraction returned the visible text. The test suite also checked domain lookup without navigation and link cleanup with repeated parameters and anchors.

## Browser interface

Playwright checked widths of 360, 390, 430, 768, 1024, 1440 and 1920 pixels. Screenshots in the source package include the landing page, interactive preview, guide and selected panels. The desktop landing page, guide and browser home each reported zero violations for the selected axe-core rules. This automated check does not replace manual accessibility review.

The workflow suite exercised the animated bird, frost mask, touch, reduced motion, panels, tasks, spaces, notes, export, local persistence, timer, search links, recovery of closed tabs, bookmarks and dialogs. Desktop messages were simulated to check two-pane layout, loading and retry, escaped titles and text, reader controls, protection modes, blocked request counters, comparison, private window commands and private interface storage.

## Search and questions

The in-tab flow was checked against live responses from Mwmbl, Wikipedia, GitHub and Open Library. The automated tests use fixed data to avoid flaky network dependencies. They check search migration, in-tab navigation, unsafe link rejection, HTML escaping, source saving, tab restoration, the unsupported-model fallback and the Windows message format for an answer with citations. The AI response in the protocol test is simulated. No end-to-end model inference was validated.

## Windows checks still required

1. Verify startup, upgrade, shortcuts, navigation, resizing, display scaling, file downloads and uninstall on Windows 10 and 11 x64.
2. With a controlled fixture, inspect the real WebView2 network log for third-party scripts and frames. Verify direct navigation, pause and resume, per-window settings and Strict mode.
3. Check private-session cookie isolation, profile cleanup, tab switching during article extraction, and Ollama with a locally installed model.
4. Run build.ps1 on Windows. Obtain a trusted publisher signature and independently review any build intended for everyday browsing.

The application and installer were signed with the same self-signed development certificate. Both signatures were verified against that certificate using osslsigncode. No public CA trust or secure timestamp is claimed. The WebView2 runtime and Windows installer did not run in the Linux build environment.
