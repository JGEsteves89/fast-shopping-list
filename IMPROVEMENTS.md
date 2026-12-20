# Fast Shopping List — UX/UI review and improvements

Review date: 20 Dec 2026. Reviewed live at https://jgesteves89.github.io/fast-shopping-list/ on an iPhone-size screen (390×844, Safari engine), plus all screen code in `src/`.
Screenshots: [`ux-review/`](ux-review/). No live list data was changed during the review.

**Summary.** The core idea is good: one shared list, live for the whole family, sorted in Lidl walking order, with smart suggestions. But a first-time user meets a dark screen full of small, unlabelled buttons (7 per row), a delete button with no undo, a "Clear list" that wipes everything without asking, a "Settings" tab that is really a stock table, and English words in a Portuguese family app. The list below fixes this **without adding new features**: make each row simple, make mistakes undoable, name things clearly, and show what is happening (loading, saving, offline).

Screens found: **List** (main), **Add item** sheet, **Edit name** (inline), **Stock** table (tab named "Settings"), plus states: loading, empty list, no connection, save error.

**Language:** the family uses the app in Portuguese (all item names are Portuguese). All new and changed labels below are given in Portuguese (pt-PT), with the English meaning in brackets. Put all UI strings in one small file `src/strings.js` so they are easy to change.

**Counts:** Must 9 · Should 10 · Nice 6.

| Screenshot | What it shows |
|---|---|
| [01-list.png](ux-review/01-list.png) | List screen, top |
| [02-list-bottom.png](ux-review/02-list-bottom.png) | List bottom: "Clear list" hidden under the + button |
| [03-edit-name.png](ux-review/03-edit-name.png) | Edit name (inline, no Save / Cancel) |
| [05-add-sheet.png](ux-review/05-add-sheet.png) | Add sheet, empty search: negative "Estimated stock" |
| [06-add-search.png](ux-review/06-add-search.png) | Add sheet, typing "lei" |
| [07-add-no-match.png](ux-review/07-add-no-match.png) | Add sheet, new name "xyzzy": unrelated items shown, no "create" hint |
| [08-stats.png](ux-review/08-stats.png) | "Settings" tab: stock table, "Add" column cut off |

---

## MUST (blocks a new user or loses data)

