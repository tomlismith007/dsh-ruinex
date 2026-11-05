#!/usr/bin/env python3
"""Build the mascot's runtime assets from the source GIFs.

The source GIFs live in docs/gifs and are never shipped. This script turns
them into animated WebP files plus still PNG fallbacks under assets/mascot and
writes the runtime manifest that the client imports.

Run `npm run mascot:assets` after changing docs/gifs/mascot.json or replacing a
source GIF. The generated files are committed, so a normal build does not need
Python or Pillow.
"""

from __future__ import annotations

import hashlib
import json
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parents[1]
SOURCE_MANIFEST = ROOT / "docs" / "gifs" / "mascot.json"
ASSET_DIR = ROOT / "assets" / "mascot"
RUNTIME_MANIFEST = ROOT / "src" / "client" / "features" / "mascot" / "manifest.json"
REFERENCES_TS = ROOT / "src" / "client" / "features" / "mascot" / "references.ts"

STATES = ("idle", "working", "thinking", "sleeping", "error")
PADDING_RATIO = 0.02


def fail(message: str) -> None:
    print(f"mascot-assets: {message}", file=sys.stderr)
    raise SystemExit(1)


def load_config() -> dict:
    try:
        config = json.loads(SOURCE_MANIFEST.read_text(encoding="utf-8"))
    except FileNotFoundError:
        fail(f"missing source manifest {SOURCE_MANIFEST}")
    except json.JSONDecodeError as error:
        fail(f"{SOURCE_MANIFEST} is not valid JSON: {error}")

    canvas = config.get("canvas") or {}
    cell = config.get("cell") or {}
    art = config.get("art") or {}
    for label, box in (("canvas", canvas), ("cell", cell), ("art", art)):
        if not isinstance(box.get("width"), int) or not isinstance(box.get("height"), int):
            fail(f"{label} must have integer width and height")
    if not isinstance(config.get("states"), dict):
        fail("states must be an object")

    missing = [state for state in STATES if state not in config["states"]]
    if missing:
        fail(f"missing state(s) in {SOURCE_MANIFEST}: {', '.join(missing)}")

    for state in STATES:
        entry = config["states"][state]
        if not isinstance(entry.get("file"), str) or not entry["file"].strip():
            fail(f"state {state!r} must name a source file")
        if not isinstance(entry.get("still"), int):
            fail(f"state {state!r} must name a still frame index")
    return config


