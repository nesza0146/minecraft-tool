# CraftSyntax

A local-first toolkit for Minecraft Java Edition, built with React, TypeScript, Vite and Lucide. CraftSyntax is unofficial and is not affiliated with Mojang or Microsoft.

## Start the application

Use Node.js 22.13 or later and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to create the static site in `dist/`. Use `npm run preview` only to inspect a local production build, or serve `dist/` from an HTTPS static host. For a subdirectory deployment, pass the deployment path to Vite with `npm run build -- --base=/minecraft-tool/`. The frontend needs no application server or API keys. HTTPS keeps clipboard access and project UUID generation available.

## Available tools

| Tool | Working scope |
| --- | --- |
| Item Generator | Version-aware vanilla give commands, identifiers, numeric legacy input, metadata, names, lore, damage, unbreakable, enchantments, rarity, glint, item payload and config JSON. Imports plain give commands. |
| Banner Studio | Sixteen dyes, version-gated pattern layers, game-derived masks, drag and keyboard reorder controls, visibility, duplication, PNG export and vanilla give commands. |
| Text Studio | Plain and legacy input, RGB legacy decoding, static multi-stop gradients, whole-message formatting, literal text preview, MiniMessage output, vanilla text components, plain and legacy output. |
| Tellraw and Title Studios | Use the shared text model to generate literal chat, title, subtitle and supported action bar commands. |
| Command Converter and Validator | Plain give commands, basic recipient and quantity checks, source and target registries, and explicit errors for unhandled payloads. |
| Registry Browser | Search, paginate and copy available version registry identifiers. |
| Other utilities | JSON formatting and minification, HEX and Minecraft named-color conversion, coordinate math, and basic target selector construction. |
| Local workspace | Named IndexedDB projects, JSON import/export, delete confirmation, session undo/redo, recent/favorite tools, opt-in durable preferences, and keyboard search. |

## Java releases and compatibility

`src/releases.json` tracks Mojang launcher releases between Java 1.7.10 and the latest stable release in the imported manifest. A selectable release means its data can be requested. It does not establish comprehensive command support. The current manifest names Java 26.3 as stable. The map records the upstream data version for each selection. Some protocol-equivalent releases reuse a dataset, and some registry types are absent upstream.

`src/minecraft.ts` owns compatibility flags, text conversion, item serialization, registry loading and the supported structured command parser. `src/banner.ts` owns banner properties and serializers. Editors in `src/editors.tsx` consume these modules and report incompatibilities without deleting values. Editors are loaded on demand, and the currently selected registry is fetched from the application host and cached in memory. Identical version registry files are deduplicated.

Run `npm run data` to refresh the Mojang manifest and regenerate the registry files against the pinned PrismarineJS release and version-tagged mcmeta registry reports. A local manifest and directory of downloaded reports can also be passed to the script for repeatable offline generation. Review changed source mappings and record any newly missing registries. Check release notes for command changes, update capability flags and serializers, add boundary fixtures and verify commands against the relevant server builds before declaring support for a new syntax era.

- [Mojang Java release manifest](https://piston-meta.mojang.com/mc/game/version_manifest_v2.json)
- [PrismarineJS minecraft-data](https://github.com/PrismarineJS/minecraft-data) provides the historical registry and metadata data through the pinned MIT-declared npm package.
- [misode/mcmeta](https://github.com/misode/mcmeta) provides version-tagged Mojang registry reports for releases missing from the pinned dependency. Identifier-only releases use a conservative quantity bound and require explicit unsafe levels where enchantment limits are unavailable.
- [Minecraft Wiki banner data](https://minecraft.wiki/w/Banner), [Java 1.20.5 notes](https://www.minecraft.net/en-us/article/minecraft-java-edition-1-20-5), and [Java 1.21.5 notes](https://www.minecraft.net/en-us/article/minecraft-java-edition-1-21-5) document relevant serialization boundaries.
- Banner masks are cropped from Mojang's Java 1.21.5 entity banner textures as mirrored in [minecraft-assets](https://github.com/InventivetalentDev/minecraft-assets/tree/1.21.5/assets/minecraft/textures/entity/banner). Minecraft assets are property of their respective owners. See the [Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines).

## Local storage and privacy

Opening the site does not write optional preferences. Saving a project persists it in this browser's IndexedDB. The Settings page explains storage, lets users opt in or revoke local preference storage, and provides a confirmed clear-data action. The application itself sets no cookies and includes no analytics or user accounts. Host-level logging and privacy disclosures depend on the deployment.

Projects use a versioned envelope. The import parser bounds file size and validates each editor's persisted field types before writing data. New signatures should introduce a migration into the current schema before writing records.

## Testing

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium --with-deps
npm run test:e2e
```

Unit fixtures check legacy item variants, modern syntax boundaries, command tokenization, banner layering, color output and coordinate math. Playwright covers keyboard search, persistence, opt-in storage, key editors, representative viewport widths and axe scans. The current build passed 10 unit checks and 15 Chromium browser tests, including viewport checks from 320px to 1920px and axe scans of the overview and Item Generator. No server execution, full cross-browser certification, Lighthouse audit or manual screen-reader conformance review has been completed.

Accessibility uses semantic forms, native dialogs, visible focus, keyboard layer ordering, a high-contrast theme and mobile touch targets. Automated checking cannot establish WCAG conformance.

## Implementation checklist

- [x] Phase 1 baseline. Responsive shell, typed capability flags, release registry data, local storage and testing infrastructure.
- [ ] Phase 2 advanced coverage. Working item, banner and text workflows are available. Full item component editing, inventory assets, survival instructions, shield rendering, advanced text events, rich parsing and presets remain open.
- [ ] Phase 3 utility coverage. Working plain give conversion/validation, registry search, coordinates, colors, selectors and JSON formatting are available. Full grammars, rich validators, SNBT editing and richer JSON schema tools remain open.
- [ ] Phase 4 generators. Tellraw and Title have literal formatting workflows. The remaining entity, firework, potion, player head, particle, spawner, book, MOTD and scoreboard editors are pending.
- [ ] Phase 5 advanced editors. Armor stands, display entities, recipes, loot tables, item models, predicates, advancements and plugin exports are pending.
- [ ] Phase 6 release gates. Real-server command fixtures, broader device coverage, manual accessibility testing, production performance measurement and security review remain open.
- [ ] Workspace enhancements. Autosave, folders, full-workspace backups, saved palettes and resizable panels remain open.

## Add a tool

Define the editor's inputs and serialization outside React, document version boundaries in the engine, and add regression fixtures. Register the tool and its icon in `src/main.tsx`, include its editor in `src/editors.tsx`, and extend the persisted state parser in `src/workspace.ts`. Keep plugin-only formats explicit and scope advertised support to verified behavior.

### Minecraft item and block artwork

The included PNG textures are taken from Java 1.7.10 (legacy) and Java 1.21.5 (modern) assets mirrored by [InventivetalentDev/minecraft-assets](https://github.com/InventivetalentDev/minecraft-assets). They are bundled locally as data URLs, so previews and item searches do not contact external image hosts. Coverage is limited to the included assets; an unavailable texture is represented by a dash. Patch-specific visual changes and complete model rendering are not implemented. Minecraft artwork belongs to its respective owners.

Weapon artwork uses additional release-specific sprites from the same Minecraft asset mirror for 1.8.9, 1.12.2, 1.13.2, 1.14.4, 1.16.5, 1.21.5, 1.21.9, 1.21.11, 26.1, 26.2 and 26.3. The nearest supported texture snapshot is used where individual patch artwork is unavailable.
