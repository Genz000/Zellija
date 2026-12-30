# Zellija

Draw with glazed Moroccan zellij tiles. The flat drawing is on the left, the finished wall on the right, and you can paint on either one.

**Try it:** https://genz000.github.io/Zellija/

![An image of a blue door turned into square tiles](examples/door-squares.jpg)

## What it does

- **Image to tiles:** import a picture and it becomes a mosaic of squares or triangles, 8 to 128 tiles across. Use the twelve zellij glazes, or take 3 to 16 colours from the image itself. Blend and contrast adjust how tones are mixed. You can keep painting on the result.
- **Free grids:** an empty grid of squares or triangles, for drawing piece by piece like pixel art. Change its size at any time, show it as one panel or repeat it across the wall.
- **Ready patterns:** eleven patterns, among them eight-point stars, hexagons, and eight and twelve petal rosettes.
- **Tools:** brush, fill (or glaze all pieces of one kind), pick a glaze, mirrors, quarter turns, undo.
- **Wall:** domed, hand-cut pieces with light that moves over the glaze. See it from the front, at an angle, or from the clay side. Adjust the joints, shine and hand cutting.
- **Files:** save a pattern and open it on another computer, or export PNG and SVG.

| Triangles, colours from the image | Square grid |
| --- | --- |
| ![The door in triangles](examples/door-triangles.jpg) | ![A diamond pattern on the square grid](examples/square-grid.jpg) |

A small picture (up to 128 pixels wide) is used pixel for pixel: one pixel, one tile.

Images stay in your browser. Nothing is uploaded.

## Shortcuts

| Key | Action |
| --- | --- |
| B / A / I | Brush, fill, pick |
| 1 to 9, 0 | Choose a glaze |
| X / Y / R | Mirror left-right, mirror top-bottom, four sides |
| V / T / L | Angle, clay side, moving light |
| Space + drag | Move the wall |
| Ctrl/Cmd + scroll | Zoom |
| Ctrl/Cmd + Z, S, V | Undo, save, paste an image |

## Run locally

There is no build step. With Node installed:

```bash
node server.js
```

Then open http://localhost:5590. It needs a browser with WebGL 2.

Made by Nader Boulaich.
