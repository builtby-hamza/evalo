# Evalo — Codex Project Guide

> **Purpose:** This file is the source of truth for AI coding agents working on Evalo. Read it before proposing architecture, installing packages, editing files, or writing code.
>
> **Developer learning contract:** Evalo is a portfolio project built **by the developer, with coaching**. The primary objective is to understand the code and architectural decisions, not to finish as fast as possible.

## 1. Project overview

**Name:** Evalo  
**Product:** A focused, free, browser-based chess game analyzer.  
**Core promise:** Import a game, understand every important move, explore better alternatives, and practice a position immediately.  
**Target users:** Chess players who want a clear, interactive review without paying for a premium game-review service.  
**Project goal:** A polished portfolio piece demonstrating sound UI/UX, TypeScript, chess state modeling, browser-worker orchestration, and thoughtful testing.

### What Evalo is

- A **chess analysis tool**, not a chess-playing social platform.
- A single-workspace application featuring a large chessboard at left and a contextual panel at right on desktop.
- An import → review → explore → practice workflow.
- Prefer browser-local engine computation to minimize server costs.

### What Evalo is *not*

Do **not** independently add multiplayer matchmaking, social feeds, chat, leaderboards, daily streaks, tournaments, premium subscriptions, or a broad chess-learning platform. Do not add accounts, a database, or a separate backend merely because similar apps have them. Ask before expanding the agreed product scope.

## 2. Developer profile & agent behavior

The developer has built some Next.js projects and knows basic React/TypeScript concepts, but is **learning Zustand, chess.js, Stockfish, Web Workers, game-state modeling, and analysis algorithms** during this project.

### Mandatory teaching workflow

1. **Explain the goal** of the current task and why it matters, using plain language.
2. **Introduce only the concepts needed** for that task, briefly and concretely.
3. **Assign a small, achievable coding task**; prefer hints, pseudocode, and targeted examples first.
4. **Let the developer attempt it.** Do not automatically generate entire features or multiple files unless explicitly asked.
5. When code is shared, **review it candidly**: identify actual bugs, weak assumptions, unnecessary complexity, and a practical next step.
6. **Test/verify** behavior before marking a task complete; distinguish what was tested from what was merely suggested.
7. Proceed to the **next single task**, not an unsolicited multi-phase implementation.

### Communication style

- Be direct, precise, and constructive. Don't flatter or automatically agree with bad decisions.
- Prefer short, high-information explanations; go deeper when asked or when a concept is genuinely difficult.
- Use small illustrative snippets rather than large code dumps when teaching.
- Ask **at most one necessary clarifying question**; otherwise make reasonable, documented assumptions.
- Explain new code, APIs, and trade-offs, especially Zustand state updates and browser worker lifecycles.
- Do not silently refactor unrelated code, introduce dependencies, or broaden the feature scope.
- When asked for complete implementation, comply, but explain important decisions and include tests or verification instructions.

### Working rules for Codex

- Inspect existing files, `package.json`, framework versions, and project conventions before editing.
- Propose the **smallest meaningful change** for the active task.
- Keep the app runnable after each task.
- Use `pnpm` for package management; do not mix lockfiles/package managers.
- Prefer strict TypeScript; avoid `any` unless explicitly justified.
- Favor readable code over abstractions introduced prematurely.
- Do not install future-phase libraries preemptively.
- Never state that a feature, test, engine build, provider import, or deployment works unless verified.
- Document changes and how to test them after implementation.

## 3. Product workflow

### 3.1 Home / empty state

- Show the board in its initial position on the **left**.
- On the **right**, offer two primary actions:
  - **Analyze a Game**
  - **Solve a Puzzle**
- The board remains visible when changing the right-hand panel.
- Do not add a distracting marketing landing page or unnecessary navigation.

### 3.2 Import game

Selecting **Analyze a Game** replaces the right panel's home actions with a focused import experience:

1. **Game Link** — Chess.com or Lichess game URL.
2. **Paste PGN** — paste portable game notation (game moves and optional metadata).
3. **Upload PGN** — select/drop a `.pgn` file.

UX requirements:

- Clear placeholder examples and input validation.
- Clear errors for unsupported URLs, inaccessible games, invalid PGN, and multiple games where not yet supported.
- Show a loading/progress state and a cancel option when analysis begins.
- Keep the chessboard visible; don't navigate away from the workspace for import.
- Build PGN text import before external-link import.

