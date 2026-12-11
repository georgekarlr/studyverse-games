# Boss Arena 3D — Mobile-first native GPU renderer

The continuous-encounter contract, five-hit question charge, Aegis, abilities, difficulty, guardian phases and host-owned grading/finish flow are unchanged. Hero status and hints occupy the upper-left; guardian status, study progress, Camera, Menu and Information occupy the upper-right. Controller sides and settings remain available. Information (I) explains the rules.

## Rendering architecture
Original articulated hard-surface character and temple meshes remain. All opaque geometry is submitted using shared per-mesh WebGL 2 instances, rather than combined actor layouts. Each instance is 80 bytes: affine transform, color/glow and material attributes. Static visible scenery is grouped by mesh and cached until its visibility/detail list changes. Pillar obstruction and frustum rules remain; gameplay indicators and actors are not culled. Translucent shields retain their sorted blending pass, with simpler geometry at Low/Medium and simpler shading below High.

Meshes and their instance buffers are allocated on demand and released after 180 unused rendered frames. High-detail meshes stream through a single cancellable read and at most two optional high variants are uploaded per frame. A quality downgrade releases high variants immediately. Geometry is not duplicated into combined actor layouts. The opaque shader uses mipmapped material grain on High/Ultra and inexpensive floor markings on all tiers instead of per-pixel procedural trigonometry. Existing contact shading, articulated armor, phase colors, cues and temple geometry remain. No new renderer or external assets.

## Graphics presets
| Preset | Maximum backing pixels | Resolution multiplier | Target render cadence |
| --- | ---: | ---: | --- |
| Low | 700,000 | 0.55 | Up to 60 FPS |
| Medium | 1,200,000 | 0.75 | Up to 60 FPS |
| High | 2,000,000 | 1 | Up to 60 FPS |
| Ultra | 2,500,000 | 1 | Up to 60 FPS |

DPR is capped at 1.6 and actual viewport/renderbuffer limits also apply. Auto starts at Medium with reduced resolution, reacts to sustained pressure in roughly 0.65-second observation windows, and restores detail more slowly using fresh CPU submission/GPU timing samples. Pauses and large frame gaps are excluded from quality measurements. Simulation uses 1/60-second steps, up to six per frame, discarding accumulated time on pause; study question transitions stop remaining steps immediately. HUD values refresh at up to 20 Hz with immediate state-edge updates. Reduced motion and manual quality controls remain.

Menu → Display reports rendered dimensions, draw calls, submitted triangles, culled scenery, optional GPU timing, resident meshes and partial tracked GPU mesh/instance/material buffer bytes. These are not total VRAM or measured performance guarantees. Context restoration rebuilds the same renderer and keeps accepted study progress. Import the complete updated game. No automated tests, CI or benchmarks were added; actual mobile performance remains unverified.
