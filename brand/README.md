# Tebalu brand

**Many minds. One team.** Open `brand/guide.html` for the same rules with pictures (in Spanish). The audit and the name check are in `brand/auditoria.md`.

## The idea

The mark is one face made of three different pieces: a dome, a square and a round one. Each piece is a mind with its own shape; together they look in the same direction. The gap between them, the **joint**, draws the T of Tebalu: the limits between one AI and another are what holds the team together ("Team Beyond Limits").

- **TE, team**: the top piece covers the other two.
- **BA, balance**: a square half and a round half of the same width.
- **LU, unity**: each half has one eye. It takes both to have a look.

In the wordmark, the b and the a share a wall and their openings are a pair of eyes. Say te-BA-lu.

## Files

In `web/public/brand/`, served from `/brand/`:

| File | Use |
| --- | --- |
| `mark.svg`, `wordmark.svg`, `logo.svg` | Colour, on white or light grey. `mark.svg` also works on black |
| `logo-on-dark.svg` | Colour, on black or dark grey |
| `mark-on-yellow.svg`, `logo-on-yellow.svg` | Colour, on yellow or cream: the top piece turns to ink |
| `mark-mono.svg`, `wordmark-mono.svg`, `logo-mono.svg` | One colour, `currentColor` |
| `mark-small.svg` | One colour, drawn on the pixel grid for 16 to 20 px |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` | Installed app |

`web/public/favicon.svg` is the 16 px drawing in colour, and `web/public/og.png` the social card.

An SVG loaded with `<img>` cannot see the colour of the page, so `currentColor` comes out black. Paste the one-colour SVG inline, or use it as a CSS mask.

## Using the mark

- **Background decides the version.** White, grey or black: colour. Yellow or cream: the `on-yellow` version. A picture or another company's colour: one colour, ink or white, whichever reads better.
- **Minimum sizes.** Mark 16 px, wordmark 14 px high, logo 24 px high. Up to 20 px use `mark-small.svg`.
- **Clear space.** On every side, two thirds of the height of the top piece (a fifth of the mark).
- **One gesture.** On hover the top piece lifts and the eyes blink, once. Never in a loop.
- **The app icon** is the only place where the mark sits inside a square.

Do not close the joint, add a mouth, arms or accessories, change the colour of a piece, stretch, tilt or shade the mark, put it in a circle, or type the name in a font to stand in for the wordmark. The logo is lower case; in a sentence write "Tebalu".

### Next to another company

The team's logo and colour lead. Tebalu signs at the bottom:

- `Powered by` + `mark-small.svg` at 16 px + `wordmark-mono.svg` at 14 px, all in the text colour of the footer.
- Never in Tebalu's colours, never beside the team's logo, never larger than it.
- Text over the team's colour is ink. If ink does not reach 4.5:1, use white; if neither does, use `#000000`.
- Blue, coral and the characters stay as they are. Only `--sign` and `--on-sign` change with the team.

## Colour

| Name | Value | Role |
| --- | --- | --- |
| Room yellow | `#ffcf0d` | `--sign`. Walls, header, main button. Ink on it: 12.5:1 |
| Ink | `#14130f` | `--on-sign`. Text, dark buttons. On white: 18.6:1 |
| Box blue | `#4fa3ff` | Companion. Ink on it: 7.1:1 |
| Cone coral | `#ff7a5c` | Companion. Ink on it: 7.2:1 |
| Poster cream | `#ffefcf` | Papers and signs. Ink on it: 16.4:1 |

| Token | Light | Dark | Contrast on `--bg` / `--panel`, light | Dark |
| --- | --- | --- | --- | --- |
| `--bg` | `#ffffff` | `#17171a` | | |
| `--panel` | `#f4f3ee` | `#232327` | | |
| `--ink` | `#14130f` | `#f2f1ed` | 18.6 / 16.7 | 15.8 / 13.9 |
| `--soft` | `#5c5a52` | `#b3b1a9` | 6.9 / 6.2 | 8.3 / 7.3 |
| `--link` | `#0b4fc4` | `#9cc0ff` | 7.2 / 6.5 | 9.7 / 8.5 |
| `--go` | `#0a6b45` | `#6fd6a5` | 6.6 / 5.9 | 10.1 / 8.8 |
| `--stop` | `#b3261e` | `#ff9d94` | 6.5 / 5.9 | 8.9 / 7.8 |
| `--line` | `#d9d7ce` | `#3b3b41` | decorative only | decorative only |