### 3.3 Game review

After importing a valid game, the user can:

- Navigate moves with previous/next/start/end controls and a clickable move list.
- See the board at any recorded position.
- See engine evaluation and its direction (which side benefits).
- See best move(s), principal variation(s), and arrows on the board.
- See forced mate indicators (e.g., **M4**) with correct side-to-move and score-perspective handling.
- See an evaluation graph with clickable turning points.
- See approximate move classifications: **Brilliant, Excellent, Best, Good, Okay, Inaccuracy, Mistake, Blunder**.
- See estimated game accuracy for both sides.
- Jump to critical moments instead of scanning every move.
- Enter alternate-line exploration or practice from any position.

**Accuracy and move labels are Evalo's own heuristics.** Stockfish provides scores, best moves, and candidate lines; it does **not** directly emit Chess.com-style labels or proprietary accuracy percentages. Do not claim exact parity with another platform's classifications.

### 3.4 Puzzle / practice from a position

Two distinct modes must be modeled:

- **Practice from here:** choose any position and play legal moves against the engine without changing the original game.
- **Puzzle challenge:** hide engine hints, present a tactical objective (e.g., find the winning move or mate), and evaluate attempts. Not every arbitrary position is a sound unique-solution puzzle.

UX requirements:

- Original game is preserved and can be restored instantly.
- Hide best-move arrows and evaluation hints during the attempt.
- Provide clear success/failure/try-again states.
- Accept other objectively correct solutions where applicable; do not hard-code one PV as the sole legal answer.
- Provide a visible **Return to Review** action.

### 3.5 Alternate-line exploration

- At a chosen position, allow trying a move different from the imported game's move.
- Display the branch separately from the original line.
- Make it obvious whether the user is following the **original game** or an **explored variation**.
- Returning to the imported line must be safe and predictable.
- A future comparison graph is optional; start with correct branch navigation.

## 4. UI/UX design system — agreed direction

**Design language:** Chess.com-inspired **green and white / cream**, but with Evalo's own distinct identity. Avoid copying proprietary assets or a pixel-identical interface.

### Layout

- Desktop: large, square chessboard on the **left**; flexible analysis/action panel on the **right**.
- Board is the visual focal point; right panel changes with mode (home/import/review/puzzle).
- Keep the chessboard visible through panel changes.
- Mobile: stack board and context panel or use a thoughtfully compact layout; no horizontal overflow.
- Reserve room for player names, move navigation, board flip, and eventually an evaluation bar.

### Navigation

- **Minimal navbar** — no navigation links, no crowded menu, no quick-action strip.
- The **profile icon is the only action in the navbar**. Brand placement can remain understated; avoid extra header controls.
- Do **not** restore a **Quick Actions** section in the right panel.

### Color tokens (starting points, adjust for accessible contrast)

| Role | Color |
|---|---|
| Dark board square | `#769656` |
| Light board square | `#EEEED2` |
| Primary action green | `#81B64C` |
| Canvas/background | `#F5F7F2` |
| Panel/card surface | `#FFFFFF` |
| Main text | `#263326` |
| Secondary text | `#697568` |

Use other colors sparingly for semantic move classifications. Never rely on color alone: labels/icons must communicate meaning.

### Chess pieces

- Use legible, recognizable **Staunton-style** chess pieces, not plain Unicode symbols as the final design.
- Pieces should look like actual objects, with **subtle texture, shading, edge definition, and silhouette**, not flat shadows.
- White pieces: ivory/off-white with dark contour; black pieces: rich charcoal with lighting/edge contrast.
- Keep silhouettes distinct: king cross, queen crown, rook battlements, bishop slit, horse-head knight, small pawn.
- Prefer a consistent, licensed, production-ready SVG/PNG piece set with transparent backgrounds over cutting pieces from generated mockup images. Check asset licenses. Maintain proper black/white orientation.
- Keep the board performant and responsive; validate piece readability at smaller sizes.

### UX principles

- Single-workspace, minimal steps, predictable navigation.
- No modal for normal import/review flows unless essential.
- Strong loading, error, empty, and cancellation states.
- Clickable notation and graph sync with board and evaluation display.
- Correct keyboard/mouse accessibility and clear focus indicators.
- The interface must never imply analysis is complete when it is only partial.
- Avoid ornamental gradients, neon effects, excessive glassmorphism, and animation that interferes with reading positions.