### M1. List row — too many buttons; replace with a simple row + item sheet
- **Screen:** List ([01](ux-review/01-list.png)).
- **Problem:** Every row has 7 controls: circle, +, −, ▲, ▼, pencil, bin. They are small (about 36×28 px for + / −), close together, and have no labels. In the shop, with one hand, it is easy to hit the wrong one (the bin is next to the pencil). A new user does not know what ▲▼ do. Long names wrap to two lines ([02](ux-review/02-list-bottom.png)).
- **Change:**
  1. Row shows only: **tick circle** (left, 44×44 tap area) · **name** (one line, ellipsis if too long) · **quantity badge** "×2" right after the name, only when qty > 1 · **"⋯" button** (right, 44×44, `aria-label="Opções de <name>"`).
  2. Tapping the circle **or** the name ticks / unticks (keep today's behaviour).
  3. "⋯" opens a bottom sheet (reuse `BottomSheet`) titled with the item name, with:
     - Quantity: "−  2  +" stepper (buttons 44×44).
     - "Mudar nome" (Rename) → inline text field with **Guardar** (Save) / **Cancelar** (Cancel).
     - "Subir na lista" / "Descer na lista" (Move up / Move down) — keep the existing move logic; sheet stays open so the user can tap several times.
     - "Remover da lista" (Remove from list), red text, last row.
  4. Row height min 56 px, row gap 8 px. Remove `.add-remove-buttons` grid columns from `shoppingItem.css`.
- **Done when:** at 390 px width every row shows exactly 2 tappable controls (circle, ⋯) and the name; every tap target is ≥ 44×44 px (check with dev tools); all old actions still work from the ⋯ sheet.

### M2. Remove item — no undo
- **Screen:** List.
- **Problem:** One tap on the bin removes the item at once. No question, no undo. (During this review a single mis-tap on the bin made "Iogurte líquido" disappear — only the review's write-blocker saved the real list.) Ticking by mistake also has no undo.
- **Change:** After **remove**, show a snackbar at the bottom (above the nav bar) for 5 s: "«Leite» removido" + button **Desfazer** (Undo). Undo puts the entry back with the same qty, bought state and order. Use one shared snackbar component (MUI `Snackbar`). Keep remove instant (no confirm dialog) — undo is enough.
- **Done when:** remove an item → snackbar shows → tap Desfazer → the item is back in the same place, also on a second phone.

### M3. "Clear list" — wipes everything, no warning, hidden under the + button
- **Screen:** List bottom ([02](ux-review/02-list-bottom.png)).
- **Problem:** "CLEAR LIST" sits at the very end of the list, half covered by the big + button. It deletes **all** items, also the ones not bought yet, with no question and no undo. Today the list has 26 ticked and 5 open items: the user most likely wants to remove only the ticked ones.
- **Change:**
  1. Move the action to the top of the ticked group: a divider line "No cesto (26)" (In the basket) with a text button on the right **"Limpar cesto"** (Clear basket).
  2. Tapping it opens a confirm dialog: title "Limpar a lista?", buttons **"Remover os 26 comprados"** (default, primary), **"Remover tudo (31)"** (red), **"Cancelar"**.
  3. After either action, show the undo snackbar from M2 ("26 itens removidos · Desfazer"). Undo restores the full previous list.
  4. Add `clearBought(data)` in `src/core/list.mjs` (keeps entries with `bought === false`) + a test in `list.test.mjs`.
  5. Remove the old "Clear list" button.
- **Done when:** with ticked items present, Limpar cesto → "Remover os N comprados" leaves only the open items; Desfazer brings them back; nothing is covered by the + button.

### M4. Bottom bar — wrong name, covered content, iPhone home bar
- **Screen:** all ([01](ux-review/01-list.png), [08](ux-review/08-stats.png)).
- **Problem:** The right tab says **"Settings"** but opens a stock table. The big + button overlaps the last row / the "Clear list" button. On iPhones without a home button the bar sits under the home indicator. The middle + has no label for VoiceOver.
- **Change:**
  1. Tabs: **"Lista"** (List, basket icon) · centre **+** (`aria-label="Adicionar item"`) · **"A acabar"** (Running low, keep the trend icon).
  2. Bottom bar: `padding-bottom: env(safe-area-inset-bottom)`; add `viewport-fit=cover` to the viewport meta.
  3. Page content gets `padding-bottom` = bar height + 24 px, so the last row is fully visible above the + button.
  4. Remove the inner scroll box (`maxHeight: '82vh'` in `shoppingList.js` and `shoppingTrend.js`): let the page scroll normally (one scroll only, iOS bounce works, header can stay sticky).
- **Done when:** no tab says "Settings"; at 390×844 the last row of a long list can be scrolled fully above the + button; on an iPhone X+ the bar clears the home indicator.

### M5. Add item sheet — unclear what it does and what will be added
- **Screen:** Add sheet ([05](ux-review/05-add-sheet.png), [06](ux-review/06-add-search.png), [07](ux-review/07-add-no-match.png)).
- **Problem:** The field says "Search", but it is the way to **add**. A new user does not know that typing a new name and pressing Enter creates it, or that commas add several items. With a new name ("xyzzy") the list still shows unrelated items and nothing says "this will be created". Items already on the list look the same as others. Tapping one suggestion closes the sheet, so adding 5 items means opening it 5 times. The top of the sheet is an empty band with only a close button.
- **Change:**
  1. Sheet title on the left of the close button: **"Adicionar à lista"**.
  2. Placeholder: **"Escreve um item (ex.: Leite, Ovos)"**. Small helper line under the field: "Separa vários itens com vírgula."
  3. When the text has no exact match, the **first row** of results is: "➕ Adicionar «xyzzy»" (bold). Enter does the same.
  4. Items already on the list (not ticked) show a small label "Já na lista" and are greyed; tapping them adds +1 quantity (current core behaviour) and the snackbar says "Leite: agora ×2".
  5. **Keep the sheet open** after adding from a suggestion; clear the field and keep the keyboard up. Show the snackbar "«Leite» adicionado". Close only with ✕, a tap outside, or a "Concluído" (Done) button next to the field.
  6. The + button next to the field: `aria-label="Adicionar"`, disabled when the field is empty.
  7. Do not show items whose fuzzy score is weak: when there is text, show at most 8 results and only items that contain the typed letters in order; otherwise show only the "Adicionar «…»" row.
- **Done when:** type "xyzzy" → first row is "Adicionar «xyzzy»" and no unrelated items; type "Leite, Ovos" + Enter → both added, sheet still open, field empty; item already on the list shows "Já na lista".

### M6. "Estimated stock" — negative numbers that mean nothing to a user
- **Screen:** Add sheet ([05](ux-review/05-add-sheet.png)), stock tab ([08](ux-review/08-stats.png)).
- **Problem:** Suggestions show "Estimated stock: -1.1", "-0.0". A user cannot have −1 bottles of oil. The words are English and technical.
- **Change:** Replace the number with a status word + colour dot, using the same stock value:
  - stock ≤ 0 → "🔴 Deve ter acabado" (Probably out)
  - 0 < stock < 1 → "🟠 Está a acabar" (Running low)
  - stock ≥ 1 → no label (do not show)
  - no data → no label.
  Put the mapping in one helper `stockLabel(stock)` in `src/core/list.mjs` with a test.
- **Done when:** no minus sign or decimal stock number is visible anywhere in the app.

### M7. Stock tab ("Settings") — table does not fit, internal numbers
- **Screen:** Stock tab ([08](ux-review/08-stats.png)).
- **Problem:** At 390 px the "Add" column is cut off (off-screen), so the only action on this page is hidden. "Order" shows internal numbers (10032, 3004). "Avg" and "n/a" are not plain words. The header row has a white box border that looks like a bug.
- **Change:** Replace the table with a simple list (same style as the add sheet):
  - Title "A acabar" and one line: "Itens que provavelmente precisas de comprar."
  - Each row: name · status from M6 · "≈ 2 por semana" (from avg; hide when 0 or no data) · round **+** button on the right (44×44, `aria-label="Adicionar <name> à lista"`). After adding, the + turns into "✓ Na lista" (disabled). Items already on the list show "✓ Na lista" from the start.
  - Order: probably out first, then running low, then the rest; items with no data last, under a divider "Sem dados suficientes" (Not enough data).
  - Remove the "Order" column and the white header border.
- **Done when:** at 390 px nothing is cut off horizontally; no "Order" numbers; tapping + adds the item and shows "✓ Na lista".

### M8. Loading, offline and save errors — the user is never told
- **Screen:** all.
- **Problem:** While loading, only a spinner (no text). Without internet on first open, the spinner turns forever. If a change cannot be saved, the error goes only to the browser console: the user thinks it was saved. Nobody can see that the list is live/shared.
- **Change:**
  1. Loading: spinner + text "A carregar a lista…". After 10 s without data: "Sem ligação. Verifica a internet." + button "Tentar de novo" (reloads).
  2. Connection: listen to Firebase `.info/connected`. When false, show a thin bar under the header: "Sem internet — as alterações ficam guardadas e são enviadas quando voltar a ligação." (Realtime Database already queues writes.) Hide it when connected.
  3. Save error: in `store.mutate`, on `.catch`, show the snackbar "Não foi possível guardar. Tenta de novo." (keep `console.error` too).
- **Done when:** put the phone in airplane mode → offline bar appears; tick an item → it stays ticked; back online → bar goes away and the tick shows on a second phone. Block the database URL → first load shows the "Sem ligação" message within 10 s.

### M9. VoiceOver labels and contrast
- **Screen:** all.
- **Problem:** Most buttons have no name: VoiceOver says just "button" for + / − and for the trend + buttons. Pencil **and** bin are both labelled "menu". The tick button is always "bought", whatever the state. The header "menu" button does nothing. Teal text on the blue cards is 3.4:1 (below the 4.5:1 minimum for small text, e.g. "2 items", "Estimated stock"); ticked rows are dimmed with `brightness(75%)`, which drops text to about 2.9:1.
- **Change:**
  1. Tick button: `role="checkbox"`, `aria-checked={bought}`, `aria-label={name}`.
  2. Every icon button gets a Portuguese `aria-label` (see M1, M4, M5, M7).
  3. Small teal text: use `#9fd6dd` on cards (≥ 4.5:1 on `#2c548c`) or move it to white `#ddebe7`.
  4. Ticked rows: no `filter: brightness`. Instead: name with strike-through + colour `#b7c8cc`, circle filled with a check. Check contrast ≥ 4.5:1.
  5. Remove the header menu button (it does nothing — see S1).
- **Done when:** VoiceOver on iPhone reads every control with a meaningful name and state; an automatic check (e.g. Lighthouse accessibility or axe) reports no "button has no name" and no contrast errors.

---

## SHOULD (makes it clear and pleasant)

### S1. Header — remove "FAST SHOPPING LIST 1.5" and the dead menu
- **Screen:** all ([01](ux-review/01-list.png)).
- **Problem:** The big upper-case title with a version number uses ~85 px of a small screen and says nothing useful while shopping. The ☰ button does nothing.
- **Change:** Smaller header (56 px): left the page title ("Lista de compras" / "A acabar"), right a short counter on the list page "5 por comprar" (5 to buy). Remove ☰. Show the version only at the bottom of the stock page in small grey text ("versão 1.5").
- **Done when:** header ≤ 56 px, no ☰, title changes with the tab.

### S2. Show the Lidl sections as headings
- **Screen:** List.
- **Problem:** The list is already sorted in Lidl walking order and each item has a section (e.g. "Fruta e legumes"), but the user cannot see where one aisle ends and the next starts.
- **Change:** In the open (not ticked) part, insert a small heading row before each new `section` (grey, 13 px, uppercase off). Items with no section go under "Outros" at the end of the open part. Do not show headings in the ticked part.
- **Done when:** with items from 2+ sections, a heading appears above each group, in walking order.

### S3. Ticked items — clearer "in the basket" group
- **Screen:** List ([02](ux-review/02-list-bottom.png)).
- **Problem:** Ticked items are only a bit darker; the open and ticked items blend. With 26 ticked items the 5 open ones are easy to miss.
- **Change:** Divider "No cesto (26)" (from M3) between open and ticked. The ticked group starts **collapsed** when it has more than 5 items, with "Mostrar" / "Esconder" toggle. Ticked style from M9.4.
- **Done when:** open items are always at the top; ticked items are under the divider and can be shown/hidden.

### S4. Empty list state
- **Screen:** List (empty).
- **Problem:** Shows only "No items on the shopping list" plus the "Clear list" button (which does nothing then).
- **Change:** Centred: basket icon, "A lista está vazia", line "Toca em + para adicionar itens.", and a button **"Ver o que está a acabar"** that opens the stock tab. Hide the clear/basket actions when the list is empty.
- **Done when:** with an empty list, that message and button show and no clear button is visible.

### S5. Rename — clear Save / Cancel
- **Screen:** List, edit mode ([03](ux-review/03-edit-name.png)).
- **Problem:** The pencil turns the name into a thin underlined field. There is no Save or Cancel; tapping anywhere else saves. It is not clear that the change renames the item **for good** (also in future suggestions).
- **Change:** Rename lives in the ⋯ sheet (M1): text field + **Guardar** + **Cancelar**, helper text "Muda o nome também nas sugestões." Enter = Guardar, Escape/Cancelar = no change. Empty name → Guardar disabled.
- **Done when:** tapping outside the field does **not** save; only Guardar or Enter saves.

### S6. Feedback after each action
- **Screen:** List, Add sheet, Stock.
- **Problem:** After adding, the sheet closes and the new item lands somewhere in the list (often off-screen). Nothing confirms it.
- **Change:** Snackbar (shared with M2) for add ("«Ovos» adicionado"), remove (with Desfazer), clear (with Desfazer). After closing the add sheet, briefly highlight (1 s, light background) the rows that were just added and scroll the first one into view.
- **Done when:** every add/remove/clear shows a snackbar; a newly added item is visible and highlighted after the sheet closes.

### S7. Portuguese UI text everywhere
- **Screen:** all.
- **Problem:** Item names are Portuguese, but the app talks English ("Search", "Clear list", "Settings", "items", "Estimated stock").
- **Change:** All texts from `src/strings.js` in pt-PT. Minimum set:

| Now | New |
|---|---|
| List | Lista |
| Settings | A acabar |
| Search | Escreve um item (ex.: Leite, Ovos) |
| Clear list | Limpar cesto |
| No items on the shopping list | A lista está vazia |
| N items | ×N |
| Estimated stock: x | (see M6) |
| Avg / Stock / Order / Add | (see M7) |

  Also `<html lang="pt">` and `<title>Lista de compras</title>`.
- **Done when:** no English word is visible in the app (item names excepted).

### S8. Install on iPhone home screen — icon and name
- **Screen:** iPhone "Add to Home Screen".
- **Problem:** `manifest.json` and `index.html` point to `logo192.png` / `logo512.png`, which do not exist in `public/`. On iPhone the home-screen icon becomes a blurry screenshot. Description says "Web site created using create-react-app". `theme-color` is black while the app is blue. The viewport meta tag is there twice.
- **Change:** Add `public/logo192.png`, `logo512.png` and `apple-touch-icon.png` (180×180): white basket on `#22416c`. Manifest: `name` "Lista de compras", `short_name` "Compras", `theme_color` and `background_color` `#22416c`. index.html: one viewport tag `width=device-width, initial-scale=1, viewport-fit=cover`, `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-title" content="Compras">`, `theme-color` `#22416c`, real description.
- **Done when:** on iPhone Safari → Share → Add to Home Screen shows the basket icon and the name "Compras"; it opens full screen without the Safari bar.

### S9. Quantity — readable and easy
- **Screen:** List.
- **Problem:** Quantity appears as a separate teal line "2 items" only when it is not 1; + and − are tiny buttons on every row.
- **Change:** Badge "×2" right after the name (white on a slightly lighter pill, ≥ 4.5:1). Change quantity in the ⋯ sheet (M1). Minimum stays 1 (current logic).
- **Done when:** qty 1 shows no badge; qty 3 shows "×3" on the same line as the name.

### S10. Typing several items — no surprise splits
- **Screen:** Add sheet.
- **Problem:** The text is split on commas **and** on the words " e " / " and ". So "Pão e manteiga" or "Sal e pimenta" becomes two items without warning.
- **Change:** Before adding more than one item, show the result in the "Adicionar" row: "➕ Adicionar 2 itens: Sal · pimenta". The user sees it before pressing Enter. (Keep the split rules.)
- **Done when:** typing "Sal e pimenta" shows "Adicionar 2 itens: Sal · pimenta" before Enter.

---

## NICE (polish)

### N1. Lighter, calmer look
- **Problem:** Heavy dark-blue cards with shadows, gradient background, many teal accents. Looks busy; hard to read in a bright shop.
- **Change:** Light list style: flat rows separated by a 1 px line, no card shadows, no gradient. Keep the blue as header/accent colour. One text size for names (17 px, iOS body), 13 px for secondary text.
- **Done when:** rows have no shadow/box; the page background is one flat colour.

### N2. Swipe to tick / remove
- **Change:** Swipe right on a row = tick/untick; swipe left = remove (with the undo snackbar from M2). Buttons stay for people who do not swipe.
- **Done when:** both swipes work on iPhone Safari and VoiceOver users can still do the same with buttons.

### N3. "Did you mean…?" for near-duplicate names
- **Problem:** The item catalogue already has near-duplicates ("Esparguete" / "Espaguete", "Comida para o cão" / "Comida de cão", "Mistolin" twice on the list). Each wrongly typed name starts a new item with no history, so suggestions get worse.
- **Change:** When the typed name has no exact match but a very close one (same normalised letters, 1–2 letters different), the first row reads "Adicionar «Esparguete»? (já existe)" and the new-name row comes second.
- **Done when:** typing "Espaguete" suggests the existing "Esparguete" first.

### N4. Haptic-like feedback on tick
- **Change:** Short (150 ms) check-mark animation when ticking; respect `prefers-reduced-motion`.
- **Done when:** ticking animates the circle; with reduced motion on, no animation.

### N5. Large text support
- **Change:** Use `rem` units for all text and row heights so iOS "Larger Text" / browser zoom grows the layout without overlaps. Test at 200 % zoom.
- **Done when:** at 200 % zoom no text overlaps or is cut off on the list and the add sheet.

### N6. First-open hint
- **Change:** The first time the app opens on a device (store a flag in `localStorage`), show one dismissable card above the list: "Toca no círculo para marcar como comprado. Usa ⋯ para mudar a quantidade ou remover. A lista é partilhada com a família em tempo real." Button "Percebi".
- **Done when:** the card shows once per device and never again after "Percebi".

---

## Notes for the developer
- Keep all list logic in `src/core/list.mjs` (used also by the CLI and MCP tools); add tests in `list.test.mjs` for `clearBought` and `stockLabel`.
- Test against a **copy** of the data, never the live family list (the live list is shared and changes at once on every phone).
- Check every change at 390×844 in Safari / WebKit and on a real iPhone before publishing.
