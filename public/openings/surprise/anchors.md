# The Surprise anchors

Coordinates are in pixels from the upper-left corner of the delivered PNG. Plate coordinates cover both light states. Rectangles are (x, y, width, height).

| Plates | Switch centre | Switch size | Left hook | Right hook | Open floor |
| --- | ---: | ---: | ---: | ---: | ---: |
| `room-*-wide.png` | (184, 601) | 155 × 285 | (805, 212) | (1941, 212) | (570, 1025, 1460, 270) |
| `room-*-tall.png` | (109, 1050) | 130 × 278 | (480, 423) | (1286, 425) | (255, 1640, 840, 455) |

| Sprite | Anchor |
| --- | --- |
| `switch.png` | Rocker centre (100, 150) in each 200 × 300 cell. |
| `hand-wall.png` | Centre of the four raised fingertips (610, 245). |
| `popper-left.png` | Mouth centre (1260, 180), direction −53°. |
| `popper-right.png` | Mouth centre (315, 205), direction −130°. |
| `flags.png` | Hem starts at y = 40, centred in each 360 × 480 cell. |

Popper angles use screen coordinates. 0° points right and −90° points up.
