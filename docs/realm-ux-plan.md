# Realm design and UX plan

17 December 2026 · Review of Realms of Mastery at `caccb03` · Implementation and review

## 18 December 2026 update

The interface cleanup in commit `6a795de` established the bottom navigation bar as the sole way to select a space from the Hall. Book creation begins on the destination shelf. The cabinet navigation ribbon, effects settings, particles, sound and diagnostic controls were removed. The review below records the earlier design and its implementation history.

Current screenshots are available for the [desktop Hall](realm-ux-review/clean-hall-1280.png), [compact desktop Hall](realm-ux-review/clean-hall-1024.png), [landscape Hall](realm-ux-review/clean-hall-720.png), [phone Hall](realm-ux-review/clean-hall-390.png), [desktop library](realm-ux-review/clean-library-1024.png) and [phone library](realm-ux-review/clean-library-390.png).

**Start with the path from an idea to a saved page.** A writer should be able to create a book, type immediately, tell where the text is saved, recover a mistake and find the same page tomorrow. Fix the recovery failure first. Then improve writing and navigation before expanding the other rooms.

Keep the illustrated Hall, direct access to all six spaces, wooden cabinets, individual bindings and light paper. These give Realm a recognizable identity and help people remember where they put things. Keep the existing empty profile, keyboard shelf traversal, move undo, version history and in-session return to an open page.

## Implementation record

The sections below preserve the original findings and acceptance criteria. The original review uses the earlier screenshots. See the updated screenshots below for comparison.

| Phase | Changes in this workspace | Remaining checks |
| --- | --- | --- |
| 1 · Recovery | Copy current plain text after rejected formatting, manual clipboard fallback, retry on write failure, page undo and whole-book Trash from the reader and shelf. | Test with real data copies on two updated devices. |
| 2 · Editing and travel | New pages receive focus. Blank paper has a writing cue. Browser history tracks collection, book and sync views. The empty book action uses explicit colors. | Exercise system Back and the virtual keyboard on a phone. |
| 3 · Finding books | Focus the search field to browse a compact title list and resume the last page. Results include location, combine single-page duplicates and support arrows, Enter and Escape. The first entry action and form descriptions guide creation. | Compare retrieval with the shelf view in a usability study. The list is a shortcut for opening books. Rearrangement stays on the shelves. |
| 4 · Small screens | Tablet destinations use the list layout. Phone formatting has an expandable «Ещё» group. «Режим письма» frees space by hiding the dock. The page menu shows full titles. | Check real keyboard, rotation, large text, touch selection and safe areas. |
| 5 · Appearance | Shared gold buttons, improved contrast, form sizing, focus states and text hierarchy. | Full contrast review of all bindings, screen-reader checks and a final visual pass on multiple displays. |
| 6 · Sync | Local storage explanation, grouped setup, session reminders, progress and conflict titles. Comparison highlights lines absent from the other version. | Test a private live repository separately. The line comparison does not detect reordered or repeated identical lines. |
| 7 · Spaces and access | Forge and Mastery can save a draft as a new page in an existing book. Observatory lists live page links and labels the example. Companion checks platform availability. Motion, sound and ember settings persist. Windows startup reserves a frame margin. | Recheck actual Windows scaling, monitor changes, NVDA, floating companion controls and performance on representative hardware. |

### Book recovery and compatibility

Use the book menu on a spine or «Действия страницы» in the reader, then choose «Удалить книгу…». Confirm the title, shelf and page count. «Вернуть» undoes the change immediately. «Корзина» works after restarting. An empty book can be discarded. A volume can be discarded independently. The command is unavailable on a whole collection of volumes.

This is reversible removal. The book's placement stores an optional `trashedPages` map of page IDs and revisions. Browser and Windows retain page files, history and attachments and hide the book and its pages from the active catalog. A change to page membership or revision since deletion raises a notice. A previously trashed page stays separate. When the shelf is missing, choose a new one at restoration.

**Update both devices before syncing a discarded book.** Older Windows builds reject unknown placement fields and older browser builds may still display the book. Trashing a book does not erase its files from local or GitHub storage.

### Scope of verification

Use isolated profiles and sample notes. The tests use a simulated remote repository. No credentials or user library contents are required. The five-person study, a full design-system review, a physical mobile keyboard session and a live account sync remain open. Keep broader feature decisions from section 5 for that study.

