# Great Library Windows acceptance

Run on 15 December 2026 against `765e098555cfff2cd2ee3ecc1b73a66f38115d13` plus the local Great Library changes. The checklist follows [the UX plan](library-ux-plan.md) and [the 1.4.3 guide](living-library-143.md).

Tauri 2.13 built and launched on Windows build 26300 with WebView2 159.0.4402.55. Rust 1.100.1, MSVC 14.44.35207, and Windows SDK 10.0.26100.0 were set up inside the workspace. The debug build used the `local.realm.archmage.storage-smoke` identifier, a separate `REALM_SMOKE_PROFILE` UUID and WebView2 data folder, and the current production frontend. The prior Cargo and DNS blockers were resolved using the machine’s existing local proxy.

| Check | Result | Native evidence |
| --- | --- | --- |
| Tauri build and isolated launch | Pass | App opened at `http://tauri.localhost/`. The storage status pointed to the UUID-specific data root under the test build. |
| Initial window | Pass | Win32 and WebView2 both measured a 1280×720 client at 96 DPI and DPR 1. The window fit the 1920×995 work area. |
| Initial fit at 150% Windows display scaling | Fail | WebView2 measured 1280×618 CSS px at DPR 1.5. The client and title bar fit. The visible window frame extended 2 physical px past the work area on the left, right, and bottom. The UX plan requires the whole frame to fit. |
| Library at 1920×1080 CSS px | Pass | Four cabinets shared one baseline, the ribbon was hidden, and the gallery fit horizontally. |
| Editor at 1920×1080 CSS px | Pass | Centered 860 px sheet, side contents, and one-row header. |
| Library at 1280×720 CSS px | Pass | Two cabinet rows, visible ribbon and bottom navigation, and no horizontal gallery overflow. |
| Editor at 1280×720 CSS px | Pass | Centered 860 px sheet and controls visible in one row. |
| Library at 1093×614 CSS px | Pass | Two cabinet rows fit horizontally. The ribbon and bottom navigation remained visible. |
| Editor at 1093×614 CSS px | Pass | Centered sheet, side contents, and one-row header. |
| Library at 720×540 CSS px | Pass | One cabinet per row. All four ribbon controls fit on one line. |
| Editor at 720×540 CSS px | Pass | Sheet filled the 710 px content width beside the native scrollbar. The three header controls fit on one row. Contents opened as an overlay with no horizontal overflow. |
| Live resizing | Pass | Successive Win32 resizes changed the live app viewport through 1920, 1600, 1280, 1093, 900, and 720 px. None of 197 sampled gallery frames overflowed horizontally. Editor layout was checked while resizing the open page through the four target sizes. |
| Cabinet navigation | Pass | First and last ribbon buttons scrolled to the matching cabinet and updated `aria-current`. The experience smoke traversed all six spaces and returned to the open volume. |
| Windows reduced-motion preference | Fail | With the Windows Animation effects switch off and the Win32 client animation flag at 0, WebView2 still reported `prefers-reduced-motion: no-preference` after a full app restart. |
| Navigation, drag, and undo with reduced motion emulated in native WebView2 | Pass | Ribbon navigation used `instant` scrolling. The entry could be moved and then returned to its original shelf and order. |
| Drag-and-drop | Pass | WebView2 mouse input exercised below- and above-threshold movement, Escape, invalid release, and a successful cross-shelf drop. Storage confirmed the new shelf. The experience smoke moved a three-volume group. |
| Undo | Pass | Immediately choosing «Отменить» restored the exact original shelf ID and order key on disk. |
| Rendered version preview | Pass | Revision 2 showed a rendered heading and bold text. |
| Markdown source | Pass | «Исходник» exposed `## Старая версия` and `**выделен**`. |
| Cancel restore | Pass | The current page stayed at revision 3 with the same Markdown and ETag. |
| Confirm restore | Pass | Restoring revision 2 created revision 4 with the older body. The previous body remained available in revision 3. |
| Reopen and verify restored content | Pass | Closed the app window and waited for process exit. The same isolated profile reopened with the restored heading, Markdown, revision 4, and ETag. |
| NVDA announces shelf before books | Pass | NVDA 2026.3.2 with the Russian eSpeak voice announced «Полевые записки» as a level-four heading before the book buttons, and read the named add button. |
| NVDA speaks book names and descriptions | Pass | Both book titles, the form, page and word counts, and the fixture description «Заметки о леднике» appeared in NVDA’s speech output. |
| NVDA shelf navigation and focus return | Pass | Tab entered the shelf. In focus mode, Left and Right changed the focused spine, Enter opened it, and Escape returned focus to the original spine. |
| NVDA object menu navigation and focus return | Pass | The first command received focus. In focus mode, Down moved between commands, Enter opened cabinet settings, and Escape dismissed the object menu and restored focus to the trigger. |
| NVDA editor navigation and focus return | Pass | Enter opened the contents overlay and Escape returned focus to its toggle. Escape returned focus from the link form to the editor and then back to the original spine. |

### Reproduce the reduced-motion failure

1. Launch the isolated Tauri build. In Windows Settings, open **Accessibility → Visual effects** and turn **Animation effects** off.
2. In WebView2 DevTools, evaluate `matchMedia('(prefers-reduced-motion: reduce)').matches`. Close and reopen the app with the same test profile and evaluate again.
3. Expected `true` with effects off. Observed `false` on WebView2 159.0.4402.55, including after restart with the system switch off and `SPI_GETCLIENTAREAANIMATION` returning `0`. This reproduces at the media-query boundary. Emulating `reduce` in the same native WebView2 made the ribbon, drag, and undo checks pass. The original Windows animation settings were restored after the checks.

### Reproduce the 150% startup frame overflow

1. On a 1920 px wide desktop, set **Windows Settings → System → Display → Scale** to **150%**. On the test display the work area measured 1920×971 physical px at this scale.
2. Launch a fresh app process. Measure the visible frame with `DwmGetWindowAttribute` and `DWMWA_EXTENDED_FRAME_BOUNDS`. Compare it with the monitor work area from `GetMonitorInfo`. Both rectangles use physical desktop coordinates.
3. Observed frame edges left −2, top 0, right 1922, bottom 973. Expected edges within the work area of left 0, top 0, right 1920, bottom 971. The app reduced its client height to 618 CSS px. The desktop was restored to 100% after the check.

### Smoke runs and artifacts

- [Storage smoke](../tests/native/storage-smoke.mjs) passed both isolated launches, including formatted Markdown on disk, PNG insertion, version history access, moving a page to trash, and recovering it.
- [Experience smoke](../tests/native/experience-smoke.mjs) passed both launches, including cabinet and shelf settings, grouped dragging, volume order, returning to an open volume across spaces, and persistence. Its capture output was redirected to the test artifacts directory.
- Native screenshots, version history captures, the NVDA utterance excerpts, and the machine-readable result are in `test-results/native-library/`. The gallery and editor captures were visually reviewed at each requested size. Native viewport sizes came from actual Win32 window resizes and WebView2 measurements.
- The production frontend build, 16 Vitest tests, and 21 Playwright tests passed. The browser preview provided supplemental results for the loading, busy, and write-error states.