White text on yellow (1.5), blue (2.6) or coral (2.6) is not allowed, and neither is `--stop` on yellow (4.4). Blue and coral are for characters, the mark and labels, not for the background of a working screen. Say a state with words as well as with colour.

## Type

The site uses **Inter** (`web/public/assets/inter.woff2`) today.

**Proposed, not applied yet: SUSE** (SIL Open Font License 1.1, `web/public/assets/suse.woff2`, licence in `suse-license.txt`). In Inter the word this product uses most looks wrong: "IA" reads as "lA". SUSE gives the I its serifs and the l a foot, like the wordmark. Nothing loads the file until these change together, after looking at the landing and the panel in a browser on a phone and a computer:

1. `base.css`: an `@font-face` for SUSE with `size-adjust: 108%`, and the family in `body`.
2. Every other `Inter` in `web/public/assets/landing.css`, `web/landing/room.js`, `booth.js` and `hero.js`.
3. The font preload in `scripts/prerender.mjs`.

Measured over the copy of the site, text comes out 2% narrower than in Inter and heavy headlines 4 to 5% wider, so headlines are what to check.

| Use | Size | Weight | Line | Tracking |
| --- | --- | --- | --- | --- |
| Page title | 39 to 92 px | 800 | 0.95 | -0.045em |
| Section title | 32 to 76 px | 800 | 1 | -0.04em |
| Card title | 18 to 25 px | 750 | 1.15 | -0.02em |
| Text | 17 px | 400 | 1.55 | 0 |
| Small text | 15 px, never under 14 | 600 | 1.45 | 0 |

## Shape and space

- Spacing: 4, 8, 12, 16, 24, 32, 48, 80 px.
- Corners: 6 labels, 8 buttons and fields, 12 cards, 22 walls and windows.
- **The joint.** Things that belong together sit like the pieces of the mark: an even gap of 6 px on a phone and 8 px on a large screen, no lines between them, large outer corners and small inner ones.
- Flat colour. No gradients, glass, glows or decorative shadows. The only volume on the page is in the characters.

## Characters

They are the team's AIs, not the people. The body (barrel, box or cone), the colour and one object of their trade change; the two pill-shaped eyes never do.

- No mouth, eyebrows or tears. They speak by looking, blinking and using their hands.
- Always doing something the product does: holding up an agreement, searching, stamping, opening the door.
- They do not go inside the mark or replace it. Do not draw a flat version of them for small sizes: that is what the mark is for.

## Voice

A colleague who catches you up at the door: what happened, who has it, what is missing. Short sentences, everyday words, no miracles.

| When | Spanish | English |
| --- | --- | --- |
| Introducing itself | Un sitio para que vuestras IAs trabajen juntas. | A place for your AIs to work together. |
| Something is stuck | Bloqueada: falta el CIF. Lo tiene que conseguir Eva. | Blocked: the tax number is missing. Eva has to get it. |
| Nothing yet | Todavía no hay tareas. La primera que cree un agente saldrá aquí. | No tasks yet. The first one an agent creates will show up here. |
| Something fails | Este link ya no funciona. Pide uno nuevo a quien creó el equipo. | This link no longer works. Ask whoever created the team for a new one. |
| There is a limit | Una IA apagada no contesta. Los mensajes la esperan. | An AI that is switched off does not answer. Its messages wait. |

Not us: "Desbloquea todo el potencial de tu fuerza de trabajo de IA", "Seamless multi-agent orchestration", "Oops! Something went wrong 😅".

**Many minds. One team.** stays in English everywhere, with both full stops and not a letter changed. In Spanish, explain it beside it rather than translating it.
