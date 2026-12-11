# Boss Arena 3D — Celestial Temple visual and GPU upgrade

The StudyVerse continuous-encounter contract, five-hit question charge, Aegis, abilities, difficulty, guardian phases and host-owned grading/finish flow are unchanged.

## Interface
Hero vitality and short contextual cues occupy the upper-left; guardian vitality, study progress, charge and Aegis indicators plus Camera, Menu and Information occupy the upper-right. The joystick and ability controls remain in their bottom corners, including the left-handed option. Contextual hints no longer cover the center. The information/menu panels are opaque; study questions and host results retain their existing design. Menu → Display includes detailed HUD, graphics quality, motion and renderer diagnostics. Information (I) explains controls and encounter rules.

## Visuals
The temple has beveled stone shafts, perimeter bases, concentric inlays and a more natural stone/metal palette. Original shaped armor layers refine the hero and guardian mask and plates; phase colors and magical telegraphs remain distinct. The original articulated rigs remain, with adjusted locomotion bob. Medium and higher use inexpensive analytical contact shading on the floor; this is not a shadow map, physically simulated reflection or skeletal animation system.

## GPU budgets
| Preset | Max backing pixels | Detail | Target render cadence |
| --- | ---: | --- | --- |
| Low | 700,000 | Simplified | 30 FPS |
| Medium | 1,200,000 | Balanced | 60 FPS |
| High | 2,000,000 | Detailed | 60 FPS |
| Ultra | 2,500,000 | Detailed, more particles | 60 FPS |

These are ceilings/targets, not measured performance. Actual WebGL viewport and renderbuffer limits additionally bound resolution. Auto adapts resolution and detail using active frame timing, submission cost and fresh nonblocking GPU timing samples. Large frame gaps are excluded. Distant actors use simplified geometry and fewer cosmetic parts without removing gameplay cues. Static scenery is grouped by material and spatial sector for conservative frustum culling. Rigid layouts use a bounded cache (4/8/12/20 MiB geometry budgets); new layout assembly is limited to two per rendered frame. Existing direct mesh draws use the same native renderer when a layout is not cached. Obsolete pre-baked layout assets are removed; current geometry is assembled from source-authored components. The old single-layer material asset is removed. The four-layer R8 material array and detailed GLB retain bounded streaming and optional detail release. Mesh validators avoid collisions with the StudyVerse bundler's require alias.

Display reports recent draw calls, submitted triangles, culling, optional GPU time and a partial estimate of tracked geometry, layout and material buffer bytes, not device VRAM. Context recovery rebuilds the same renderer. Re-import the complete game to remove obsolete resources; no legacy layout reader is required.

No external assets, alternative rendering engine, automated tests, CI or benchmarks were introduced. Runtime appearance and performance remain unverified.