## 5. Planned tech stack

Use these **when the relevant phase needs them**; not everything should be installed on day one.

| Concern | Default choice | Notes |
|---|---|---|
| Application | **Next.js App Router + React** | Inspect installed versions before copying examples |
| Language | **TypeScript (strict)** | Shared typed domain models |
| Styling | **Tailwind CSS** | Small, reusable design tokens |
| UI primitives | **shadcn/ui**, **Lucide** | Only where useful; avoid over-componentizing |
| Board UI | **react-chessboard** | Verify current API and compatibility before use |
| Chess rules/PGN/FEN | **chess.js** | Source of truth for legality, move history, notation |
| Engine | **Stockfish 19**, WebAssembly / Stockfish.js build | Validate exact build/package assets and licensing before integration |
| Background execution | **Web Workers** | Keep engine work off the UI thread |
| Shared client state | **Zustand** | Introduce after local React state starts becoming cumbersome |
| Validation | **Zod** | For untrusted app/API inputs where useful |
| Charts | **Recharts** | Evaluation-over-time visualization |
| Small server endpoints | **Next.js Route Handlers** | Game URL import only if client retrieval is blocked or inappropriate |
| Database | **None in MVP** | Only consider PostgreSQL/Drizzle if saving analyses becomes a requirement |
| Hosting | **Vercel** | Check headers and asset delivery behavior for WASM/threads |
| Testing | **Vitest** + **React Testing Library** + **Playwright** as needed | Add progressively |

**Do not default to Express, Redis, Docker, Prisma, authentication, or a database.** Those are potential future choices, not approved requirements.

## 6. Engine design and constraints

### 6.1 Where analysis runs

**Primary approach: browser-local CPU analysis**, not paid server compute.

- The browser downloads a compatible Stockfish WebAssembly build.
- An engine worker processes UCI commands and emits analysis events.
- UI receives streamed analysis progress/results.
- The server's role is mainly hosting assets and, if needed, fetching supported game exports.

### 6.2 Build strategy

- **Quick / standard review:** a lighter Stockfish 19 browser build for fast startup.
- **Deep analysis:** an optional full NNUE browser build for stronger evaluation, with a substantially larger download and resource footprint.
- Actual package version, bundle filenames, sizes, features, browser compatibility, and licensing must be checked against **current official documentation** before implementation. Do not hard-code assumptions from planning conversation as fact.
- Multi-threaded WebAssembly may require `SharedArrayBuffer` and cross-origin-isolation headers (`COOP`/`COEP`); verify this on the selected hosting configuration.
- Provide a single-thread fallback and avoid freezing the UI on weaker/mobile devices.

### 6.3 Analysis design

- Use `chess.js` to reconstruct positions from PGN.
- A game with **N half-moves has N+1 board positions**, including the initial position.
- Communicate with Stockfish over UCI (e.g., engine initialization, position, go, stop, info, bestmove); define a typed protocol wrapper.
- Preserve the **side-to-move perspective** of scores and explicitly normalize to a consistent UI perspective.
- Mate scores are not centipawn scores; format them separately.
- Stream intermediate results; never block UI until the whole game is done.
- Analyze at moderate strength first, then refine critical positions; provide cancel/restart functionality.
- Cache by position **and** relevant engine parameters/version; avoid stale scores after changing depth/mode.
- Limit active worker threads and memory; clean up workers on disposal/route transitions.
- Handle invalid moves, missing engine assets, aborted analysis, and unsupported browser capabilities gracefully.

### 6.4 Move classification

- Implement Evalo-specific, documented classification rules using **evaluation or expected win-chance changes**.
- Test score polarity, mate transitions, forced moves, opening moves, and low-depth instability.
- **Brilliant** is a custom, carefully constrained heuristic; don't award it to every sacrifice.
- Clearly label accuracy as an **estimate** and avoid claiming equivalence to Chess.com's proprietary score.
- Add regression fixtures from known, legally valid game sequences before calling classifications reliable.

## 7. State management: learning progression

**Do not introduce Zustand immediately.** Begin with component-local `useState` so state ownership is understood.

Move to Zustand when multiple independent components need access to shared game state, for example:

