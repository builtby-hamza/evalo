# Evalo

A browser-based chess analysis workspace, built incrementally with Next.js, React, TypeScript, and Tailwind CSS.

## Current UI milestone

- Green/cream responsive workspace with a board on the left and a contextual panel on the right.
- Minimal brand header; the profile icon is visual only.
- Home, import, and puzzle panels controlled by local React state.
- Legal local moves with chess.js, by dragging, clicking, or using the keyboard.
- Selected-square, legal-target, and last-move highlights.
- Move history, first/previous/next/last navigation, board flipping, reset, undo, and promotion selection.
- Classic Cburnett SVG pieces from Lichess; artist attribution, editable sources, and GPL license are included in public/pieces/cburnett.
- PGN, link, and file input interfaces; file selection includes a bounded text preview and error handling.

Game loading, external URL retrieval, Stockfish, scores, accuracy, and puzzle checking are **not connected yet**. The UI labels those features as upcoming.

## Development

Use pnpm (the version is pinned in package.json):

```sh
pnpm install
pnpm dev
```

Open http://localhost:3000. If an older dev session still serves the previous stylesheet, restart it and refresh the page.

## Board interaction

Use the **Dark mode** switch beside the workspace heading to change appearance. Light mode uses an opaque warm off-white canvas and cream cards. Dark mode themes the whole workspace; the chessboard colors stay consistent. Your choice is saved locally and applied before the page paints on your next visit. The switch also works if browser storage is unavailable, although that choice cannot be saved.

Drag a piece, or click its starting square and destination. Keyboard users can tab into the board, use arrow keys to navigate, and press Enter or Space to select a piece and its destination.

The board is currently a local scratch line. Making a move from an earlier position replaces the continuation of that scratch line. Imported games and independent variations will be modeled separately in a later milestone.

Expand **Board options** to choose a pawn promotion piece or undo the last move.

Select a piece belonging to the side to move to show legal destinations: dots mark empty squares and rings mark captures. Click the selected piece again to deselect it. Opposing pieces cannot be selected or dragged until their turn.

Right-click and drag between squares to draw green arrows. Repeat an arrow to remove it; left-click the board or change positions to clear annotations. Drawing arrows is independent of whose turn it is.

The board intercepts out-of-turn pointer presses before drag activation and disables browser-native image/selection dragging. Right-button annotation uses pointer capture, so its preview continues even when the pointer leaves the board and comes back before release.

## Verification

```sh
pnpm lint
pnpm build
pnpm test:ui
```

The UI tests use Playwright with installed Google Chrome, at desktop and mobile viewport sizes. Build first; the test configuration launches the production server on port 3001, or reuses one already there. Stop an older server on port 3001 after rebuilding so tests see the current build.

To check another installed Chromium browser, set `EVALO_BROWSER_PATH` to its executable path before running the tests. Regression checks include held-button attempts to lift out-of-turn pieces and right-drag previews across the board boundary.

Tests cover rendered theme colors, panel switching, draft retention between import/puzzle panels, valid and invalid moves, navigation, flipping/resetting, file selection/errors, keyboard moves, and dragging. Screenshots are written to the ignored test-results directory.

## Current state ownership

The page owns the active workspace mode, local move sequence, selected half-move, orientation, promotion choice, and selected square. The visible position is derived from the move sequence and selected half-move. The import component owns its input drafts.

Zustand, engine workers, and backend services are intentionally deferred until their respective tasks. See AGENTS.md for the product scope and learning roadmap.

## Next small task

Parse one pasted PGN with chess.js and reconstruct its positions without losing the original game.
