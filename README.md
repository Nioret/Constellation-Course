# Constellation Course

The night sky opens over a galleon in the fog. The GM sets a course by the stars, and the whole table sails beneath the constellation they chose.

Made for the sea voyages of *Odyssey of the Dragonlords*, in Foundry VTT version 14.

## Install

In Foundry's setup screen: **Add-on Modules**, then **Install Module**. Paste this into **Manifest URL**:

```
https://raw.githubusercontent.com/Nioret/Constellation-Course/main/module.json
```

Then turn it on in your world under **Manage Modules**.

## Use

Click the **ship button** in the Token controls on the left.

**The GM** first gets a private look at the sky. Click a constellation to say what it is to the players:

| State | On the players' sky |
|---|---|
| Uncharted | Nothing at all |
| Known | White, with its name and island |
| Discovered | Terracotta: the party has been there |
| Finished | Gold |

1. **Open it for everyone** when the Antikythera is used. The fog parts on every screen.
2. Click a constellation and **Set course**. The ship turns, and the voyage begins for the whole table.
3. **Arrived** marks the destination Discovered and brings the fog in. **Turn back** brings the fog in and marks nothing. Where the island has been drawn, the fog thins to show the ship at anchor, in the light of the world's clock, until the GM clicks **Constellations**.
4. **Close** puts the sky away for everyone. The ship button opens it again where you left off, on your screen only, until you press **Show the players**.

**Players** hover over a constellation to see its figure, name and island. While the sky is open, their ship button hides it or brings it back on their own screen. While it is closed, their ship button opens the voyage they are on, or the constellations they know, for them alone. They can look, but only the GM can change anything.

**Everyone** can zoom with the wheel or by pinching, and drag the picture around, like a normal scene. It only changes their own screen and is remembered on that computer. **Fit to screen** puts it back.

## Good to know

- The light follows Foundry's world clock, so it follows SmallTime too.
- Chat, character sheets and the hotbar stay on top and keep working.
- Slow computer? Turn on **Still pictures** in the module settings. It only affects that computer.
- Spoilers: `scripts/secrets.mjs` holds every island's name and text. It is scrambled and only the GM's browser loads it, but a determined player could unscramble it.
- For macros: `game.modules.get("constellation-course").api.use()`

## Credits

An unofficial fan module, not affiliated with the publishers of *Odyssey of the Dragonlords*.

Fonts: GFS Didot (Greek Font Society) and Alegreya Sans (Huerta Tipográfica), under the SIL Open Font License. Licences are in `fonts/`.
