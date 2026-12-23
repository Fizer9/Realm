# Realm book appearance and customisation

**Design direction** — Keep the warm, illustrated library. Give each book a recognisable silhouette, a readable title and one distinctive detail. A writer should be able to pick a finished design in one click and recognise it later among a dozen similar books.

## Implemented in P0 and P1

See the [shelf](book-appearance/shelf.png), [desktop editor](book-appearance/desktop.png), [phone controls](book-appearance/phone-detail.png) and [paragraph spacing](book-appearance/paragraphs.png). These captures use sample books in the browser build. The shelf keeps the existing bottom-to-top reading direction so wrapped titles read from the left column to the right. Volume numbers sit above the lower band.

Checked items below indicate implemented changes. The [browser checks](../tests/web/book-design.spec.ts) cover the editor, saved text, touch sizing, series appearance and a simulated Windows write failure. A native WebView2 review at multiple display scales and a complete contrast audit of custom colours remain open.

## Implemented in P2.1–P2.8

- **P2.1 · Page and typography.** [Day](book-appearance/reader-day.png) and [night](book-appearance/reader-night.png) use the same page layout. The reader adjusts low-contrast ink on screen and preserves the chosen colour in Markdown. A single Enter keeps the compact paragraph gap.
- **P2.2 · Reading settings.** Open the page actions menu and select «Вид страницы». The [live sample](book-appearance/reader-settings.png) shows type size, leading and paper colour. A scaled outline shows the maximum page width. Settings apply immediately on this device. «Сбросить настройки» restores 18 px text, 1.7 line spacing, 820 px width and daytime paper.
- **P2.3 · Formatting.** The arrow at the end of the toolbar folds or expands it. Writing mode starts with the toolbar folded. On a [phone](book-appearance/reader-phone.png), «Ещё» opens the remaining commands. Mouse users can format a selection from the floating menu. Touch users keep the system selection controls and the page toolbar.
- **P2.4 · Contents.** «Содержание» shows the customised cover, numbered sections, indented entries and links. The active title expands. Leaving writing mode restores the previous contents panel setting.
- **P2.5 · Shelf information.** Hover over a spine or focus it with the keyboard to see the [cover and details](book-appearance/library-card.png). A long press, right click or Shift + F10 opens the [same summary with actions](book-appearance/library-menu.png). A collection shows totals for all its volumes. Escape dismisses the card.
- **P2.6 · Search and recent reading.** [Search results](book-appearance/library-search.png) show the saved binding, result type and location. Use Ctrl + K or Cmd + K to start, arrows to move and Enter to open. Home and End jump to the first and last results while a result has focus. The hall and search share the most recent page. Removing it hides the shortcut until you open a page again.
- **P2.7 · Interaction states.** A two-tone outline marks keyboard focus and the book you just closed. Reopening a book from the shelf restores the page and scroll position for the current session. Selecting a specific page in search takes precedence. A dashed space shows where a book will land. A barred circle marks an invalid location. Escape cancels the drag.
- **P2.8 · Regression checks.** The [reader](../tests/web/reader.spec.ts), [layout](../tests/web/library-layout.spec.ts), [navigation](../tests/web/library-navigation.spec.ts), [touch](../tests/web/mobile.spec.ts) and [recent reading](../tests/web/recovery.spec.ts) tests cover small windows, keyboard access, reduced motion, long presses, drag cancellation and reopening saved pages. The [Windows smoke test](../tests/native/experience-client.js) passed in WebView2 with an isolated profile. It checked the shelf and menu, volume covers and paths in search, recent reading, moving a set and reading the same volume after restart. It uses synthetic pointer input. Display scaling and screen reader review remain separate checks.

## Delivery order

| Priority | Work | How to judge it |
| --- | --- | --- |
| P0 · Immediate fixes | Transparent lettering and smaller paragraph gaps | Compare the [reader example](modern-fantasy/reader.jpg) with the same cover and text after both fixes. |
| P1 · Books and controls | Shelf, front covers, appearance dialog, sets and previews | Design a book, put it on a crowded shelf, then recognise it in the reader and after reopening. |
| P2 · Reading and navigation | Paper, typography, contents, search and interaction states | Write and find a passage on a phone and on Windows in both lighting modes. |
| P3-A–C · Further customisation | Reusable styles, materials, lettering and artwork | Reopen a customised book on a second device and check its cover, spine and crop. |
| P3-D · Book editor redesign | Four sections and a larger live preview | Create a book from the first section. Adjust an illustrated cover and spine on a phone without losing the draft or scrolling back to find Save. |

