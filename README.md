# Portfolio

My personal site: one page with a bio, work history, and side projects on a dotted-notebook background.

Page copy lives in `src/content.tsx`. The dot grid and cursor spotlight are tuned with CSS variables (`--dot-*`, `--spot-*`) in `src/index.css`.

Built with React, TypeScript, and Vite. Uses [Bun](https://bun.sh) as the package manager and script runner.

## Development

```bash
bun install
bun run dev      # start dev server
bun run build    # type-check, build, and prerender the page to static HTML
bun run lint     # lint with oxlint
bun run test     # run the Vitest suite
```

## ASCII animals lab

A dev-only tool for dialing in ASCII animal loops. Run `bun run dev` and open `/lab/ascii-animals.html`. Animals (koi, swallow, butterfly, jellyfish, sea turtle) are parametric models in `src/ascii/models/`, drawn as colored glyph cells; every control re-renders live, and the Flock controls draw several instances with seeded positions, sizes and timing. **Save** writes `src/ascii/<name>.json` (frames, fps, palette and per-cell colors) and `src/ascii/<name>.config.json` (control state); **Load** reopens a saved config. Play a saved loop with `AsciiAnimation` from `src/ascii/AsciiAnimation.tsx`. The lab page and its save endpoint never ship in the build.
