# Constellation Course

A clickable night-sky chart for sea voyages in Foundry VTT. A lantern-lit galleon rocks on the sea under eighteen constellations, drawn like Greek vase paintings. The GM marks what the party has learned, and the players set a course by the stars.

Made for the constellations and islands of *Odyssey of the Dragonlords*.

![The chart, with constellations in all four states](docs/preview.webp)

## Install

In Foundry's setup screen: **Add-on Modules → Install Module**, paste this into **Manifest URL**, and install:

```
https://raw.githubusercontent.com/Nioret/Constellation-Course/main/module.json
```

Then turn it on in your world under **Manage Modules**.

## Use

Click the **ship button** in the Token controls on the left. Everyone has it.

| State | What players see |
|---|---|
| Uncharted | Faint stars and lines |
| Known | The figure in marble white, and the island's name |
| Discovered | The figure in terracotta |
| Finished | The figure in gold, in a laurel wreath |

- **GM:** click a constellation, or open **Star list**, to change its state. **Show players** opens the chart on every player's screen. **Player view** previews what they see.
- **Anyone:** click a constellation and press **Set course**. The scene goes dark, the constellation draws itself star by star, and the ship turns to sail beneath it, for the whole table. A short legend of that constellation appears beside it.
- **Motion** switches the moving sea off for slow computers. Each person sets this for themselves.

To stop players from setting the course, turn off **Players can set the course** in the module settings.

## Good to know

- A GM must be online for a player's course to reach the rest of the table.
- Spoilers: `scripts/islands.mjs` says which island each constellation leads to. It is encoded and only loaded for the GM, but a determined player could still decode it.
- For macros: `game.modules.get("constellation-course").api.open()`

## Credits

The figures, star patterns, ship and sea are original work, and the legends retell the myths in our own words. This is an unofficial fan module, not affiliated with the publishers of *Odyssey of the Dragonlords*.

Fonts: GFS Didot (Greek Font Society) and Alegreya Sans (Huerta Tipográfica), both under the SIL Open Font License. Licences are in `fonts/`.