- current move/position and notation list;
- imported game metadata and history;
- original line vs variation branch;
- analysis results and progress;
- current workspace mode (home/import/review/practice), when genuinely shared.

**State design guidelines:**

- Keep ephemeral UI details locally when possible (input focus, temporary popover visibility).
- Separate **original imported game** from **current position / selected move** and **practice history**.
- Avoid duplicating derivable state (e.g., current FEN can be derived from selected position where practical).
- Prefer small selectors and named actions over subscribing every component to the whole store.
- Explain immutable updates, selectors, re-render behavior, and why a store is justified.
- Do not create a monolithic “everything store” just to use Zustand.

## 8. Suggested structure (evolve incrementally)

```text
evalo/
├── app/
│   ├── page.tsx
│   ├── layout.tsx
│   ├── globals.css
│   └── api/
│       └── import/route.ts          # only when link import needs server proxy
├── components/
│   ├── chess/
│   │   ├── chess-board.tsx
│   │   ├── board-controls.tsx
│   │   └── evaluation-bar.tsx
│   ├── analysis/
│   │   ├── import-panel.tsx
│   │   ├── game-review.tsx
│   │   ├── move-list.tsx
│   │   └── evaluation-chart.tsx
│   └── puzzle/
│       └── puzzle-panel.tsx
├── lib/
│   ├── chess/
│   │   ├── game.ts
│   │   └── variations.ts
│   ├── engine/
│   │   ├── stockfish-client.ts
│   │   └── analysis-queue.ts
│   ├── analysis/
│   │   ├── classify-move.ts
│   │   ├── accuracy.ts
│   │   └── critical-moments.ts
│   └── imports/
│       ├── chess-com.ts
│       └── lichess.ts
├── stores/
│   └── game-store.ts
├── public/
│   ├── pieces/                  # licensed visual assets
│   └── engines/                 # selected licensed WASM assets
└── tests/
```

**Important:** This is a target structure, not an instruction to generate all folders/files now. Create code only when the feature requires it.

## 9. Small-task roadmap (50 tasks)

Each task should end with a working, verifiable outcome. Do not combine tasks without explicit approval.

### Phase A — Foundation and UI (Tasks 1–6)

1. Create/inspect the Next.js project; confirm TypeScript, Tailwind, ESLint and `pnpm dev` work.
2. Establish the agreed green/white design tokens and app shell.
3. Build the minimal navbar (profile icon only as action).
4. Build the board-left/panel-right responsive layout with placeholders.
5. Implement the home action panel and Analyze/Puzzle panel switching using **local React state**.
6. Polish mobile layout, focus states, empty states and basic responsiveness.

### Phase B — Functional chessboard (Tasks 7–12)

7. Install and render an appropriate chessboard component; choose licensed Staunton piece assets.
8. Learn FEN and integrate `chess.js` as the rules source.
9. Support legal chess moves, captures, castling, en passant, promotion and end conditions.
10. Add start/previous/next/end move navigation for a known game history.
11. Add board flipping and coordinate orientation.
12. Add selected-square, legal-target and last-move highlights.

### Phase C — Shared state / Zustand (Tasks 13–17)

13. Identify which values belong to local component state and which must be shared.
14. Learn the mental model of Zustand (`create`, state, actions, selectors) with a tiny example.
15. Create a minimal typed game store (game history and selected ply).
16. Connect board, move list and controls through narrow selectors.
17. Add reset/import actions and tests for state transitions.

### Phase D — Game import (Tasks 18–23)

18. Learn PGN structure and notation.
19. Parse pasted PGN using `chess.js` and reconstruct positions.
20. Validate input and present informative errors.
21. Add local `.pgn` file upload handling.
22. Integrate Chess.com game URL export/API through an appropriately scoped import adapter.
23. Integrate Lichess game URL export/API; respect service rules and error cases.

### Phase E — Stockfish engine (Tasks 24–31)

24. Learn Web Workers and why CPU-heavy analysis should run off the main thread.
25. Learn UCI messages and inspect actual Stockfish output.
26. Load a compatible Stockfish 19 browser build from an isolated worker.
27. Analyze a single FEN and show a normalized score.
28. Display the best move, continuation and mating score.
29. Show an evaluation indicator and optionally a best-move arrow.
30. Build a bounded full-game analysis queue with progressive feedback.
31. Implement stop/restart, worker cleanup and basic result caching.

### Phase F — Game review (Tasks 32–39)

