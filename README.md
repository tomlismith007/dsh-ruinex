# dsh-deepclaude

DeepSeek-branded Claude-Code-style workbench theme for DSH Desktop.

Status: v1 implementation in progress; ticket 01 (theme activation and root markers) is implemented. See the [implementation spec](.scratch/deepseek-workbench/spec.md), [requirements](docs/requirements.md), [ownership matrix](docs/ownership-matrix.md), and [implementation tickets](.scratch/dsh-deepclaude-v1/issues/).

## Development

```sh
npm ci
npm run typecheck
npm run check:architecture
npm test
npm run build
npm run check
```

The client half is a single `lib/client.js` module registered through the DSH module loader; the host half is a minimal loader entry until a feature proves that Node-side capability is required. React is provided by the host and is not bundled.