### Verification on 17 December 2026

- TypeScript and Vite build passed. All 16 frontend unit tests passed. All 33 Edge tests passed across two final groups (17 and 16). The groups cover 10, 100 and 500 books, history, tablet label overlap, immediate keyboard entry, rejected paste recovery, whole-book restoration and syncing through a simulated GitHub endpoint.
- Rust tests passed (16 passed, 1 optional timing test ignored). The new test syncs a discarded book to a second temporary store and restores it with the original pages intact.
- A WebView2 smoke run initially timed out waiting for an image. The restored Markdown and PNG were present on disk. A separate run passed creation, formatting, restart, PNG display, version history, page Trash and restoration. Interactive whole-book checks ran in Edge.
- The local Pages update test passed, covering unsaved edits, offline reopening and other tabs. No deployment was performed.

**Updated screenshots** · [Book deletion](realm-ux-review/after-delete.png) · [Trash](realm-ux-review/after-trash.png) · [Writing](realm-ux-review/after-editor.png) · [Finding a book](realm-ux-review/after-search.png) · [Tablet Hall](realm-ux-review/after-tablet.png) · [Sync](realm-ux-review/after-sync.png)

## Evidence and scope

I used the existing `dist` build in Edge through Playwright with isolated browser storage and sample text. I visited all six spaces and exercised creation, editing, search, deletion, room switching, browser history, reload and the unconnected sync screen. The review covered 1280×720 desktop and simulated touch layouts at 320×568, 390×844, 768×1024 and 844×390. I also measured the Hall labels at intermediate widths.

The observations below distinguish behavior reproduced in Edge, findings from source, and earlier Windows results. Proposed designs and targets need user testing. This review did not exercise physical phone keyboards, native Windows, screen readers, a live GitHub account or an installed offline update. The eight original images show the UI before these changes.

Use this alongside the [library requirements](great-library-requirements.md), [existing library backlog](library-ux-plan.md), [1.5 gallery review](living-library-150.md) and [Windows acceptance report](library-windows-acceptance.md). Keep prior acceptance results there. In particular, the cabinet materials, overflow handling and focus navigation have already received work.

## 1. Protect the writer and remove immediate obstacles

Ship these as separate changes. A and B address recovery. B2 adds whole-book deletion and requires browser, Windows and sync support. C and D can proceed independently. E needs a decision about local storage for temporary work.

### A · Recover the visible draft when formatting fails

[See the rejected paste](realm-ux-review/draft-recovery.png) · [Editor state and error actions](../src/ui/StoredLibrary.tsx) · [Markdown conversion](../src/storage/markdown.ts)

**Reproduced.** Save “Existing”. Paste a rich paragraph followed by a nested list and a final paragraph. Realm shows the pasted text and advises using source Markdown. Selecting «Скопировать Markdown» passed only “Existing” to the instrumented clipboard. The visible text was still in the editor. The copy action reads the last successful serialization, which can be older than the visible draft.

- Keep the last valid version intact. On conversion failure, offer «Скопировать текущий текст» using the live editor and explain that formatting will be omitted. If clipboard access fails, show selectable text. Keep recovery available while editing.
- Offer an explicit way to undo the unsupported change or simplify the list with a preview. Reserve «Повторить» for errors a retry can resolve. Distinguish a conversion failure from a failed write.
- **Pass when** the copied text contains the parent, child and trailing paragraph, including further typing after the error. Verify denied clipboard access, undo, room switching, saving again and reopening. A failed copy must never report success.

### B · Make an empty book usable and page deletion reversible

[After moving the only page to Trash](realm-ux-review/empty-book.png) · [Reader styles](../src/ui/living-library.css)

**Measured.** «Создать первую страницу» uses 13 px text in `#332d29` on `#261c26`, about **1.21:1** contrast. After deleting the last page, the empty book remains on its shelf. On a phone the contents panel is closed, leaving this nearly invisible action.

- Give the button explicit text and surface colors. Add «В этой книге пока нет страниц». After deletion, name the page and offer «Вернуть» beside the message. Keep Trash available later. Show the parent book alongside repeated titles in Trash.
- **Pass when** a keyboard or touch user can create a replacement or restore the original from this screen. Check first, last and middle pages. Restore the original page identity and text, move focus predictably, and measure at least 4.5:1 for the button text.

