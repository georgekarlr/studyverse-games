# Crystal Boss Arena 3D WASM — Performance guide

Use the Study Session Games editor in StudyVerse Offline. Import the Crystal Boss Arena 3D WASM project, then use Live Test with Completion or Mastery and Check After Answering. Choose Automatic graphics and enable Show performance overlay. A previously installed or published package contains the earlier runtime until it is rebuilt and updated.

## Reading the overlay

- Physics covers the fixed simulation steps, including movement, projectile collision and encounter updates.
- Effects includes presentation interpolation, camera preparation and construction of draw commands.
- Render CPU covers submission of the scene and optional edge filtering. GPU time comes from asynchronous device queries when available.

These CPU measurements are averages over marked frames. The full loop also handles input state, the HUD and study transitions. A missing GPU value means timing was unavailable.

## Runtime behavior

The arena submits both shader programs before waiting for link completion. The driver can compile in parallel where supported. Ordinary link checks remain available on other devices.

The simulation runs at 60 fixed steps per second of game time. A frame processes at most three steps. Longer stalls discard excess time to avoid a catch-up burst. The camera follows the interpolated pose between steps. Pauses and study questions reset timing.

The renderer reuses command objects, updates only changed rows of instance and palette data, and skips repeated sampling of static poses. Lower profiles trim decorative movement echoes and adjust model detail. Every projectile, tower warning, attack marker and protection indicator remains visible under the same gameplay conditions. The small batch of up to 16 projectiles stays in local WASM so collision decisions are available in the same simulation step.

No device benchmark or cross-platform gameplay result is implied by the source update.
