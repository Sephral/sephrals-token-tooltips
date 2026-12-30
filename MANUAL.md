# Sephral’s Token Tooltips: Manual

Rest the pointer on a token and a tooltip appears next to it after a short pause. It shows the token's name and the values the GM chose, each one only to the people allowed to see it. The tooltip follows the token when the view moves, hides while a mouse button is held on the map (moving tokens, measuring, selecting) and when the token's HUD opens.

## What the tooltip shows

Each game system has a preset of fields. The GM switches fields on and off, changes their order and decides who sees them (see [Who sees what](#who-sees-what)).

| System | Fields (default audience) |
| --- | --- |
| D&D 5e | Name (everyone), HP (everyone, described for neutral and hostile tokens), temp HP, AC, passive Perception, level of characters (GM, owners and observers), speed with every movement type (everyone), CR of NPCs (GM only), effects and conditions (everyone) |
| Pathfinder 2e | Name, HP, speed, effects and conditions (everyone, HP described for neutral and hostile tokens), temp HP, AC, Perception (GM, owners and observers), level (GM only), Fortitude, Reflex and Will (off) |
| Savage Worlds | Name, wounds (described for neutral and hostile tokens), pace, effects (everyone), fatigue, Parry, Toughness with armor, bennies (GM, owners and observers) |
| Crucible | Name, health, morale, stride, effects (everyone, health and morale described for neutral and hostile tokens), wounds, madness, physical defense (GM, owners and observers), level (GM only), Fortitude, Reflex and Willpower (off) |
| Daggerheart | Name, hit points marked (described for neutral and hostile tokens), effects (everyone), stress, hope, armor, evasion, level of characters, difficulty and tier of adversaries (GM only) |
| Call of Cthulhu 7th Edition | Name, HP (described for neutral and hostile tokens), movement rate, effects (everyone), magic points, sanity, luck of characters, armor (GM, owners, observers) |
| Shadowdark RPG | Name, HP (described for neutral and hostile tokens), movement band of monsters, effects (everyone), AC, level, luck token of players (GM, owners, observers) |
| Project FU | Name, HP (described for neutral and hostile tokens), effects (everyone), mind points, defense, magic defense, fabula points of characters, level (GM, owners, observers) |
| Shadowrun 6th Edition | Name, physical monitor (described for neutral and hostile tokens), effects (everyone), stun monitor, edge, defense rating (GM, owners, observers) |
| Dolmenwood | Name, HP (described for neutral and hostile tokens), speed, effects (everyone), AC, level (GM, owners, observers) |
| RuneQuest: Roleplaying in Glorantha | Name, HP (described for neutral and hostile tokens), movement rate, effects (everyone), magic points, hero points (GM, owners, observers) |
| Pathfinder 1e | Name, HP (described for neutral and hostile tokens), speed with every mode the creature has and the fly maneuverability, effects (everyone), temp HP, nonlethal damage, AC with touch and flat footed on one line, level of characters (GM, owners, observers), CR of NPCs (GM only) |
| Any other system | Name, bar 1 (everyone, described for neutral and hostile tokens), bar 2 (GM, owners and observers), effects and conditions (everyone). The bars show the attributes the token shows as its bars. |

Some values are often needed in play but not at every table. They are part of the preset and start switched off, so a tick in *Show* is all it takes:

| System | Switched off until you tick them |
| --- | --- |
| D&D 5e | Passive Insight, passive Investigation, spell save DC (only actors that cast spells), spell slots (see below), inspiration (characters, shows *Yes*) and senses (darkvision, blindsight, tremorsense, truesight with their range). Inspiration is for everyone with the party and friendly tokens, the others for the GM, owners and observers |
| Pathfinder 2e | Hero Points (characters), Focus Points (only with a maximum above zero), class DC |
| Savage Worlds | Running die, Power Points (only with a maximum above zero), rank |
| Crucible | Action points, focus, heroism |
| Daggerheart | Damage thresholds (major and severe) |
| Call of Cthulhu 7th Edition | Build, damage bonus |
| Project FU | Inventory points, zenit, initiative, in crisis (shows *Yes*, for everyone) |
| Shadowrun 6th Edition | Initiative |
| Pathfinder 1e | CMD with flat footed, Fortitude, Reflex, Will, Perception, senses (darkvision, low light vision, blindsight, blindsense, tremorsense, true seeing, lifesense, scent) |

The presets of Daggerheart, Call of Cthulhu 7th Edition, Shadowdark, Project FU, Shadowrun 6th Edition, Dolmenwood and RuneQuest were written from the data models of the system releases listed under [Compatibility](#compatibility). Daggerheart counts hit points and stress as marked boxes, so a higher value is worse, and the health word follows the unmarked share.

Pathfinder 1e shows armor class and CMD short in one line, 18 (T 12, FF 16), or spelled out like a stat block (18, touch 12, flat footed 16) when the GM picks *Spelled out* under *Look*. Every speed stands in one line, modes of 0 left out. Distances follow the units of the world (feet or meters, as the system converts them), and a challenge rating of a third reads 1/3. The system floats its own health changes, so floating numbers leave them alone. The preset was tested with Pathfinder 1e 11.11, which runs on Foundry 12 and 13.

Spell slots (D&D 5e) show every level the actor has slots for, each with its level in front of what is left of how many, 3 / 4. Levels without any slots stay out, and an actor that has none at all gets no line. A level with no slots left turns gray. Pact magic stands on its own line by its name with the level of its slots, and more slots than usual show as they are, 5 / 4. The values are the ones the system keeps on the sheet, also an override by the GM, and an open tooltip follows them at once.

Several speeds, senses or defense values stay on one line: the tooltip grows a little for them instead of breaking a value in two. Tooltips keep clear of the scene controls and the sidebar.

### Distance, elevation and cover

Three fields exist for every system and start switched off, so existing worlds do not change. Tick *Show* in the field window to use them. They follow the audience and forms of the field like every other value.

| Field | Shows |
| --- | --- |
| Distance | The distance from your token to the hovered one in the units of the scene, for example *35 ft*. It counts from your selected token (the first one other than the hovered token), else from the token of your character. Without either, the field stays out |
| Elevation | The elevation of the token and, in brackets, the difference to your token, for example *10 ft (+5)*. Tokens on the ground with a viewer on the ground show nothing |
| Cover | The cover the token has, where the system knows it: the cover status of D&D 5e (half, three quarters, total) and the cover effect of Pathfinder 2e (shows *Yes*). Other systems have no cover field |

The distance is measured with the grid of the scene from the nearest space of one token to the nearest space of the other, so tokens next to each other are one step apart whatever their size, and diagonals follow the rule of the scene. Hex grids work the same way. Without a grid the gap between the two token frames counts. The measurement is horizontal, the elevation is its own field. The tooltips follow the selection and the moves of the token they count from. The preview in the field window measures from the nearest other token when nothing else is selected.
Values that a token does not have stay out of its tooltip, for example the CR of a player character or temp HP of zero. Effects and conditions are the ones Foundry draws on the token.

Things get no tooltip: heaps, chests and vaults of loot pile modules (merchants keep theirs) and loot actors of Pathfinder 2e. A token outside the window gets none either, also while Alt is held. In the combat tracker the tooltip belongs to the entry instead, see [Combat tracker](#combat-tracker).

### Hit chance

For D&D 5e and Pathfinder 2e the field *Hit chance* tells how likely your attacker is to hit the hovered token, for example *60 % (Longsword)*. It starts switched off, because it reveals the armor class of the target in a roundabout way: a player who sees *60 %* with a known bonus can work back to the AC. Tick *Show* in the field window to use it. Other systems have no hit chance field. Daggerheart, Crucible, Shadowdark and Savage Worlds could follow, as their attacks also roll against a fixed number.

**Who attacks.** The attacker is your single selected token, as long as it is not the hovered one. Without a selection it is the token of your character on the scene. With several tokens selected, or without a character, the field stays out. The attacker changes with the selection while the pointer rests on a token, and the field is worked out again when the armor class of the target, or the weapons and bonuses of the attacker, change.

**D&D 5e.** The best attack of the attacker counts: every attack activity of every equipped weapon, with the attack bonus the system works out itself (ability, proficiency, magic bonus, bonus effects), against the armor class of the target. A natural 20, or a result in the critical range of the weapon, always hits, a natural 1 always misses. Advantage and disadvantage, cover, conditions and situational bonuses are not counted. A weapon that is not equipped, and spells, do not count.

**Pathfinder 2e.** The first ready strike of the attacker counts, the first attack of the strike (without the multiple attack penalty), against the armor class of the target. The field shows the chance to hit and the chance of a critical hit, for example *55 %, crit 10 %* (a natural 20 raises the degree of success by one step, a natural 1 lowers it).

**Who sees what.** The field follows the audience and the forms of every field, and its starting setting is careful: the GM sees the exact chance, players see it exactly against friendly tokens and other player characters, and as a word against neutral and hostile tokens. Secret tokens show nothing. Change this in the field window: the audience *GM only* keeps the field to yourself, the form *Hidden* for hostile tokens shows players nothing against foes, and *Exact* gives them the number. Owners and observers of the hovered token see the exact value. The weapon name is shown in both forms.

**One line.** The hit chance always stays on one line, the tooltip grows a little for it. Long weapon names are shortened the same way everywhere: a word of more than nine letters keeps its first eight letters, without vowels at the end, and gets a dot (*Langschwert* becomes *Langschw.*). In a name of several words the words before the last become initials (*Leichte Armbrust* becomes *L. Armbrust*), a magic bonus at the end stays (*Longsword +1*).

| Word | Chance to hit |
| --- | --- |
| Very likely | 80 % or more |
| Likely | 60 to 79 % |
| Even odds | 40 to 59 % |
| Unlikely | 20 to 39 % |
| Very unlikely | under 20 % |

The preview in the field window works out the chance from the nearest other token when nothing else is selected. *Self test* checks that the attack data of the system can be read. The sample windows *Hit chance as GM* and *Hit chance as a player* show the field with made-up data.

### Health words

Fields with a current and a maximum value (HP, health, morale, token bars) and counts that grow worse (wounds, madness) can be shown as a word instead of numbers:

| Word | Health left |
| --- | --- |
| Unhurt | all |
| Wounded | more than half |
| Bloodied | half or less |
| Near death | a quarter or less |
| Down | none (not used for counts like wounds) |

Fatigue, armor, speed and other numbers have no word form. If they are set to *Described*, they stay hidden.

## Who sees what

Open *Configure fields* in the module settings (GM). Each field has:

* **Show:** the field is part of the tooltip at all.
* **Who sees it:** *GM only*, *GM, owners, observers* or *Everyone*. The GM, the owners and the observers of a token always see the exact value when the field is meant for them. Observers are players with the permission *Observer* for the token's actor: they can open its whole sheet anyway. *Limited* permission counts as everyone else.
* **Shown on:** *All tokens*, *Player characters* or *NPCs*. A field for player characters only is left out on every other token, for the GM and the owners too. Use it when your NPCs are not built out and their AC or other values would be wrong. A player character is an actor that a player owns, the same test as for party members below. Fields stay on all tokens unless you change it.
* **Everyone else sees it:** only for *Everyone*. One choice for party members and one per token disposition: *Exact*, *Described* (the health word) or *Hidden*. Each has a column with a heading, and the dot in front of every choice repeats the color of its column: blue is *Party*, green is *Friendly*, yellow is *Neutral*, red is *Hostile* and purple is *Secret*.
* **Party members** are the tokens of player characters: an actor that a player owns. The other players see them in the form of the *Party* column, whatever the token's disposition. Set it to *Described* in the HP row and the players only see how their companions are doing, not their numbers. Friendly NPCs keep the *Friendly* column. By default party members show like friendly tokens.
* **Look:** for fields with a maximum, *Bar and numbers*, *Bar* or *Numbers*.

The arrows change the order. *Reset to defaults* brings the preset back and removes your own fields, nothing changes before *Save*.

Rules that always apply:

* Players never get a tooltip for a hidden token or a token they cannot see (fog, vision, another level in Foundry 14).
* With *Follow the name display of each token* (on by default) players only see a name when the token shows its name to everyone on hover or always, as set in the token's configuration. Owners and observers always see it.
* Secret tokens show nothing to players by default. Foundry 14 shows no hover for them at all.

The preview on the right shows the selected token (or the first token of the scene) as the GM, as its owner or an observer and as another player. The last one can be switched to a party member or another disposition to check every column.

### Your own fields

Below the list, *Add your own field* takes a label, a data path and a format. You rarely need to type the path:

* **Pick…** opens a list with two tabs above the row. *Common values* holds many values of the system that no preset field shows yet, in groups. The first group is *Often needed in play*, for example exhaustion, initiative, spell attack and the senses in D&D 5e, Perception DC, Stealth DC and the shield in Pathfinder 2e, conviction and size in Savage Worlds or passive Awareness, armor and dodge in Crucible. Further groups follow: resources, spellcasting, defenses, abilities and skills, currency, progression and traits. Values that already are a field stay out of it. *All values* lists every value of the selected token (or the first token of the scene) with its current value, grouped by the first part of the path. Values with a current value and a maximum appear once, as a resource.
* The search above the list finds values by their name, their path or their value. Enter takes the first value, Escape closes the list.
* A click on a value fills in the path, a label you can change and the fitting format.
* While you type, the browser suggests paths from both lists.
* The line below the row shows the value of the selected token at the path as the tooltip would show it, or says that the token has no value there.

The path points into the actor's data, for example `system.attributes.hp` or `system.currency.gp`. A path starting with `token.` reads the token instead, for example `token.elevation`. Systems without a preset have no common values, *All values* works for every system.

The formats:

* *Number*, *Text*: the value as it is. A yes or no value shows *Yes*, and nothing when it is no.
* *Modifier*: a number with its sign, such as +3.
* *List*: a list of words. Damage types, conditions, sizes, creature types and languages of the common values show their names, not the keys the system stores.
* *Resource*: an object with `value` and `max`, shown as bar or numbers and with health words. *Count*: like a resource, but a higher value is worse.
* *Die*: a die size such as d8, or d8+1 for a Savage Worlds trait.
* *Several values*: a text with any number of values, see below.

**Several values in one field:** some values belong together, for example a front and a rear defense as `16 (12)`. Choose the format *Several values* and type the text as the tooltip should show it, with each data path in curly brackets:

```
{system.defense.front} ({system.defense.rear})
```

Everything outside the brackets shows as you type it. *Pick…* puts a value where the cursor is, so you can pick the first value, type ` (`, pick the second one and type `)`. *Common values* also lists values that already have a field of their own here, and *All values* offers the current value and the maximum of a resource one by one as well. Typing a curly bracket into the data path chooses the format by itself, and a path that is already there becomes the first value when you choose the format. Paths starting with `token.` work inside the brackets too.

Each value reads as in a field of its own: a value of the common values in the format it has there (a modifier with its sign, a condition with its name), a value with a maximum as `20 / 24`, a list with commas. A value the token does not have shows as a dash, and the line below the row names it. A token with none of the values does not show the field. The text can have up to 300 characters, up to 40 characters of the result stay on one line. For everyone else such a field is exact or hidden, there is no health word for it.

Every own field has an icon in front of its label, a tag at first. Click the icon at the start of the row to choose another one before you add the field, or click the icon of an own field in the list to change it later. A sheet opens over the list:

* **Icons:** a click on one of the 144 icons takes it. The preview shows a field of the list with it right away. *Done*, Escape or a click beside the sheet closes it.
* **Color:** nine colors that are readable on the light and the dark tooltips, or any other color. *Default* returns to the color of the tooltip.
* **Upload…** takes one or more pictures from your computer. They land in `worlds/<world>/sephrals-token-tooltips/icons`, and larger ones are scaled down to 128 pixels and saved as WebP. SVG, GIF and APNG files stay as they are. Uploaded icons stay in the sheet for every field, a file you no longer want can be deleted on the server.
* **Browse…** takes a picture that is already on the server, for example one of Foundry's own icons.

A picture without a color shows as it is. With a color it becomes a shape in that color, which suits drawings with a transparent background, for example the white icons of Foundry. *Upload…* and *Browse…* need the Foundry permissions to upload and to browse files. The icons of the preset's fields and of fields from other modules stay as they are.

Own fields start for the GM, owners and observers. The trash can removes them.

### Export and import

*Export* at the bottom of the field window saves the fields of this system as a JSON file: which fields show, their order, audience, forms and look, and your own fields with their data paths, icons and colors. No token values are in it. Of a picture used as an icon the file holds the path only, so in another world the picture has to lie at the same path. *Import* reads such a file and shows first what would change: new own fields, fields that are removed, changed settings per field (show, who sees it, forms, look, the icon of an own field) and a changed order. Then you choose:

* **Merge:** fields the file does not mention stay as they are. Own fields of the file are added, and one whose id is already in use for another own field gets a new id.
* **Replace:** the file decides everything. Fields it does not mention return to their defaults and own fields that are not in the file are removed.

*Take over* changes the list in the window only, nothing is stored before *Save*, so the preview shows the result and a click on *Reset to defaults* or closing the window undoes it. A file from another system is read as far as its fields exist here, the others are skipped and counted. Files from a newer version of the module and files of other modules are refused.

## Combat tracker

With the setting *Tooltips in the combat tracker* (on by default, this device only) the tooltip of a combatant appears next to its entry in the combat tracker after the usual delay, built exactly like the tooltip of the token: same fields, audiences and forms for you, and the same rules for tokens a player cannot see. Combatants that are hidden from players are not listed for them, so they get nothing either. The token does not need to be on the screen, but it has to be on the viewed scene. While the pointer is on an entry, the tooltip of the token on the map does not also appear. The core tracker and its pop out window are supported on Foundry 13 and 14, a tracker that replaces the core one simply gets no tooltips.

## Floating numbers

When the hit points of a token change, a number floats up from it. Every client decides for itself what its user sees, by the rules of the health field in the field window (audience, form per token disposition, party form). Nothing travels over the network.

| Who | What floats |
| --- | --- |
| GM, owners and observers | The exact number, red for damage and green for healing |
| Others, form *Exact* | The exact number |
| Others, form *Described* | A description by the size of the blow: *A scratch* (up to a tenth of the maximum), *Hurt* (a quarter), *Badly hurt* (half), *A brutal blow*, *Down* when it ends at zero. Healing: *A little better*, *Better*, *Much better*, *Fully healed* |
| Others, form *Hidden*, or a health field the GM switched off | Nothing |

Temporary hit points count with the rest. The health field of each preset: *HP* (D&D 5e, Pathfinder 2e), *Health* (Crucible), *Wounds* (Savage Worlds, shown as "+1 Wounds" when one is gained, descriptions without a share) *Marked hit points* (Daggerheart), the physical monitor (Shadowrun 6th Edition) and *Bar 1* (every other system). A heap, a chest and tokens the viewer cannot see float nothing.

### Numbers the system floats itself

D&D 5e, Pathfinder 2e and Crucible float their own exact numbers on every screen, so players would see the hit points of every monster. The setting *Floating numbers* chooses:

* **Replace the system's numbers:** the module changes the system's text on its way to the screen. Exact stays as it is, described becomes the description, hidden drops it. No second number appears. In Crucible only the health number is changed, morale and other texts stay. Shadowdark floats the signed change of its hit points like D&D 5e and is treated the same way. Savage Worlds and systems without numbers of their own (Call of Cthulhu 7th Edition, Shadowrun 6th Edition, Dolmenwood, RuneQuest, token bars) get a number from the module. Daggerheart and Project FU float texts of their own that cannot be read as an amount: the module leaves their numbers alone and floats none.
* **Only where the system shows none** (default, so an update changes nothing in a running world): the systems above keep their numbers untouched. Savage Worlds and the systems without numbers of their own get the module's numbers.
* **Off:** the module floats nothing and changes nothing.

Foundry's own client setting *Scrolling Status Text* (core settings) turns every floating number off on a device, also these. Numbers from other modules that are not hit point changes of a token pass unchanged. A module that floats its own hit point numbers in addition cannot be recognized, choose *Off* or *Only where the system shows none* if two numbers appear.

## Keys

| Key | Does |
| --- | --- |
| Alt (hold) | Shows the tooltips of all visible tokens, a little smaller, until the key is released. With the setting *Show all tooltips* on *Press once* the first press switches them on and the next press off, and a small note at the top of the screen says so. |
| P (while the pointer is on a token) | Pins the tooltip of that token, or unpins it when it is pinned already. See [Pinned tooltips](#pinned-tooltips). |

The key can be changed in Foundry's key settings (*Show all tooltips*). Switching the scene, opening the token HUD or changing a tooltip setting switches a toggled key off again.

**Tooltips at the start of a turn (GM):** with the setting *Tooltips at the start of a turn* on (default off, this device only), the GM sees the tooltips of all visible tokens for 4 seconds (setting *Seconds for the turn tooltips*, 1 to 15) whenever the turn or round of the active combat of the viewed scene changes, also when combat starts. A held or toggled key keeps them on after that. The field audiences and forms apply exactly as for hovering, so what a player sees never changes, and players never get these tooltips.

## Pinned tooltips

Point at a token and press **P**: its tooltip stays open next to the token after the pointer moves on. Pin as many tokens as you like (twelve at most). Press P again on the token, or click the small pin in the corner of its tooltip, to let it go.

* **Alive:** a pinned tooltip follows its token when the token or the view moves and shows new values (hit points, effects) as they change. It is built with the same fields, audiences and forms as the hover tooltip, so a player sees exactly what they would see by hovering. When the audience changes, for example the GM makes the player an owner, the pin changes with it. A token that leaves the player’s sight takes its pin off the screen and brings it back when it returns. A tooltip a viewer may not see (a hidden token, the field settings) is unpinned.
* **Clicks:** the tooltip and its layer let every click through to the canvas, so a click on a token selects it as usual, also behind a tooltip. Only the pin takes a click.
* **Why P:** the core key bindings of Foundry 13 and 14 do not use P, and Sephral’s other modules use it only with Alt. The key can be changed in Foundry’s key settings (*Pin a tooltip*). Without a token under the pointer the key does nothing and stays free for other bindings.
* **With Alt:** pinned tooltips keep their own look and are skipped by *Show all tooltips*, so no token shows two tooltips. When a pin is lifted while Alt is held, the compact tooltip returns.
* **How long:** pins go when the scene changes, when the token is deleted, when you switch *Show tooltips* off or after a reload (they are not saved). Opening the token HUD or changing a look setting keeps them.

## Settings

All options are in *Game Settings → Configure Settings → Sephral’s Token Tooltips*. The gear in the title bar of the field window opens them directly.

| Setting | What it does |
| --- | --- |
| Module language | Follow Foundry, German or English, for you |
| Look | Warm paper colors (Signature) or the dark colors of Foundry, for you |
| Show tooltips | Switch the tooltips off on this device, for you |
| Delay | How long the pointer rests before the tooltip appears, 0 to 1500 milliseconds (default 350), for you |
| Position | Right of, above or below the token. The tooltip moves to the other side when there is no room, for you |
| Size | Small, normal or large text, for you |
| Show all tooltips | The key for all tooltips: hold (default) or press once to switch on and again to switch off, for you |
| Tooltips at the start of a turn (GM) | All tooltips for a few seconds at each combat turn, off by default, for you |
| Seconds for the turn tooltips | 1 to 15, default 4, for you |
| Tooltips in the combat tracker | The tooltip of a combatant next to its entry in the tracker, default on, for you |
| Follow the name display of each token | Names only when the token shows its name to everyone (default on) |
| Floating numbers | Replace the system's numbers, only where the system shows none (default), or off, for the world (GM) |
| Configure fields | Opens the field window (GM) |
| Self test | Checks the module and reads every field from a token of the viewed scene (GM) |
| Save debug file | One file about all of Sephral’s modules for bug reports (GM), see [Debug file](#debug-file) |

## Usage statistics

The module can take part in a small usage report shared by all of Sephral’s modules. Nothing is counted or sent until the GM agrees: shortly after the world starts, the active GM is asked, and the question comes back at every start until there is an answer. The answer counts for all of Sephral’s modules in the world. *Share usage statistics* in the module settings turns the report on or off at any time, and *Manage statistics* below it shows what the report contains right now.

With the GM’s consent only the active GM’s browser counts, and it sends at most one report a day. The counts are kept in a hidden world setting, so all browsers and computers of the GM count together, and turning the statistics off deletes them. A copy of a world gets its own world ID. The question lists everything the report contains, from the Foundry version to a random world ID. For Token Tooltips it holds:

* on how many of the last 30 days the module was used
* whether the GM saw a tooltip, pinned one, pinned several and unpinned one with a click (once per session each), held or toggled the key for all tooltips and saw the tooltips at a turn start (once per session each), how often the GM saved, exported and imported the fields and added an own field, whether the GM saw distance, elevation, cover or hit chance and a tooltip in the combat tracker (once per session each), how many floating numbers the GM's screen showed or ruled on
* the settings *Look*, *Show tooltips*, *Position*, *Size*, *Show all tooltips*, *Tooltips at the start of a turn*, *Follow the name display of each token* and *Floating numbers* (only the chosen option)
* where errors occur in the module code: file, line, error type and whether the error arose in the module itself, in Foundry, in the game system or in another module, never the error message or the name of another module

No names, values, data paths or other content of the world are sent, and nothing the players do is counted.

## Module tools

When Sephral's modules bring more than two tools, one button in the token controls on the left collects them: *Sephral’s Module Tools* (grid icon). A click opens a small window that lists every tool by name, sorted into categories. With many modules it has a tab for each category, a search and the tools used last. It only shows what this user may use.

The star behind a name keeps a tool in the bar, right below the button, and another click takes it out again. Every user decides this for themselves. Until then a few tools are chosen. Switches that show a state, for example a running recording, always stay in the bar, and so do the buttons of all other modules.

Arrow keys move through the list, Enter opens a tool and Escape closes the window. With one or two tools there is no such button, and the modules keep their own buttons in the bar.

This module is listed as *Tooltip fields* for the GM.

## Debug file

For bug reports, the GM saves one file about all of Sephral’s modules in this world: `Save debug file` in the module settings, or `Save Debug File (Sephral’s Modules)` in the context menu of a chat message. It holds the versions of Foundry, the system and the active modules, the settings of the modules and what they recorded, for Token Tooltips the preset of the system, every field with its audience and forms, the paths of own fields, the fields other modules added and whether a tooltip is on the screen. No values of tokens are copied. Macros call `game.modules.get("sephrals-token-tooltips").api.saveDebugFile()`.

It starts with a short summary and also lists where the world runs, the errors and warnings of the session from every source and the core and system settings the module depends on. The file contains chat text, whispers and error messages. Check it before you share it.

## Sephral’s Modules

The first button in the module settings, *Sephral’s Modules* (GMs only), opens one window for all of Sephral's modules in the world: the version, self test, settings, manual and demo video of each, a button that switches on an installed module that is off (Foundry then reloads the world for everyone), and the debug file. Below, *More from Sephral* lists other modules that fit the game system of the world, shown only after a click, each with its demo video and an *Install* button. Foundry installs modules only on its setup screen, so the button copies the module's link (manifest URL) and shows the steps with a short clip. When the GM launches the world again, the window opens once with the new module and its *Enable* button. The list is part of the module. Only a video you start is loaded, from the module page on GitHub. If the GM agreed to the usage statistics, the window also counts how it is used: opened, the other modules shown, a video or install link of one of them, a module installed or switched on from it. It never records which module.

## Storage

* The field configuration is kept in the world settings, one entry per game system. Back up the world to keep it.
* Look, delay, position, size and *Show tooltips* stay in each browser.

## Compatibility

* Foundry VTT 13 and 14, any game system. Presets for D&D 5e (5 and 6), Pathfinder 2e, Pathfinder 1e, Savage Worlds (5 and 6), Crucible, Daggerheart, Call of Cthulhu 7th Edition, Shadowdark, Project FU, Shadowrun 6th Edition, Dolmenwood and RuneQuest.
* The data paths of the newer presets were read from the released systems: Daggerheart 2.12.9, Call of Cthulhu 7th Edition 9.2, Shadowdark 4.1.1, Project FU 4.16.3 and 5.0.0 rc 3, Shadowrun 6th Edition (Eden) 4.0.11, Dolmenwood 2.3.0, RuneQuest 6.1.1 and Pathfinder 1e 11.11. These systems decide which Foundry versions they run on. The module tells the GM once when a newer version of the system is installed.
* The tooltips sit above the map and below windows, the sidebar and the floating bars of other modules.
* Like every value that reaches a player's browser, the data behind a tooltip could be read by a player who opens the browser tools. Token Tooltips decides what is shown, not what Foundry sends.

## API

`game.modules.get("sephrals-token-tooltips").api`:

| Function | Does |
| --- | --- |
| `registerField(data)` | Adds a field from another module, see below |
| `fields()` | The configured fields of this world, in order |
| `registeredFields()` | The fields other modules added |
| `openConfig()` | Opens the field window (GM) |
| `refresh()` | Redraws the tooltips on the screen |
| `runSelfTest()` | The self test (GM) |
| `saveDebugFile()` | Saves the debug file of Sephral’s modules (GM) |
| `samples()` | Lists sample windows with made-up tokens: tooltips as GM and as a player, the hit chance as GM and as a player, all tooltips at once, floating numbers, the field window and its import question |

The sample windows show the tooltip elements of a made-up party and its foes, rendered by the module's own code from actors that exist only in memory. They create no token, change no scene and save nothing, buttons that would save, export or import only say that they do nothing.

`registerField` takes:

| Key | Meaning |
| --- | --- |
| `id` | Unique id of letters, digits, `-` and `_` |
| `label` | Text or translation key |
| `type` | `number`, `text`, `list`, `resource`, `count`, `movement` (a list of `{type, value, units}`) or `effects` (a list of `{name, img}`), default `text` |
| `read(actor, token)` | Returns the value, or `null` to leave the field out. Instead of `read`, `path` reads a data path of the actor |
| `systems` | Game system ids the field is for, all systems when left out |
| `icon` | Font Awesome classes, for example `fa-solid fa-star` |
| `defaults` | `{enabled, audience, tokens, forms, display}`: tokens `all` (default), `pc` (tokens of player characters only) or `npc`, audience `gm`, `owner` (GM, owners and observers) or `everyone`, forms per `party`, `friendly`, `neutral`, `hostile`, `secret` with `exact`, `descriptive` or `hidden` (without `party` the party uses the `friendly` form). Without defaults the field is on for the GM, owners and observers |

Register fields in the `init` or `ready` hook on every client. The GM configures them like the preset's fields, and their choice wins over the defaults.

```js
Hooks.once("ready", () => {
  game.modules.get("sephrals-token-tooltips")?.api.registerField({
    id: "inspiration", label: "Inspiration", type: "text", systems: ["dnd5e"], icon: "fa-solid fa-sun",
    read: actor => (actor?.system.attributes?.inspiration ? "✓" : null)
  });
});
```