### B2 · Delete a whole book and restore it from Trash

**Current behavior.** The [shelf menu](../src/ui/CollectionRoom.tsx) excludes books from deletion. The reader can move individual pages to Trash. [Windows storage](../src-tauri/src/furniture.rs) explicitly rejects whole-book deletion, and [browser storage](../src/storage/browser.ts) needs a way to preserve the book and its pages together.

- Add «Удалить книгу…» to the shelf menu (right-click or ⋯) and the reader menu. Label the existing page action «Удалить страницу…». Allow deletion of empty and populated books without requiring users to remove pages first.
- Show the title, location and number of pages in the confirmation. Offer «Отмена» and «Переместить книгу в корзину», with Cancel focused by default. Save pending edits first. If saving fails, keep the book open and the draft intact.
- Move the book and its active pages to Trash as one recoverable item. Remove them from shelves, search and recent shortcuts. Return focus to the next book or the shelf’s add button. Offer immediate «Вернуть» and later restoration from Trash.
- Restore the original IDs, binding, page order, links, attachments and version history. Keep previously trashed pages in Trash. If the original shelf is gone, ask where to restore the book. Deleting one volume must leave its siblings intact.
- **Pass when** cancel, delete, undo and restore work for empty and multi-page books on Windows and web, including after restart. Test duplicate titles, interrupted writes, offline deletion followed by sync and a conflicting edit on another device. Verify that no partial deletion or silent overwrite occurs.

### C · Let people write immediately

[320 px editor](realm-ux-review/editor-phone.png) · [Creation flow](../src/ui/CollectionRoom.tsx) · [Editor](../src/ui/Grimoire.tsx)

**Reproduced.** After creating a book with the default open option, focus was on the document body. Typing without clicking produced no text. An empty sheet has no cue about where typing starts.

- Focus the editable body once a newly created page is ready. Add a short, unsaved placeholder such as «Начните писать…». Make blank paper below the last line a useful tap target. Preserve selection during toolbar use and background saves.
- **Pass when** submitting with Enter and typing immediately writes the first characters exactly once. On touch, verify the caret stays visible above the keyboard. Opening an existing book to read should leave the keyboard closed.

### D · Separate the Hall destinations on tablets

[Portrait tablet](realm-ux-review/hall-tablet.png) · [Hall styles](../src/style.css) · [Mobile layout](../src/mobile.css)

**Measured.** At 768×1024 the Mastery and Forge buttons overlap by about 8.5 CSS px across their full 32 px height. They still touch at 820 px. The scene also leaves large empty bands above and below.

- Reuse the existing labeled destination list when the scene cannot fit the labels comfortably. Give the scene and list a shared vertical rhythm. Keep the wide illustrated layout and the six direct dock links.
- **Pass when** visible destination rectangles and focus rings are separated at 660, 661, 720, 760, 768, 800, 820, 900 and 1024 px, portrait and landscape. Test zoom and longer labels. Target 44×44 CSS px for frequent touch actions.

### E · Explain what survives a reload

[Forge draft](realm-ux-review/forge.png) · [Room content](../src/ui/RoomStudy.tsx) · [Session state](../src/App.tsx)

**Reproduced in Mastery.** A draft survived a room switch and disappeared on reload. Forge shares the same in-memory design. Both show a small session note, while the Hall advertises skills, projects and tasks.

- Immediately label the two rooms as previews in the Hall. Put «Черновик исчезнет при перезагрузке» before the input and offer a way to copy the text.
- Preferred next step is explicit «Сохранить в библиотеку» with a destination and link to the saved page. Decide separately whether to keep private drafts on this device between sessions. Explain retention and provide a clear action to erase them if enabled.
- **Pass when** a first-time visitor can predict what will survive reload, save a draft once and retrieve it after restart. A failed save must leave the draft intact.

## 2. Make everyday work faster

Implement in the order below. The first three changes form a single usability test from creation through return.

