## Helpers

Use collections helpers in `src/lib/collections.ts`.

- Use `find(array, 'id', id)` instead of `array.find(item => item.id === id)`
- Use `pluck(arr, 'id')` instead of `arr.map(item => item.id`
- Use `range(100)` for an array of numbers

## Code Style

The only allowed abbreviations are:

- `i` for `index`
- `tx` for `transaction`
- `req`/`res` for `request`/`response`

## File Layout

Organize each file by who imports it, and move it when its importers change:

- **Component-private**: one component → sibling in that component's folder. A child gets a subfolder once it has private files.
- **Page-local**: one section → closest folder its importers share, under `-components/`, `-hooks/`, or `-lib/`. A route file owns its folder; a leaf route uses its parent's.
- **Shared**: several sections, shared code, or the app shell (`__root.tsx`, `_layout.tsx`) → `src/shared/<Component>/`, `src/hooks/`, `src/lib/`.

A section is one folder or top-level page under `src/routes/_layout/`.

Each component gets a folder holding its CSS module, `Dynamic*` wrapper, and tests. Import by full path, no `index.ts` barrels. Name page CSS modules after the route file.

`src/functions/` and server-only `src/lib/` helpers stay put.

## Tests

Use helpers in `test/mocks.ts` to generate test data.

## Package Manager

Use `pnpm` to manage dependencies and run scripts.

## Scroll Restoration

`@tanstack/router-core` is patched (`patches/`) so the router skips scroll restoration for anything inside `data-scroll-restoration="off"`. Put it on horizontal swipe scrollers, since the router restores positions by DOM position and writes them onto the wrong element.

## Domain Docs

Use the terms in `GLOSSARY.md` for UI text, code names, and tests. See `docs/agents/domain.md`.
