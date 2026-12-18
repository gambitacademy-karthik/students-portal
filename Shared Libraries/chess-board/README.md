# AcademyBoard — shared chess board kit

A framework-agnostic chess board module extracted from the Gambit Chess Academy Student Portal. Drop this folder into a future project to get the same board experience without copying logic out of the portal pages.

## What's inside

| File | Purpose |
| --- | --- |
| `academy-board.js` | `AcademyBoard` wrapper around chessboard.js + chess.js: drag & drop, click/tap to move, highlights, coordinates, pawn promotion, resizing, piece fallback |
| `academy-board.css` | Square cursors, highlight colour layers and the built-in promotion modal |
| `demo.html` | Self-contained demo page (open it in a browser) |

## Dependencies

Load these before `academy-board.js` (the demo uses the same CDN versions as the portals):

```html
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/chessboard-js/1.0.0/chessboard-1.0.0.min.css" />
<script src="https://cdnjs.cloudflare.com/ajax/libs/jquery/3.6.0/jquery.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/chessboard-js/1.0.0/chessboard-1.0.0.min.js"></script>
<link rel="stylesheet" href="academy-board.css" />
<script src="academy-board.js"></script>
```

## Quick start (plain HTML)

```html
<div class="board-coord-container">
  <div id="rank-labels" class="board-rank-labels"></div>
  <div id="board"></div>
  <div id="file-labels" class="board-file-labels"></div>
</div>

<script>
  const game = new Chess();

  const board = AcademyBoard.mount('board', {
    position: game.fen(),
    orientation: 'white',
    game: () => game,
    coordinates: { rank: '#rank-labels', file: '#file-labels' },
    onMove: (from, to, promotion) => {
      const move = game.move({ from, to, promotion: promotion || 'q' });
      if (!move) return 'snapback';
    },
  });
</script>
```

React / Vite: `academy-board.js` is a classic script that exposes `window.AcademyBoard` (and a CommonJS export). Import it for its side effect after the CDN scripts have loaded, or copy the two files into `public/` and load them with `<script>`/`<link>` tags.

## Features

- **Drag & drop** — legal moves validated through chess.js, with optional drag guards.
- **Click / tap to move** — tap a piece to see legal destinations, tap a destination to move; includes touch handling and mouse/touch double-fire protection.
- **Legal-move hints** — selecting a piece highlights it and all destination squares.
- **Highlight layers** — `highlight-selected`, `highlight-hint`, `highlight-engine-move`, `highlight-piece-hint`, `highlight-move`, `highlight-best`, `highlight-blunder`, `highlight-last-move`. Persistent base highlights stay applied across selection changes.
- **Coordinates** — optional outside rank/file label elements that follow orientation and flips.
- **Pawn promotion** — detects promotion moves (push and capture), opens a modal, and passes the chosen piece to `onMove`. Uses an existing `#promotion-modal`-style element or creates a built-in modal automatically.
- **Flip, resize, orientation** — proxies `position()`, `orientation()`, `flip()`, `resize()`; auto resize uses `ResizeObserver` + window resize for iframes and mobile.
- **Self-contained piece set** — the standard Wikipedia pieces are embedded as data URIs, so boards render without depending on an external image host. Failed loads for custom themes fall back to the embedded pieces and then the GitHub raw theme.
- **Static boards** — pass `interactive: false` for review/mini boards.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `position` | `'start'` | Initial FEN or `'start'`. |
| `orientation` | `'white'` | `'white'` or `'black'`. |
| `draggable` | `true` | Enable drag & drop. |
| `showNotation` | `false` | chessboard.js built-in inner notation (the kit's external labels are separate). |
| `pieceTheme` | Wikipedia CDN | chessboard.js piece theme. |
| `useInlinePieces` | `true` | Serve standard Wikipedia piece codes from the embedded data URIs instead of an external image host. |
| `interactive` | `true` | Set `false` for static boards (review, mini previews). |
| `game` | `null` | Chess instance or getter (`() => state.game`). |
| `canInteract(game)` | always `true` | Global guard, e.g. `() => isPlayerTurn()`. |
| `canDrag(source, piece, game)` | piece matches side to move | Drag guard. |
| `canSelect(square, piece, game)` | piece matches side to move | Click/tap selection guard. |
| `onMove(from, to, promotion, game, context)` | — | Apply the move in your app. Return `'snapback'` to reject. `context.fromDrag` tells drag from click. |
| `onSelectionChange(square)` | — | Notified when selection changes (`null` when cleared). |
| `onPromotionCancel()` | — | Called when promotion is cancelled. |
| `selectionHighlightClasses` | `['highlight-selected', 'highlight-hint']` | Classes removed when selection is cleared or moved. Add `'highlight-piece-hint'`, `'highlight-engine-move'`, etc. to clear them too. |
| `coordinates` | `null` | `{ rank: '#rank-labels', file: '#file-labels' }`. |
| `promotionModal` | `'auto'` | Selector (e.g. `'#promotion-modal'`), `'auto'` for the built-in modal, or `false`. |
| `promotionChoiceSelector` | `'.promo-choice-btn'` | Buttons inside an existing modal; each needs `data-piece="q|r|b|n"`. |
| `bindPromotionChoices` | `true` | Set `false` if your own markup handles promotion clicks. |
| `autoResize` | `true` | Observe container/window and resize automatically. |
| `reselectOnFailedMove` | `false` | Re-select a clicked own piece after `onMove` returns `'snapback'`. |

## Methods

- `board.position(fen, animate)` / `board.orientation(value?)` / `board.flip()` / `board.resize()`
- `board.selectSquare(square)` / `board.clearSelection()` / `board.handleSquareTap(square)`
- `board.highlightSquare(square, className)` / `board.clearHighlights(classes?)`
- `board.setBaseHighlights(className, squares)` / `board.clearBaseHighlights(className?)` / `board.reapplyHighlights()`
- `board.openPromotion(from, to)` / `board.choosePromotion(piece)` / `board.cancelPromotion()`
- `board.renderCoordinates(orientation?)` / `board.syncPosition()` / `board.destroy()`

## Promotion modal markup

If you want your own modal instead of the built-in one, include markup like the portal pages and point `promotionModal` at it:

```html
<div id="promotion-modal" class="hidden">
  <button class="promo-choice-btn" data-piece="q">Queen</button>
  <button class="promo-choice-btn" data-piece="n">Knight</button>
  <button class="promo-choice-btn" data-piece="r">Rook</button>
  <button class="promo-choice-btn" data-piece="b">Bishop</button>
</div>
```

The kit toggles the `hidden` class (and inline `display: flex/none`) when showing/hiding the modal.