| Work | Evidence and proposed change | Acceptance test |
| --- | --- | --- |
| First entry | The empty room has two cabinet actions and a disabled entry button. The [new entry form](realm-ux-review/new-entry.png) asks about placement and appearance before writing. Keep one prominent cabinet action, then lead directly to «Добавить первую запись». Show title and destination first. Collapse optional styling and keep a visible scroll cue above the fixed footer. | Create a first page with two names, no sample data and no required styling choices. Verify a specific shelf, an intentionally closed book and a volume collection still work. |
| Back and return | Browser Back from a book took me to the previous room, while the reader arrow returns to the shelf. [History](../src/navigation/useSpaces.ts) tracks rooms. Define Back within the library for dialogs, sync, books and volume groups. Keep explicit dock switching as a shortcut. | From Hall → Library → collection → volume, go back one level at a time, then forward. Restore scroll and focus, avoid duplicate history entries, preserve existing Escape behavior and protect unsaved work. |
| Search | A [new book and first page](realm-ux-review/search.png) produced two same-title rows. Down then Enter left results open. Group hits by book, show cabinet and shelf, and combine only hits that open the same page. Add visible selection, arrow keys, Enter, Escape and a clear control. | Test two books with the same title, a distinct matching page, Cyrillic input, zero results and a 500-book catalog. Keyboard and touch reach the intended page. Announce result count and selection. |
| Returning to work | Switching spaces preserves a page, but relaunching opens a fresh view. Offer «Продолжить» for the last page on this device, with an option to clear it. Keep the Hall and shelves accessible. | One action resumes a saved page. A deleted or moved page produces a safe fallback. Keep note text out of the shortcut. |
| Phone editor | At [320 px](realm-ux-review/editor-phone.png) the title is clipped twice and the toolbar ends mid-control. Show the full page title on demand, keep common formatting and Undo visible, and group remaining commands under a labeled «Ещё». Offer a reversible focus mode for long sessions. | On a physical phone, insert a link and PNG, format selected text and undo with the keyboard open. Verify long headings, rotation, safe areas and a clear exit from focus mode. |
| Browsing shelves | Narrow vertical spines make similar titles hard to distinguish. Keep the wooden gallery as the default. Prototype a compact list with horizontal titles, location and last edit, using the same objects and actions. | Compare finding a long title by shelf, search and list with 100 and 500 books. Keep the list only if it improves retrieval. Switching views preserves position and move undo. |
| Page structure | Book and page often start with the same name. The new-page menu and grimoire contents use different nouns. Clarify the parent book, current page and destination of a rename. Provide an explanation when creating a scroll, book, grimoire or volume collection. | Rename a page without changing the binding, locate it from search, and return to its parent. Test very long names and duplicate page names. |

## 3. Make saving, sync and updates understandable

Work on the status wording alongside phase 1. Follow with setup and conflict screens. Owners of this flow should review [Astral Link](../src/ui/AstralLink.tsx), [library state](../src/ui/StoredLibrary.tsx) and [update handling](../src/ui/UpdateNotice.tsx) together.

| Moment | Design and behavior | Verify |
| --- | --- | --- |
| First local save | The phone shows «Сохранено» and a star opens sync. Add a short explanation of local browser storage and the effect of clearing site data. Make «Синхронизация» discoverable by name. Keep offline use available without setup. | With no repository, a writer can explain where the page lives and whether a second device has it. |
| Sync setup | The [current form](realm-ux-review/sync.png) puts repository, token, key, mode and auto-sync in one scroll. Group it into repository check, new or existing key, then first sync. Surface prerequisites from the README at the relevant step. Keep session limits, irreversible choices and existing encryption warnings visible. | Exercise both new and returning devices, missing information, offline mode and an interrupted upgrade with test fixtures. Never include a token or key in screenshots, logs or recovery text. |
| Progress and failure | Keep local write and remote status separate. Use plain messages such as «На устройстве», «Ожидает отправки» and «Конфликт». Add last successful transfer, retry and a visible route back to any unsaved page even from another space. | Simulate failed writes, lost connectivity and resuming. Announce changes once. Never mark a pending transfer as synced or leave a writer guessing whether to keep typing. |
| Conflicts and versions | The conflict picker renders file paths. Lead with page title and location where available. Put paths in details. Show changed passages, which device each version came from, deletion and the consequence of each choice. Provide a stacked phone comparison. | Use divergent edits and delete-versus-edit cases. Verify keeping both where supported, restoring a past version and syncing again. Preserve existing history and confirmation behavior. |
| Offline updates | The Pages build has a floating notice and save checks. Test whether it obscures the current task. Keep «Позже», explain session re-entry when applicable and delay disruptive prompts during editing. | With a pending edit, failed write and open dialog, verify dismiss, retry and safe reload separately. Reopen the saved page offline after caching. |

