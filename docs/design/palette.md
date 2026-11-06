# Cadence palette — derivation, not imitation

Linear and Rize are references for *discipline*, not sources to copy: they get
their neutrality, their restraint, and their one-recipe color systems — and we
throw away their brand hues (indigo, purple), because those belong to their
products, not ours. Cadence's voice is derived from what this app *is* (a
humane instrument that keeps time and protects rest) and from the evidence in
`docs/research/` plus color-vision research. Neutrals were approved as-is; this
document governs the colored voices: **ember** (primary), **sage**
(secondary), **brick** (error).

---

## 1. Constraints from our own research (`docs/research/`)

| Claim | Source | Color consequence |
| --- | --- | --- |
| The pill lives in the user's periphery for hours; salient stimuli trigger orienting and cost refocus | 01/03 (interruption cost, flow) | Ambient/idle states carry **no hue**. Saturation appears only when it means something. The always-on colors must be quiet, not vivid. |
| Interruption escalation must stay gentle: glow → popup → sound, never a hard modal | 99-synthesis B | The glow escalates **within one hue** (luminance/chroma steps of ember), never by switching to red. |
| Breaks are a physiological intervention; slow breathing shifts autonomic state | 02, 07 (Albulescu 2022, Zaccaro 2018) | The restorative half of the app deserves its own restorative voice — that's sage, not a dimmed ember. |
| No guilt framing, ever — red is not a motivational color | 99-synthesis G | Red is reserved for actual faults. It is never used decoratively or as "warning you're working too long". |

## 2. Constraints from vision science

- **Material Design dark theme (canonical):** saturated colors "optically
  vibrate" against dark surfaces (eye strain) and fail WCAG; dark-theme
  primaries are desaturated (~20 chroma points below their light-mode
  equivalents); large surfaces stay dark, color is sparse.
- **Murch's rules / chromostereopsis:** avoid saturated spectral extremes
  side-by-side (red+blue worst); avoid red and green in the *periphery* of
  large displays; pure blue is poor for small text and thin lines; ~8% of
  males can't use red-vs-green as a distinction.
- **Accommodation study (PMC, 2026):** warm hues (red/yellow family) are the
  *most comfortable* for dark-mode detail; saturated blue strains focus on
  dark backgrounds.

## 3. The two voices (and why)

Cadence has exactly two non-neutral states of mind — *engaged* and *at rest* —
and the palette is that duality:

**Ember — the engaged voice (primary).** Hue ≈ 36°, deliberately earthy
(ochre/sodium-lamp, not traffic-cone orange): the color of an instrument's
pilot light, of incandescent "on". Warm hues are the most comfortable for
detail on dark (2026 accommodation study), yellow-amber is peripheral-safe
(unlike red/green, Murch), and it reads as *alive without alarm* — matching
"gentle escalation" and "no guilt". Applied to: the running state, the primary
control, the live timeline block, the pill's glow ladder (steps of this one
hue).

**Sage — the restorative voice (data only).** Hue ≈ 150°, strongly
desaturated per Material's dark-theme rule. Green/nature hues are the
restorative family in ART/SRT literature (Kaplan; Ulrich; biophilic workplace
reviews), and *"substituting a natural object with an artificial one possessing
similar properties (e.g., color) can produce a comparable restorative effect."*
But it is a **data voice, never a chrome voice**: completed sessions rest as
sage ghosts in the timeline band, and nothing else wears it. One revision
learned the hard way: when sage took over the whole Breathe page, the app
read as two different products. Every surface shares the same recipe — quiet
neutrals, ember as the only accent — and meaning, not hue, separates *rest*
from *work* (the breathe orb is a raised neutral instrument that goes ember
when engaged; the timeline band tells work-vs-rest by sage-ghost vs ember).

**Brick — the error voice.** Hue ≈ 10°, desaturated, ≥26° from ember. Only
for faults. Never a status, never a nudge.

**Rejected on purpose:** copying Rize's purple or Linear's indigo (souvenir,
not identity — both companies also just borrow neutrality, not meaning);
Rize-orange/coral (sits ~15° from red — collides with the error voice);
the previous saturated `#eda63e` (optical vibration on dark, too salient for
an always-on periphery instrument); any blue accent (worst hue for small
detail on dark, and blue+ember adjacency flirts with chromostereopsis).

## 4. The numbers (WCAG relative-luminance math, against canvas `#0b0c0e`)

| Token | Hex | On canvas | Ink on it |
| --- | --- | --- | --- |
| `ember` (solid ground: buttons, live dot/block) | `#d68d2e` | 7.2:1 | `#1a1206` → 6.8:1 |
| `ember-strong` (hover) | `#c07e23` | — | darker ground ⇒ label contrast rises |
| `ember-dim` (focus rings) | 35% alpha | — | — |
| `sage` (solid ground: done-ghost accents) | `#5b8a6f` | 5.0:1 | `#0e1512` → 4.7:1 |
| `sage-strong` (hover) | `#4f7d62` | — | — |
| `sage-dim` (focus rings, reserved) | 35% alpha | — | — |
| `fault` (errors only) | `#d4573f` | 4.9:1 | — |

Neutrals (unchanged, approved): canvas `#0b0c0e`, raised `#111317`, inset
`#08090a`, line `white/7%`, ink ramp `#f0f1f3 / #8a8f98 / #737a83` (17.3 /
6.0 / 4.5 : 1).

## 5. Usage discipline

1. **Idle = colorless.** Grey dot, grey text. Hue is a claim: ember = alive,
   sage = resting, brick = broken.
2. **States differ by alpha and motion, never by new hues:** idle `ink-3` →
   paused `ember/55%` → running `ember` + the 6-breaths/min pulse.
3. **Escalation stays in-hue:** glow intensity climbs through ember steps;
   red never enters the ladder.
4. **Ember and sage never carry meaning alone** (color-vision safety): every
   colored signal is paired with text, position, or motion; the band's
   sage-ghost vs ember-live blocks differ strongly in lightness and the log
   repeats the data in text.
5. **Circadian sanity:** the always-on hues are warm (ember) and dim (sage);
   nothing in the app pushes cool blue light at the user in the evening.
