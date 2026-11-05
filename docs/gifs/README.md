# Composer mascot sources

These GIFs are the artwork source for the composer mascot. The client never
loads them: `scripts/mascot-assets.py` converts them into lossless animated WebP
clips and still PNG fallbacks under `assets/mascot/`, and the runtime asks the
DSH package asset route for those emitted files. `docs/gifs/` is not included in
the npm package: `files` ships only `lib`, `cordis.patch.yml`, and the
licences, and the generated manifest is compiled into the client bundle.

## State map

| State | Source GIF | Frames | Duration | Still frame |
| --- | --- | --- | --- | --- |
| `idle` | `蓝鲸奶茶循环动画.gif` | 8 | 1440 ms | 0 |
| `working` | `戴橙色耳机的蓝鲸律动动画.gif` | 8 | 1280 ms | 0 |
| `thinking` | `蓝色鲸鱼思考问号动画.gif` | 8 | 2080 ms | 2 |
| `sleeping` | `睡觉吐泡泡的蓝鲸动画.gif` | 8 | 2080 ms | 2 |
| `error` | `蓝鲸电脑报错反应动画.gif` | 8 | 1440 ms | 1 |

`docs/gifs/mascot.json` is the authoritative list. Each state names its GIF and
the frame used as the reduced-motion still.

## Rebuilding the runtime assets

Requires Python 3 and Pillow. Only the authoring machine needs them; the
generated files are committed.

```sh
npm run mascot:assets   # read mascot.json, crop, convert, write assets + manifest
npm run check:mascot    # validate hashes, dimensions, frame counts, budgets
```

The converter:

1. composites every frame onto the declared 384×512 canvas;
2. computes one union alpha box across all five states, adds 2% padding, and
   uses that single crop for every state (so the whale keeps one scale and one
   baseline);
3. scales the crop into the 192×188 art box and centers it in the 192×208 cell
   with its feet on the bottom edge;
4. writes `<state>-<sha1:12>.webp` and `<state>-<sha1:12>.png`, deletes stale
   generated files, and rewrites both `src/client/features/mascot/manifest.json`
   and the literal `require.asset(...)` references in
   `src/client/features/mascot/references.ts`.

The cell is authored at 192×208 for a crisp downscale, but the runtime displays
it at 96×104 on the composer card's top-right edge.

`npm run build` copies `assets/mascot/` to `lib/assets/mascot/`. The client's
literal `require.asset("plugins/dsh-deepclaude/assets/mascot/<file>")` calls are
what make the package assets visible to the host loader.

## Replacing or adding artwork

- **Replacing a GIF:** keep the same state and file name in `mascot.json`, or
  update the `file` field, then run the two commands above and commit the GIF,
  the regenerated `assets/mascot/` files, `manifest.json`, and `references.ts`.
- **Changing a still frame or a source file:** edit `mascot.json` and rebuild.
  The still index must be inside the GIF's frame range.
- **A different canvas:** update `canvas` in `mascot.json`. A GIF whose frame
  size differs from the declared canvas is centered and a warning is printed.
- **Adding a new state:** this is a code change, not just an asset drop. The
  state list is fixed in `scripts/mascot-assets.py`, `MascotState` in
  `src/client/contracts/mascot.ts`, the stage priorities, the player's state
  table, and the tests. Add the artwork, the state, and those code paths
  together; the converter regenerates `references.ts` for the asset literals.
- **Budgets:** `check:mascot` rejects a total over 1.2 MB, a single WebP over
  220 KB, or a single still over 64 KB. The current set is 815,900 bytes.

## Artwork

The GIFs in this folder are supplied by the project owner for this theme. If a
replacement comes from a third party, record its author and licence here and in
`THIRD_PARTY_NOTICES.md` before committing it.