## 4. Give the six spaces a consistent visual language

Apply the shared rules as each screen changes. Avoid a large visual rewrite before testing the core flow.

- **Type and hierarchy.** Keep serif display titles and reading text. Use one UI face for actions, inputs, labels and statuses. Prototype 16–18 px reading text, 14–16 px controls and 12–14 px secondary labels. Check Cyrillic at 200% zoom. Prioritize the page title over repeated branding in a narrow editor.
- **Color and materials.** Retain warm brass, wood grain and parchment. Use one primary action color across the gallery, dialogs and editor. Define foreground and background pairs for paper and dark panels in shared CSS variables. Target 4.5:1 for normal text and 3:1 for meaningful control boundaries and focus indicators. Test text over gradients, disabled controls and user-selected spine colors separately.
- **Controls.** Standardize spacing, button heights, focus rings and icon shapes. Replace ambiguous text glyphs with consistent labeled icons. Give repeated ellipsis menus a clear subject. Keep keyboard and touch alternatives for drag and hover. Move diagnostics into a secondary settings area. Remember sound and effect preferences locally.
- **Navigation.** Test short dock names against full room titles. «Звёзды» opens «Астральная обсерватория» and «Книги» opens «Великая библиотека». Use consistent icons and recognizable words across breakpoints. Add one useful next action in each room.
- **Observatory.** The three example stars are static. Label them as an example now. Prototype opening linked grimoire pages with a parallel text list, plus a useful empty state when no links exist. Validate this before building a larger graph.
- **Companion.** [Window controls](../src/ui/Elemental.tsx) appear in the regular browser build even though opening the floating companion requires Windows. Pages hides the action. Check actual capability before displaying it. Explain the Windows feature elsewhere and verify launch, move, collapse, close and return in Tauri.
- **Motion and window fit.** Carry forward the [native failures](library-windows-acceptance.md). Provide a persistent reduce-motion override that works even when WebView2 misses the system preference. Cover embers, scene transitions, shelf movement, scrolling and the companion. Fit the entire frame to the Windows work area, including at 150% scaling. Recheck 100%, 125%, 150% and monitor changes.

## 5. Validate before expanding scope

1. **Record a baseline.** Run the same tasks on the current build and on each candidate. Use a fresh profile, a long populated collection and a simulated failure. Count first-attempt completions, wrong turns, time to first saved sentence, time to reopen a target and recovery errors. Record observations without collecting note contents.
2. **Add regression tests with each fix.** Extend [mobile](../tests/web/mobile.spec.ts), [room navigation](../tests/web/immersive-workspace.spec.ts), [library experience](../tests/web/library-experience.spec.ts) and [sync](../tests/web/sync.spec.ts). Type via the keyboard without pre-focusing the editor and assert clipboard contents. Add screenshots for empty, focused, busy, error and restored states. Run typecheck, unit tests, build and browser tests.
3. **Check real devices.** Use a small phone with its keyboard open, a portrait tablet and Windows with mouse, keyboard and NVDA. Test touch menus, focus return, dialog scrolling, large text, motion disabled, offline relaunch and reconnection. Include a phone screen reader. Keep browser and native results separate.
4. **Test with five people as a first round.** Ask them to create and save a note, find a similar title, recover a deleted page, explain sync status and return after relaunch. Proposed release gates are at least four of five unassisted completions per routine task, all five able to recover their text, and zero silent loss in automated failure cases. Treat this as a small usability study.
5. **Check speed before adding more effects.** Compare cold launch, first library open, search response, scrolling and typing at 10, 100 and 500 books on the same hardware. Record median and slow runs. Investigate regressions before adding features such as full-text indexing.

**Decision after the first round.** Use observed failures to choose between faster retrieval, deeper writing tools and more functional rooms. Defer a full knowledge graph, new animation work and a larger project-management system until the core writing and recovery tasks pass.
