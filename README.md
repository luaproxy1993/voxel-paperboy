# Paperboy Voxel — Oak St. Express

A Borderlands-inked 3D voxel arcade tribute to classic *Paperboy*, built with **Three.js (r174)** and zero external build dependencies.

**Play Online:** [https://luaproxy1993.github.io/voxel-paperboy/](https://luaproxy1993.github.io/voxel-paperboy/)

![Paperboy Voxel Gameplay](preview.png)

## Features
- **Borderlands-Style Cel-Shaded Voxels**: Hand-inked procedural wear/hatch textures, 4-band toon shading, uniform-thickness vertex-extruded black outlines, and golden-hour comic shadows.
- **Varied Suburban Street (Oak St.)**: 20 houses across 5 voxel architectural archetypes (porch bungalow, garage colonial, steep-roof cottage, brick corner shop with awning, split-level modern), varied fences, trees, lawn props, traffic cones, trenches, puddles, ramps, moving cars, stray dogs, and a checkered finish arch.
- **Fixed Throw Arc (+30% Power)**: Every newspaper follows the same fixed flight curve relative to the bike. The joystick steers and changes speed only; it never changes the throw's landing point. Leftward and upward throw speed are 30% stronger than the original (6.3 → 8.19, 4.3 → 5.59). Aim by riding into position: the right lane drops papers near the curb mailboxes, and riding toward the left curb reaches lawns, porches, and house windows.
- **Easier Obstacle Spacing**: 16 road obstacles (down from 23, about 30% fewer), spaced out, with cones, trenches, puddles, ramps, dogs, and cars all still present.
- **Arcade Interactions**:
  - **Golden Mailboxes (Subscribers)**: Deliver for `+250 x Combo` points.
  - **Stray Dogs**: Hit with a newspaper to bonk and stun them (`BONK! +150`) with spinning voxel stars.
  - **Windows**: Smash non-subscriber windows (`CRASH! +200`) with flying glass shards—watch out for subscriber windows (`OOPS! -100`)!
  - **Newspaper Bundles**: Ride over cyan-ringed road bundles for `+6 PAPERS`.
- **Synthesized Web Audio SFX**: Pure Web Audio API arcade sound effects with a top-right mute toggle (`M`).
- **Mobile Multi-Touch & Desktop Ready**: Independent `pointerId` tracking lets you drag the virtual left joystick while tapping `THROW` and `JUMP` simultaneously, while desktop browsers frame the 9:16 portrait viewport cleanly.

## Controls
| Action | Mobile / Touch | Desktop / Keyboard |
|---|---|---|
| Steer & Speed | Left Virtual Joystick | `W A S D` or `Arrow Keys` |
| Throw Newspaper | `THROW` button | `Space` or `J` |
| Jump | `JUMP` button | `Shift` or `K` |
| Mute / Unmute SFX | Top-right speaker button | `M` |

## Run Locally
Serve the repository root with any static HTTP server:
```bash
npx serve .
# or
python3 -m http.server 8080
```
