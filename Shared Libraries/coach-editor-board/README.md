# Coach Editor Board — shared library

Single shared copy of the Gambit Coach Portal board editor. It was extracted from the Coach Portal **Puzzles** (`Super User for Puzzles V2.2.html`) and **Studies** (`Super user for Studies V2.2.html`) pages so both pages use the same piece palettes, FEN feeder and square-editing logic instead of duplicate inline copies.

## Files

| File | Purpose |
| --- | --- |
| `coach-editor-board.js` | Framework-free classic script. Exposes `window.CoachEditorBoard` with `CoachEditorBoard.mount(options)`. Renders the black/white piece palettes and the FEN feeder, and handles board editing. |
| `coach-editor-board.css` | All styles, scoped under `.coach-editor-slot`, `.coach-editor-toggle` and `.ceb-*` classes. Dark Coach Portal theme. |
| `demo.html` | Standalone demo — serve over HTTP (e.g. `python -m http.server`) and open in a browser. |

## Quick start

```html
<link rel="stylesheet" href="../Shared Libraries/coach-editor-board/coach-editor-board.css" />
<script src="../Shared Libraries/coach-editor-board/coach-editor-board.js"></script>

<!-- Placeholders in the host page -->
<div data-coach-editor-slot="black-palette"></div>
<!-- board element -->
<div data-coach-editor-slot="white-palette"></div>
<div data-coach-editor-slot="fen-feeder"></div>
<button type="button" data-coach-editor-toggle>🛠️ Editor</button>

<script>
  const editor = CoachEditorBoard.mount({
    initialActive: false,
    getGame: () => state.studyGame,
    setGame: (game) => { state.studyGame = game; },
    getBoard: () => state.studyBoard,
    onChange: (fen, { source, game }) => {
      if (source === 'load') { /* update turn/coordinate labels */ }
      triggerEngineAnalysis();
    },
    onSavePosition: async (fen) => { /* save the position */ },
    notify: showToast,
    saveButtonLabel: 'Save Pos',
  });
</script>
```

The host page owns the `chess.js` game and `chessboard.js` board. The library needs `window.Chess` (or `options.Chess`) to validate edited/loaded FENs.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `initialActive` | `false` | Whether the piece palettes start visible. The FEN feeder is always visible. |
| `getGame()` | — | Returns the host page's current `Chess` instance. |
| `setGame(game, fen)` | — | Stores the replacement `Chess` instance after an edit or FEN load. |
| `getBoard()` | — | Returns the host page's `chessboard.js` instance. The library calls `board.position(fen, false)`. |
| `onChange(fen, meta)` | — | Called after a square edit (`meta.source === 'edit'`) or FEN load (`meta.source === 'load'`). `meta.game` is the new `Chess` instance. |
| `onSavePosition(fen, editor)` | — | Called when the FEN bar's save button is pressed. |
| `notify(message, type)` | — | Toast hook; `type` is `info`, `success` or `error`. |
| `saveButtonLabel` | `'Save Pos'` | Text for the FEN bar save button. |
| `saveButtonTitle` | `'Save this edited position'` | Tooltip for the FEN bar save button. |
| `activeMessage` | `'Board Editor active: click/drag pieces to edit.'` | Toast message shown when the editor is switched on. |
| `Chess` | `window.Chess` | Optional `chess.js` constructor override. |
| `blackPalette` / `whitePalette` / `fenFeeder` | `[data-coach-editor-slot="black-palette"]` etc. | Element or selector for each mount slot. |
| `toggleButton` | `[data-coach-editor-toggle]` | Element, selector or list of buttons that toggle the editor. |

## Controller API

| Method | Description |
| --- | --- |
| `isActive()` / `setActive(bool)` / `toggle()` | Read or change whether the palettes are visible. Turning the editor off resets the selected tool to Hand. |
| `hasSelectedPiece()` / `getSelectedPiece()` | Whether a palette tool is selected, and which piece code (`'K'`, `'k'`, `'trash'` or `null` for Hand). |
| `selectPiece(code)` | Select a piece, `'trash'`, or `null` for the Hand tool. |
| `handleSquareClick(square)` | Apply the selected tool to an algebraic square (e.g. `'e4'`). Returns `true` when the editor consumed the click. Use this from the board's tap/click handler. |
| `setFenInput(fen)` / `getFenInput()` | Read/write the FEN feeder text box. Call `setFenInput` whenever the host page loads a new position or steps through moves. |
| `getCurrentFen()` | The current game FEN (falls back to the FEN input). |
| `copyFen()` / `applyFenInput()` / `savePosition()` | Programmatic equivalents of the FEN bar buttons. |
| `destroy()` | Remove listeners and rendered markup. |
| `elements` | References to the rendered slots, input, save button and toggle buttons. |

## Coach Portal integration

- The Coach Portal React shell (`Coach portal/src/CoachPortal.jsx`) imports the raw `.js`/`.css` from this folder and injects them into every page iframe head, because the pages run inside `srcDoc` iframes.
- The Pages (`Super User for Puzzles V2.2.html`, `Super user for Studies V2.2.html`) also reference `./Shared Libraries/coach-editor-board/...` directly so standalone pages keep working. The Coach Portal Vite config serves that path in dev and copies the two files into `dist/Shared Libraries/coach-editor-board/` during build.
- The Coach Portal deploy workflow checks out this folder from the `students-portal` repository (`COACH_SHARED_LIBRARIES_DIR`).
- On both pages **Save Pos** overwrites the active sum's starting FEN in place (no new sum / no duplicate rows). Studies answer saves overwrite the active chapter's existing Supabase row.

## Provenance

Extracted from the inline "Lichess Board Editor" blocks (palette markup, `palette-btn.active-piece` styles, FEN feeder and `toggleEditorPalette` / `selectEditorPiece` / `handleEditorSquareClick` / `applyFenFromFeeder` logic) in the two Coach Portal pages. The pages keep only the board container and the page-specific Save Position callbacks.