The numbered sections describe the design. The [task list](#5-implementation-checklist) gives the work order. P0 can ship independently.

## Original issues

In the [walnut cabinet](living-library-150/after-walnut.png), the bindings repeat the same two horizontal rules, small symbol and vertical title. A short scroll has little room for its name. In the [earlier Windows editor](living-library/windows-binding.png), choosing a finish means guessing from a list and inspecting a small sample.

The original [dialog](../src/ui/LibraryDialog.tsx) waited for a title before showing a new book. Its [styles](../src/ui/living-library.css) gave covers a fixed 79 × 106 px footprint, and the elemental accent was a thin shadow that disappeared on plain bindings and scrolls. Fix these issues before adding more options.

## 1. Prove the design on a real shelf

**First priority — keep the leather visible behind labels.** The [binding styles](../src/ui/living-library.css) painted a solid `var(--leather)` rectangle behind each title and symbol on non-scroll bindings. On a narrow spine, a long title can hide most of the grain and shading. Make the backgrounds of `.spine-title` and `.sigil` transparent on spines and front covers. Let the grain and curved highlights run continuously between and around the letters. Use contrasting ink and a subtle embossed edge that follows the lettering.

Build one comparison shelf using [Binding](../src/ui/Binding.tsx). Show the same titles and dimensions before and after, first in walnut and then in birch. Include several untouched defaults, two books of the same colour, a long Cyrillic title, a scroll, a grimoire and a three-volume set. Review at normal zoom before polishing enlarged covers.

| Form | At shelf size | On the front |
| --- | --- | --- |
| Book | Rounded leather, restrained edge lighting, quiet title area | Inset hinge, fine frame, title above a small maker’s mark |
| Grimoire | Heavier bands and a single stamped emblem | Angular corner pieces and a larger central seal with space for the title |
| Scroll | Rolled parchment with a coloured tie and a clear label | Partly opened sheet with the same tie and seal |
| Volumes | Aligned series bands and a legible number on each spine | Shared frame with individual title, number and colour |

Use the existing plain, banded and filigree styles to vary the decoration. Plain leaves the leather uninterrupted, bands cast a soft shadow, and filigree uses fine corner linework. Keep the light direction consistent with the cabinet. Reserve the brightest metal for the focal detail.

**Fit the title first.** At 16–31 px, use one vertical line and remove secondary ornament when space runs short. At 32–80 px, allow balanced wrapping without breaking short words unnecessarily. Preserve the full title on focus and hover and in the accessible name. Check the pocket height with a long title. Keep automatic growth and manual sizing intact.

**Decision point.** Compare the two shelves in greyscale as well as colour. Can someone distinguish the forms, pick out the series and find a named book? If the answer depends on enlarging the artwork, simplify the binding before proceeding.

## 2. Make the book the centre of the editor

Keep the existing creation and appearance commands. Show a preview immediately using a temporary form label until the writer enters a title. Keep the title field focused and allow immediate creation with defaults.

| Desktop preview, kept in view | Controls, in order |
| --- | --- |
| Enlarged front cover with live title | Title, form and relevant placement or volume fields |
| Actual-size spine beside neighbouring books on the selected shelf | Four illustrated presets with visible selection |
| For a collection, show the affected series bands on real volumes | Fine adjustments, then dimensions and description |
| | Persistent Cancel and Create or Save actions |

On phones, stack a compact preview above the controls. When the keyboard opens, collapse the preview to the spine strip or hide it if there is too little room to edit. Keep the existing sticky actions reachable on short screens. Selecting a preset should never require opening advanced controls.

| Starting preset | Binding and trim | Distinguishing detail |
| --- | --- | --- |
| Observatory | Midnight blue and pale gold | Crescent and filigree |
| Herbarium | Moss green and antique brass | Leaf and plain leather |
| Ember | Oxblood and copper | Star and raised bands |
| Frost | Slate blue and silver | Diamond and a fine frame |

Show each preset on the selected form. Offer paired colour swatches, a custom colour picker, illustrated spine styles and named symbol buttons including None. Render the element as a small accent on the stamp or tie. Hide controls that cannot affect the selected form. Keep automatic thickness as the default and reveal the slider only for manual sizing.

**Try it safely.** Restore original returns to the opening design. Cancel discards the entire draft. Presets change only binding, trim, style, symbol and element. They preserve the title, description, form, size, shelf and volume number. Keep existing designs when reopening a book.

## 3. Carry the same design through Realm

- Keep one appearance draft in the dialog. Derive preset selection from the draft values. Use the existing [Appearance fields](../src/domain/collection.ts) without a stored preset ID or migration.
- Use the same binding renderer for the preview, shelf, drag image, volume grid and reader. Pass the same series colours and number wherever a volume appears. The dialog and reader now use the series colours from the shelf.
- Keep preset application and comparison rules in the domain. Route saves through [the existing application operation](../src/application/library.ts). Skip unchanged edits, retain the draft on failure and allow retry. Preserve existing identifiers, pages and sync behaviour.
- Verify each replacement against the original before retiring old controls. Defer uploaded artwork, new stored materials and animation until the shelf and editor pass review.

## 4. Reduce the gap after Enter

In the book editor, start with `0.25em` of extra space between consecutive paragraphs, about 4 px at a 16 px font size. The original [editor styles](../src/ui/living-library.css) left paragraph margins to the browser. Set the gap explicitly in the editor and reading preview. Keep the reader’s line spacing setting for wrapped lines.

Enter should still start a paragraph, Shift+Enter should still insert a line break, and pressing Enter twice should leave an intentional blank line. Keep saved Markdown and spacing around headings and lists unchanged.

**Check the result.** Type two short paragraphs and one long enough to wrap. Compare the gaps on desktop and mobile, then save and reopen. A single Enter should add only a small gap beyond the normal line spacing.

## 5. Implementation checklist

### P0 · Fix the two most visible distractions

- [x] Remove the opaque title and symbol backgrounds in the shared binding. Compare a narrow spine and a large cover with the lettering hidden and visible. Grain must continue through the spaces inside letters.
- [x] Set the gap between consecutive body paragraphs to `0.25em`. Test Enter, Shift+Enter and double Enter at 16, 18 and 26 px. Check the [Markdown round trip](../src/formats/markdown.ts) so an intentional empty paragraph survives reopening.

### P1 · Spines, covers and materials

- [x] **Shape.** Give the spine a rounded shoulder, a narrow highlight and a soft shadow where it meets the shelf. Align bottoms across all four heights. Check that adjacent shadows do not merge into black stripes.
- [x] **Texture.** Keep the grain at a consistent physical scale across sizes. Inspect two identical books side by side for stretched patterns, seams and obvious repetition. Keep variations stable across reloads.
- [x] **Trim.** Draw raised bands with a lit edge, fine filigree at the corners and a genuinely plain option. Scale line weights for small spines. Inspect gold, silver and dark custom trim against light and dark bindings.
- [x] **Lettering.** Compare both vertical reading directions on the same shelf and choose one consistent default. Test short titles, 250-character titles, unbroken words, numerals and Cyrillic capitals. Prevent a single stranded letter on the last line.
- [x] **Emblems.** Give the built-in symbols consistent stroke weight and optical alignment. Verify the same shapes on Windows and in the browser. Preserve unfamiliar saved symbols and reclaim the space when None is selected.
- [x] **Element accents.** Give astral, fire, nature and ice distinct shapes as well as colours. With the symbol turned off, place the accent on a band, edge or tie. With both options off, leave the surface clear.
- [x] **Front cover.** Reserve separate space for the hinge, title, emblem, frame and page edges. Give short titles breathing room and long titles extra lines. Compare the reader thumbnail, volume cover and enlarged preview for matching proportions.
- [x] **Scroll.** Replace the rectangular front-cover treatment with rolled ends, a parchment face and a tie. Show what each colour changes. Check that the shortest scroll still has a readable title.
- [x] **Touch sizing.** Match each touch target to its binding so adjacent books sit flush. Check widths from 16 to 80 px, automatic growth, and collections of mixed-width volumes.

### P1 · Customisation workflow

- [x] **Quick creation.** Keep title, form, destination and Create easy to reach. Use small illustrated form choices with a one-line explanation of what each form does. Preserve existing restrictions on changing a collection or volume.
- [x] **Preview.** Use the selected cabinet finish, real neighbouring books and current word count. Keep the spine at shelf scale while the cover can enlarge. Changing the title, shelf or appearance must update the preview without moving focus or changing the live shelf.
- [x] **Presets.** Render the four designs using the current title. Mark the matching preset with a check and show Custom after a manual change. Returning to matching values should reselect the preset.
- [x] **Colour.** Label swatches by their effect on the current form. Keep a synchronised picker and editable hex value. Show invalid input beside its field and retain the last valid preview. Offer a readable trim suggestion when two colours blend together.
- [x] **Decoration.** Show side-by-side style samples and named symbol and element choices. Support keyboard navigation, visible selection and a clear None choice where applicable. Every enabled choice must visibly change the sample.
- [x] **Size.** Compare the four heights on a shared baseline. Explain automatic growth and show the calculated width. Offer a slider and precise numeric input for 16–80 px. Switching back from automatic should restore the last manual width.
- [x] **Description.** Put the description with the book details and preview its appearance in the shelf information card. Omit the empty row. Handle long descriptions without pushing Save off screen.
- [x] **Compare and revert.** Let the writer switch between the original and proposed appearance. Provide reset by section and restore all appearance settings. Neither action should erase a newly typed title or description.
- [x] **Feedback.** Distinguish focused, selected, disabled, saving and failed states with text or shape as well as colour. Prevent duplicate saves. On failure keep the draft, identify the issue and make retry available.

### P1 · Collections and volumes

- [x] **Edit scope.** In [the collection view](../src/ui/CollectionRoom.tsx), label which choices affect the shared bands, which seed future volumes and which belong to one volume. Preview a collection edit on its actual members. Keep existing individual designs intact.
- [x] **Numbering.** Reserve a clear position for the volume number. Check 1, 10 and 100 on mixed-height spines. Keep the number attached to the correct book through reordering, dragging and reopening.
- [x] **Volume grid.** Align covers and captions in the [collection example](living-library-142/collection.png). Reserve space for the menu, wrap long titles, and keep the number and full title accessible on narrow screens.
- [x] **Consistency.** Compare the same volume in the dialog, shelf, drag image, grid and [reader](../src/ui/BookReader.tsx). Resolve series colours and number once for all five views.

### P2 · Reading, writing and finding a book

- [x] **Paper.** Balance the page margins, gutter shadow and ink in day and night modes. Check the caret, selection, placeholder, links, custom ink and highlights on both backgrounds. Preserve authored colours in the document.
- [x] **Type hierarchy.** Align the page title, toolbar and body. Give headings, lists, quotes, dividers and images consistent spacing. Check long headings, consecutive lists and images wider than the page at maximum text size.
- [x] **Reading settings.** Replace the [single sample](../src/ui/ReadingSettings.tsx) with a heading and two paragraphs. Preview line spacing and text size directly. Indicate page width with a scaled page outline when the dialog is too narrow to show the difference. Keep these preferences separate from book designs.
- [x] **Formatting tools.** Make active formatting, undo availability and current ink and highlight colours visible. Keep the selection menu clear of the selected words and the phone keyboard. Test the same action in both toolbars.
- [x] **Contents.** Use the book cover as an anchor. Make the current page easy to find, keep nested entries legible and separate related entries from the contents. Test an empty book, deep nesting and long page titles.
- [x] **Shelf information.** Put the full title first in the [shelf card](../src/ui/ShelfSpace.tsx), followed by description and quieter statistics. Keep the card inside the window. Make the same identifying information available through the touch menu.
- [x] **Search and recent reading.** Show the saved binding beside the book name in [search results](../src/ui/LibrarySearch.tsx) and recent entries. Check that same-title books remain distinguishable by shelf and collection, even without colour.
- [x] **Interaction states.** Review hover, keyboard focus, opening, dragging, valid and invalid drop locations, cancellation and return to shelf. Maintain a visible outline against every cabinet and a stationary cue with reduced motion enabled.
- [x] **Accessibility and regression tests.** Verify keyboard and touch access to the same book details, search with identical titles, visible focus and recovery after cancelling a move. Check 390 px phone layouts and 540 px tall windows.

### P3-A · Reusable designs, materials and finishes

- [x] **P3.1 · Personal presets.** Under «Книга», open [«Мои стили»](book-appearance/personal-styles.png) to save, rename, duplicate or delete a named style. Choose «Из другой книги» to copy a binding. Preview the result and use «Сравнить» before saving the book. The title, description, form, dimensions and volume number belong to the destination book.
- [x] **P3.2 · Materials.** Open «Отделка» to preview a [cover and spine](book-appearance/materials.png). The [shelf comparison](book-appearance/materials-shelf.png) shows leather, cloth, vellum, suede and lacquer from left to right, all in the same blue. Scrolls keep their rolled parchment and coloured tie.
- [x] **P3.3 · Finishes.** Choose classic decoration, matte ink or gold, silver, bronze or copper foil. Adjust letter relief, decoration intensity, wear, corners, frame and bands. A collection controls the shared bands on its volumes. The [phone editor](book-appearance/materials-phone.png) keeps the preview above the controls.

Named presets are saved on the device independently of book edits. Each saved book carries its own design through sync. Deleting a preset leaves existing books intact. Older books use the classic leather appearance when the optional treatment is absent. Update Windows clients before syncing books with new treatments because older Windows versions reject unfamiliar fields. The [shared test cases](../tests/binding-contract.json) cover browser and Windows validation.

### P3-B · Cover layouts and typography

- [x] **P3.4 · Cover layouts.** Open «Обложка» to compare [six layouts](book-appearance/layouts.png) using the current book. Classic keeps the original design. Grimoire has a circular seal, Minimalist leads with the title, Royal uses a crest, Illustrated has an engraved landscape and Manuscript uses a pen flourish. Add an author and subtitle, choose a frame and position the emblem above or below the title.
- [x] **P3.5 · Independent lettering.** Switch between «Обложка» and [«Корешок»](book-appearance/spine-type.png) to adjust typeface, weight, size, tracking, direction, alignment and ink. Each side has separate controls for emblem size, visibility of the title, symbol and decorations, and a reset button. Long labels use wrapping and ellipses. The book menu shows the full title even when the binding hides it.

The editor keeps the chosen ink and displays a contrasting colour if the contrast ratio against the base colour falls below 4.5 to 1. Horizontal titles read bottom to top on spines narrower than 32 px. They switch back automatically as the book grows.

Author and subtitle stay with each book when applying a style or creating a volume. Personal styles include the layout and both sets of lettering. Existing books and styles open with classic defaults. Update Windows clients before syncing books that use the new fields.

### P3-C · Personal artwork

- [x] **Personal artwork.** Under «Обложка» choose «Добавить рисунок». A PNG, JPEG or WebP image up to 12 MiB and 32 megapixels opens in the [Illustrated layout](book-appearance/artwork.png). Drag the picture or use the [zoom and position sliders](book-appearance/artwork-phone.png). The frame keeps lettering on the textured cover and leaves the spine unchanged. «Сбросить кадр» centres the picture at 100%. «Убрать рисунок» restores the engraving. If a stored picture cannot be displayed, the cover uses the same engraving and the editor offers replacement.
- [x] **Compatibility.** [Browser](../src/storage/artwork.ts) and [Windows](../src-tauri/src/furniture.rs) readers validate the optional picture and crop against [common cases](../tests/binding-contract.json). Books without a picture keep their existing layout. Update older Windows clients before syncing books with artwork.

Saving includes a reduced JPEG of the **entire image**, including areas outside the crop. This lets you reframe it on another device. The longest edge is at most 512 pixels and the JPEG occupies at most 64 KiB before Base64 encoding. The picture travels with its book through the existing save and sync operations. Cancelling leaves no new attachment. Changing layouts hides the image but keeps it in the book. To remove it from the current book, choose «Убрать рисунок» and save. Previous versions may still contain it. Personal styles, style copies and new volumes omit the image.

### P3-D · Book editor redesign

Open the [book editor](book-appearance/desktop.png) and type a title to create a book immediately. The four tabs group related controls together. For example, «Корешок» shows both the spine width and the reading direction. The [expanded view](book-appearance/zoom.png) uses the same cover as the reader.

#### Sections

| Section | Controls | What the preview should show |
| --- | --- | --- |
| «Книга» | Title, placement or volume number, form, four starting presets, personal styles, copy from another book and description | Both sides of the selected design on the chosen shelf |
| «Обложка» | Six layouts, artwork and crop, author, subtitle, frame, corners, cover lettering and emblem placement | A large front cover with the actual title and crop |
| «Корешок» | Height, automatic or manual width, spine style, bands, spine lettering and emblem placement | The actual shelf width, neighbouring books and any change of text direction |
| «Отделка» | Material, binding and trim colours, metal or ink, relief, wear, ornament intensity, shared symbol and element | The effect of each shared choice on both cover and spine |

The cover and spine each control symbol visibility and size. «Отделка» selects the shared symbol. Collections control the bands of their volumes. Scrolls omit the material, frame and band controls. The direction setting shows the current spine width and explains the automatic fallback below 32 px.

#### Behaviour and verification

- [x] **D.1 · Navigation.** The editor opens on «Книга» with the title focused. The [tabs](../src/ui/DesignTabs.tsx) and footer stay in view. Each section remembers its scroll position while the editor is open. Arrow keys switch tabs. Home and End select the first and last tab.
- [x] **D.2 · Preview.** Select the front cover to enlarge it. Escape or the close button returns focus to the preview. «Сравнить» displays the original design. Editing switches back to the draft. The [shared renderer](../src/ui/Binding.tsx) draws the cover, the actual-size spine and neighbouring books.
- [x] **D.3 · Draft safety.** The [book dialog](../src/ui/LibraryDialog.tsx) keeps one draft. Switching tabs preserves the crop and unfinished colour input. Saving opens the first section with an invalid field and focuses it. «Сбросить» beside a heading restores that group. «Вернуть исходное» restores the design across tabs and preserves title, author, subtitle, description, form and placement. A failed save retains the draft for retry.
- [x] **D.4 · Small screens.** A compact preview sits above the controls on a [phone](book-appearance/artwork-phone.png). Turning the phone sideways moves the preview beside the controls when space permits. The on-screen keyboard takes priority over the preview. Crop dragging captures touches within the frame and the surrounding controls scroll independently.
- [x] **D.5 · Regression checks.** The [browser cases](../tests/web/book-design.spec.ts) cover creation, comparison, section resets, validation, cancellation, failed and unchanged saves. [Mobile checks](../tests/web/mobile.spec.ts) cover touch dragging and simulated keyboard resizing. [Sync](../tests/web/sync.spec.ts) and [Windows restart](../tests/native/experience-client.js) verify that the artwork and crop survive reopening.

**End-to-end check.** Create a book from a preset. Add a picture, zoom and reposition it, then set the spine to horizontal. Change the width from 31 to 32 px and confirm the preferred direction returns. Switch back to the cover, compare and verify the crop is intact. Enter an invalid HEX colour, change sections and try to save. Correct the highlighted field, save, reopen and compare the shelf and reader with the preview. Repeat on a phone and in Windows.

## Release checks

1. **Visual review.** Compare all four cabinet finishes, all heights, 16, 32 and 80 px widths, custom light, mid-tone and dark colours, and long English and Russian titles. Check for overlapping trim and cut-off letters. Toggle titles and symbols on and off on the same spine and cover. The texture must remain continuous with no flat patches or rectangular edges. Verify at least 4.5:1 title contrast against the rendered texture, including highlights and shadows.
2. **Usability.** Create a default book, apply a preset, change one detail, restore, save and find it again. Repeat with keyboard, pointer and touch. Check visible focus, named choices, reduced motion, a 390 px phone and a 540 px tall window.
3. **Consistency.** Extend the [library](../tests/web/living-library.spec.ts), [layout](../tests/web/library-layout.spec.ts) and [mobile](../tests/web/mobile.spec.ts) tests. Compare preview and saved appearance after reopening. Check dragging a set, opening a volume and returning to the shelf.
4. **Storage.** Run common browser and Windows cases for changed, unchanged, cancelled and failed saves. Verify no write on cancel or unchanged input, a recoverable draft after failure, and intact text and placement after restart. Review WebView2 at 100%, 125% and 150% scaling.
