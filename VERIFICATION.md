# Piplo 0.5 evaluation

[Windows run for 0274ac2](https://github.com/sivasaiboggu/Piplo/actions/runs/51614008326) passed on a GitHub-hosted Windows runner. Check the [workflow history](https://github.com/sivasaiboggu/Piplo/actions/workflows/check.yml) for subsequent revisions and their separate evaluation artifacts.

- The .NET Framework host and NSIS x64 setup built successfully. CI checked the installer checksum and compared the browser download with the build output.
- HostChecks exercised all 103,306 domain rules, first-party exceptions, message decoding and URL policy.
- RuntimeChecks drove the actual WebView2 controls with a controlled site. It checked the disabled website bridge, request blocking, text capture, ordinary and isolated profile storage, draft review before filling City, and the contents of a downloaded file.
- A real Ollama server running smollm2:135m received a fixture through the browser Research interface and returned a nonempty answer. This is a transport and inference check. It does not measure answer quality, planning accuracy or correctness of citations.
- Chromium automation tested the landing page, tour, reduced motion, touch and browser workflows. Pilot, Memory, TruthLens and Flows used fixed search results and simulated native messages to exercise permission decisions, stale documents, provider selection, cancellation, recovery and private storage. Gemini traffic was simulated. No Google key is required by CI.

[Windows run for d98ab00](https://github.com/sivasaiboggu/Piplo/actions/runs/51614986493) passed the full suite with live inference and the additional installer check. CI installs the built package on the disposable runner, compares its contents against the inputs, launches and closes the browser and checks removal of application files, shortcuts and the uninstall entry. The installer test refuses to run outside hosted CI. Trigger the workflow manually to include live local inference. Ordinary pushes skip the model download unless a main commit includes `[test-ollama]`.

## Before a trusted release

The CI installer is unsigned. A publisher certificate, trusted timestamp, clean Windows 10 and 11 hardware checks, upgrade and rollback testing, independent security review and live testing of any cloud provider are still outstanding. Check display scaling, crash recovery, permissions, isolation, network behavior, site compatibility and private session cleanup before using sensitive accounts. Third-party requests and fingerprinting have multiple channels. The fixtures only cover specified features.

# Historical Piplo 0.4 verification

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