def load_frames(path: Path, canvas: tuple[int, int]) -> tuple[list[Image.Image], list[int]]:
    if not path.is_file():
        fail(f"missing source GIF {path}")

    try:
        image = Image.open(path)
    except OSError as error:
        fail(f"cannot open {path}: {error}")

    frames: list[Image.Image] = []
    durations: list[int] = []
    for frame in ImageSequence.Iterator(image):
        rgba = frame.convert("RGBA")
        if rgba.size != canvas:
            padded = Image.new("RGBA", canvas, (0, 0, 0, 0))
            padded.alpha_composite(rgba, ((canvas[0] - rgba.width) // 2, (canvas[1] - rgba.height) // 2))
            print(
                f"mascot-assets: warning: {path.name} frame {len(frames)} is "
                f"{rgba.width}x{rgba.height}; centred on the declared {canvas[0]}x{canvas[1]} canvas",
                file=sys.stderr,
            )
            rgba = padded
        frames.append(rgba)
        duration = image.info.get("duration", 0)
        durations.append(int(duration) if isinstance(duration, (int, float)) and duration > 0 else 100)

    if not frames:
        fail(f"{path} has no frames")
    return frames, durations


def content_box(all_frames: list[list[Image.Image]], canvas: tuple[int, int]) -> tuple[int, int, int, int]:
    union: tuple[int, int, int, int] | None = None
    for frames in all_frames:
        for frame in frames:
            box = frame.getbbox()
            if box is None:
                continue
            union = box if union is None else (
                min(union[0], box[0]),
                min(union[1], box[1]),
                max(union[2], box[2]),
                max(union[3], box[3]),
            )
    if union is None:
        fail("all mascot frames are fully transparent")

    padding = max(1, round(max(union[2] - union[0], union[3] - union[1]) * PADDING_RATIO))
    left = max(0, union[0] - padding)
    top = max(0, union[1] - padding)
    right = min(canvas[0], union[2] + padding)
    bottom = min(canvas[1], union[3] + padding)
    if right <= left or bottom <= top:
        fail("computed an empty content box")
    return left, top, right, bottom


def place_on_cell(frame: Image.Image, crop: tuple[int, int, int, int], cell: tuple[int, int], art: tuple[int, int]) -> Image.Image:
    cropped = frame.crop(crop)
    scale = min(art[0] / cropped.width, art[1] / cropped.height)
    width = max(1, min(art[0], round(cropped.width * scale)))
    height = max(1, min(art[1], round(cropped.height * scale)))
    resized = cropped.resize((width, height), Image.Resampling.LANCZOS)

    placed = Image.new("RGBA", cell, (0, 0, 0, 0))
    placed.alpha_composite(resized, ((cell[0] - width) // 2, cell[1] - height))
    return placed


def digest(data: bytes) -> str:
    return hashlib.sha1(data).hexdigest()[:12]


def main() -> None:
    config = load_config()
    canvas = (config["canvas"]["width"], config["canvas"]["height"])
    cell = (config["cell"]["width"], config["cell"]["height"])
    art = (config["art"]["width"], config["art"]["height"])

    sources: dict[str, list[Image.Image]] = {}
    durations: dict[str, list[int]] = {}
    for state in STATES:
        entry = config["states"][state]
        frames, frame_durations = load_frames(ROOT / "docs" / "gifs" / entry["file"], canvas)
        sources[state] = frames
        durations[state] = frame_durations
        if entry["still"] < 0 or entry["still"] >= len(frames):
            fail(f"state {state!r} still frame {entry['still']} is outside 0..{len(frames) - 1}")

    crop = content_box(list(sources.values()), canvas)
    print(f"mascot-assets: content box {crop} -> {crop[2] - crop[0]}x{crop[3] - crop[1]}")

    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    RUNTIME_MANIFEST.parent.mkdir(parents=True, exist_ok=True)

    runtime_states: dict[str, dict] = {}
    keep: set[str] = set()
    total_bytes = 0

    for state in STATES:
        placed = [place_on_cell(frame, crop, cell, art) for frame in sources[state]]
        frame_durations = durations[state]

        webp_buffer = BytesIO()
        placed[0].save(
            webp_buffer,
            format="WEBP",
            save_all=True,
            append_images=placed[1:],
            duration=frame_durations,
            loop=0,
            lossless=True,
            method=6,
        )
        webp_bytes = webp_buffer.getvalue()

        still_buffer = BytesIO()
        placed[config["states"][state]["still"]].save(still_buffer, format="PNG", optimize=True)
        still_bytes = still_buffer.getvalue()

        webp_name = f"{state}-{digest(webp_bytes)}.webp"
        still_name = f"{state}-{digest(still_bytes)}.png"
        (ASSET_DIR / webp_name).write_bytes(webp_bytes)
        (ASSET_DIR / still_name).write_bytes(still_bytes)
        keep.update((webp_name, still_name))
        total_bytes += len(webp_bytes) + len(still_bytes)

        runtime_states[state] = {
            "webp": webp_name,
            "still": still_name,
            "frames": len(placed),
            "durationMs": sum(frame_durations),
            "loop": True,
        }
        print(
            f"mascot-assets: {state}: {len(placed)} frames, {sum(frame_durations)}ms, "
            f"webp {len(webp_bytes)} B, still {len(still_bytes)} B"
        )

    for path in sorted(ASSET_DIR.iterdir()):
        if path.is_file() and path.suffix in (".webp", ".png") and path.name not in keep:
            path.unlink()
            print(f"mascot-assets: removed stale {path.name}")

    runtime = {
        "version": 1,
        "cell": {"width": cell[0], "height": cell[1]},
        "states": runtime_states,
    }
    RUNTIME_MANIFEST.write_text(json.dumps(runtime, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"mascot-assets: wrote {RUNTIME_MANIFEST.relative_to(ROOT)} ({total_bytes} B of assets)")

    lines = [
        "// Generated by scripts/mascot-assets.py. Do not edit by hand.",
        "import type { MascotAssetReferences } from '../../contracts/mascot.ts'",
        "",
        "export const MASCOT_REFERENCES: MascotAssetReferences = {",
    ]
    for state in STATES:
        entry = runtime_states[state]
        lines.append(f"  {state}: {{")
        lines.append(f"    webp: 'plugins/dsh-deepclaude/assets/mascot/{entry['webp']}',")
        lines.append(f"    still: 'plugins/dsh-deepclaude/assets/mascot/{entry['still']}',")
        lines.append("  },")
    lines.extend(("}", ""))
    REFERENCES_TS.write_text("\n".join(lines), encoding="utf-8")
    print(f"mascot-assets: wrote {REFERENCES_TS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
