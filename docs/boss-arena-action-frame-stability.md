# Boss Arena — Action-specific frame stability

Baseline: 54526fd6db78fb4fe0aef656e096d78c57c5e641. User reports rare slowdowns during Guardian blink, skills or summons after host and asset improvements. This is an observed correlation, not a measured bottleneck.

## Goals and decisions
Keep all assets, skills, summons, difficulty, High default, shader quality, study authority and fixed-step rules. Do not force lower resolution. Adapt the existing Display menu, no new gameplay UI.

| Before | After |
|---|---|
| Recent frame aggregate only | Bounded per-action summaries retained until settings reset, overlapping tags |
| First-use matrix/record/revision scratch | Prewarm 2048 matrices, palette records and CPU exchange arrays; track growth |
| Palette slots assigned in capture order | Preserve surviving actor slots through summon/effect changes; reuse free slots for effects |
| Repeated echoes use instance batching but allocate filter/closure arrays | Same batching and geometry with allocation-free counting/direct calls |
| Six catch-up steps can monopolize callback | Keep 60 Hz, max six, 250 ms backlog and existing discard cap; after two steps defer remaining work when measured simulation exceeds 4 ms |
| Mixed scene regression | Additional action-specific workload and counter evidence |

## Architecture
```text
Fixed 60 Hz simulation -> unchanged state and presentation
        |                         |
  bounded debt recovery     action classification
        |                         |
  prewarmed scratch -> stable actor palette + shared instance batches
        |                         |
        +------ render metrics ---+
                        |
                Display (paused)
```

## Implementation
1. Add action mask and bounded per-group counters; associate a frame interval with previous and current action. Worst values are independent maxima, not one causal trace. No GPU measurement implied.
2. Prewarm matrix, record and batch revision scratch, reserve extra bounded energy arc and badge capacity. Preserve existing GPU resource scope and fallback.
3. Reserve surviving actor slots before assigning newcomers; effect captures use unreserved slots and existing legacy fallback if capacity is exhausted. Geometry and all effect counts stay identical.
4. Count repeated echoes without temporary filters; retain original instancing where multiple echoes occur. Reuse composed environment visibility-range objects when a blink changes visibility, and use one-pass nearest-familiar selection instead of filtering/sorting during skill input.
5. Keep fixed-step timing and bounded debt; defer additional steps when measured simulation work exceeds budget, without losing retained ordinary debt. Severe sustained stalls can still lose time under the existing cap.
6. Add action summary to existing Display and guide; no filenames in UI.
7. Exercise blink, orb, smash and changing familiar counts in the existing browser regression, record draws, growth, upload and CPU stage metrics. No physical-device claims without comparison.

## Acceptance and limitations
All source changes implemented; regression run and actual device acceptance tracked separately. Existing GPU buffers were already prewarmed; remaining preallocation trades a bounded increase in CPU/GPU scratch memory for lower first-use allocation pressure. No guarantee of lower GPU time. The CPU budget is a guard, not a frame limiter; sustained overload may take more callbacks to recover. Action groups overlap; use same device/quality and repeated encounters to interpret long-frame counts and maxima. Keep the current game assets and host unchanged.
