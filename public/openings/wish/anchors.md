# Make a Wish anchors

Coordinates are in pixels from the upper-left corner of the delivered PNG. Plate coordinates cover both light states. Painted features were measured visually.

| Plates | Cake-top centre | Ellipse radii | Matchbox placement | Moon centre |
| --- | ---: | ---: | ---: | ---: |
| `kitchen-*-wide.png` | (1155, 755) | (435, 175) | (2040, 1145) | (685, 53) |
| `kitchen-*-tall.png` | (667, 1192) | (510, 219) | (1165, 2040) | (400, 105) |

| Sprite | Anchor |
| --- | --- |
| `candles.png` | Wick tip (150, 60) in every 300 × 700 cell. Common base y = 660. |
| `matchbox.png` | Striker centreline from (50, 323) to (448, 435). |
| `hand-match.png` | Unlit match head tip (236, 131). |

The candle artwork spans 601 px so the specified wick and baseline align across all cells. The 200 px digit-height target conflicts with those two coordinates.