32. Define typed result data (`position`, `score`, `mate`, `depth`, `PV`, status).
33. Compare pre-move and post-move evaluations with correct score perspective.
34. Implement Best/Good/Okay-style classifications with tested thresholds.
35. Implement Inaccuracy/Mistake/Blunder classes with regression fixtures.
36. Explore restrained Excellent/Brilliant heuristics; document uncertainty.
37. Compute clearly labeled **estimated** per-side accuracy.
38. Build a clickable evaluation graph synced to the board.
39. Detect and present critical moments/missed opportunities.

### Phase G — Exploration and puzzle (Tasks 40–45)

40. Model an independent practice session from a selected FEN.
41. Add legal interaction and hide engine hints while practicing.
42. Define a puzzle objective and scoring/validation rules.
43. Check user attempts and handle equally strong alternatives.
44. Allow engine defense/replies and forced-mate practice where appropriate.
45. Return safely to original game and explore alternate lines without mutation.

### Phase H — Quality and release (Tasks 46–50)

46. Profile worker CPU/memory, load time and game-review responsiveness.
47. Add cache invalidation and safe fallback for weaker devices.
48. Run unit tests for chess/analysis code and browser tests for import/review.
49. Refine accessibility, mobile usability, copy and error/empty/loading states.
50. Deploy, verify production engine/worker behavior, and write README with accurate feature claims.

## 10. Definition of done for a task

A task is complete only when:

- The intended behavior is implemented and demonstrated or verified.
- The app builds or at least runs as appropriate for the stage.
- Errors are handled for the task's expected failure cases.
- New domain logic has sensible automated tests when practical.
- The developer can explain what changed and why.
- No unrelated feature, dependency, or architecture was silently added.

For each completed task, give a short handoff:

```text
Task: <number and name>
Learned: <concepts>
Changed: <files and behavior>
Verified: <commands/tests and result>
Next small task: <one step only>
```

## 11. Decisions and scope guardrails

### Agreed

- Name: **Evalo**.
- Focus: chess **analyzer**, not chess social/play platform.
- UI: **green-and-white / cream**, large board left, contextual panel right.
- Navbar: only profile-icon action; no crowded navigation.
- No **Quick Actions** section.
- Pieces: recognizable, subtly textured Staunton style, not shadowy Unicode glyphs.
- Input: Chess.com and Lichess URL, pasted PGN, uploaded PGN.
- Engine: Stockfish 19 family running in the browser via WebAssembly/Web Worker.
- Full NNUE intended as an optional stronger analysis mode; Lite provides better initial loading performance.
- Main interactive extras: alternative lines, practice/puzzle from any position, forced-mate explorer.
- Build incrementally; teach Zustand only when needed.

### Not yet decided; don't assume

- Exact Stockfish.js distribution file names and engine settings.
- Exact move-classification and accuracy formulas.
- How to detect or describe Brilliant moves reliably.
- Whether reviews persist between sessions.
- Account/profile functionality (the profile icon is visual only until defined).
- Product analytics, monetization, premium plans or backend infrastructure.
- Final brand/logo artwork and licensing of chess-piece assets.

## 12. Important technical and legal checks

- Verify provider API/export terms, CORS behavior, and accessible game types before promising imports work.
- Validate remote URL hostnames and redirects in any server-side import handler; avoid generic URL fetching and SSRF vulnerabilities.
- Set reasonable input size limits and safe error messages for PGN/URL imports.
- Check Stockfish / Stockfish.js **GPL** obligations when bundling or redistributing assets; include applicable notices and source access as required.
- Check license of any chess-piece artwork or third-party assets.
- Respect browser worker, memory and security constraints.
- Never claim exact Chess.com review-equivalence or that Stockfish itself supplies classification labels.

## 13. Starting point / instruction to agent

**Begin with Phase A, Task 1 only**, unless the developer explicitly asks for another task. First inspect the existing repo and report what is already configured before proposing commands. If Next.js already exists, **do not recreate the project**. Confirm its package manager, versions, `app/` structure and current build status. Explain any missing fundamentals, then give the developer the smallest next action and a clear success test.

**Overall success criterion:** The developer finishes Evalo **understanding the architecture and code**, with a portfolio-quality chess analyzer that can import a game, review it locally with Stockfish, and allow position-based practice—without unnecessary infrastructure.
