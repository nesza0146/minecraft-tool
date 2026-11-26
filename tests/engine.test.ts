import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bannerCommand } from "../src/banner.ts";
import {
  capabilities,
  convertGive,
  coordinateSummary,
  decodeLegacy,
  defaultItem,
  generateItem,
  gradient,
  importGive,
  legacyText,
  miniMessage,
  releases,
  tokenize,
  type Registry,
} from "../src/minecraft.ts";
const catalog = releases.sources as Record<string, { key: string } | null>;
const registry = (version: string) =>
  JSON.parse(
    readFileSync(
      new URL(
        "../public/data/" + catalog[version]?.key + ".json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as Registry;
test("each advertised Java release has a version registry", () => {
  assert.ok(releases.versions.includes("1.7.10"));
  assert.equal(releases.versions[0], releases.latest);
  for (const version of releases.versions) {
    const supplied = catalog[version];
    if (!supplied) continue;
    assert.ok(registry(version).items.length >= 300, version);
  }
});
test("legacy Give uses numeric IDs and preserves metadata", () => {
  assert.equal(
    generateItem(
      { ...defaultItem, item: "red_wool" },
      "1.7.10",
      registry("1.7.10"),
    ).command,
    "/give @p 35 1 14",
  );
  assert.equal(
    generateItem(
      { ...defaultItem, item: "35", metadata: "14" },
      "1.12.2",
      registry("1.12.2"),
    ).command,
    "/give @p minecraft:wool 1 14",
  );
});
test("flattened, initial component and inline component boundaries", () => {
  const item = { ...defaultItem, name: "&aBlade", glint: true };
  assert.throws(
    () => generateItem(item, "1.20.4", registry("1.20.4")),
    /require Java 1.20.5/,
  );
  assert.match(
    generateItem({ ...item, glint: false }, "1.20.4", registry("1.20.4"))
      .command,
    /diamond_sword\{display:\{Name:"/,
  );
  assert.match(
    generateItem(item, "1.20.5", registry("1.20.5")).command,
    /custom_name=".+enchantment_glint_override=true/,
  );
  assert.match(
    generateItem(item, "1.21.5", registry("1.21.5")).command,
    /custom_name=\{"text":""/,
  );
  assert.equal(capabilities("1.20.6").components, true);
  assert.equal(capabilities("1.21.4").inlineText, false);
  assert.equal(capabilities(releases.latest).inlineText, true);
});
test("converter preserves legacy dye variant and rejects enriched commands clearly", () => {
  assert.equal(
    convertGive(
      "/give @p 35 3 14",
      "1.7.10",
      "1.20.5",
      registry("1.7.10"),
      registry("1.20.5"),
    ),
    "/give @p minecraft:red_wool 3",
  );
  assert.equal(
    convertGive(
      "/give @p minecraft:red_wool 3",
      "1.20.5",
      "1.7.10",
      registry("1.20.5"),
      registry("1.7.10"),
    ),
    "/give @p 35 3 14",
  );
  assert.throws(
    () =>
      importGive(
        '/give @p minecraft:stone{display:{Name:"hello world"}}',
        "1.20.4",
        registry("1.20.4"),
      ),
    /plain \/give/,
  );
  assert.throws(
    () => importGive("/give @p oak_planks", "1.7.10", registry("1.7.10")),
    /Unknown|metadata/,
  );
});
test("tokenizer preserves escaped quotes, selectors, positions and grouped values", () => {
  assert.deepEqual(tokenize('/tellraw @a[tag=demo] {"text":"two words"}'), [
    "/tellraw",
    "@a[tag=demo]",
    '{"text":"two words"}',
  ]);
  assert.throws(() => tokenize("/give @a[tag=demo} apple"), /character 18/);
  assert.throws(
    () => tokenize('/tellraw @a {"text":"unfinished'),
    /unfinished/,
  );
});
test("text reset, Bungee RGB, literal MiniMessage tags and grapheme gradients", () => {
  const segments = decodeLegacy("&a&lFirst&r second", "&");
  assert.deepEqual(segments, [
    { text: "First", color: "green", bold: true },
    { text: " second" },
  ]);
  assert.equal(legacyText(segments, "§"), "§a§lFirst§r second");
  assert.equal(decodeLegacy("&x&1&2&A&B&c&dColor", "&")[0].color, "#12abcd");
  assert.equal(
    miniMessage([{ text: "<tag>", bold: true }]),
    "<bold>\\<tag></bold>",
  );
  const result = gradient("A👨‍👩‍👧‍👦Z", ["#000000", "#ffffff"]);
  assert.equal(result.length, 3);
  assert.equal(result[1].color, "#808080");
});
test("banner syntax gates pre-banner versions and preserves the layer sequence", () => {
  const banner = {
    base: "white",
    target: "@p",
    layers: [
      { pattern: "stripe_bottom", dye: "red", visible: true },
      { pattern: "border", dye: "lime", visible: false },
    ],
  };
  assert.throws(
    () => bannerCommand(banner, "1.7.10", ["stripe_bottom"]),
    /introduced/,
  );
  assert.equal(
    bannerCommand(banner, "1.8.9", ["stripe_bottom"]),
    '/give @p minecraft:banner 1 15 {BlockEntityTag:{Patterns:[{Pattern:"bs",Color:1}]}}',
  );
  assert.match(
    bannerCommand(banner, "1.20.5", ["stripe_bottom"]),
    /banner_patterns=\[\{pattern:"minecraft:stripe_bottom",color:"red"\}\]/,
  );
});
test("negative coordinates round down and selection volume includes both endpoints", () => {
  const values = Object.fromEntries(coordinateSummary(-1, 3, -513, 0, 4, -512));
  assert.equal(values.Chunk, "-1 -33");
  assert.equal(values.Region, "-1 -2");
  assert.equal(values["Selection volume"], "8 blocks");
});

test("workspace tokens meet their text and control contrast thresholds", () => {
  const css = readFileSync(
    new URL("../src/styles.css", import.meta.url),
    "utf8",
  );
  const token = (name: string) =>
    css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`))?.[1] ?? "";
  const luminance = (hex: string) =>
    [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .reduce((sum, channel, i) => {
        const linear =
          channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
        return sum + linear * [0.2126, 0.7152, 0.0722][i];
      }, 0);
  const contrast = (a: string, b: string) => {
    const light = luminance(a),
      dark = luminance(b);
    return (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05);
  };
  for (const surface of ["background", "sidebar", "panel", "raised"]) {
    for (const text of ["text", "secondary", "muted", "soft-green", "error"])
      assert.ok(
        contrast(token(text), token(surface)) >= 4.5,
        `${text} on ${surface}`,
      );
    assert.ok(
      contrast(token("hover"), token(surface)) >= 3,
      `focus ring on ${surface}`,
    );
  }
  assert.ok(contrast(token("control"), "#0d130f") >= 3);
  for (const fill of ["green", "hover"])
    assert.ok(contrast("#07150a", token(fill)) >= 4.5);
});

test("versioned project import validates nested editor state", async () => {
  const { parseProject } = await import("../src/workspace.ts");
  const entry = {
    schema: 1,
    name: " Local banner ",
    version: "1.20.5",
    tool: "banner",
    state: {
      base: "white",
      layers: [{ pattern: "border", dye: "black", visible: true }],
    },
  };
  const restored = parseProject(JSON.stringify(entry), releases.versions);
  assert.equal(restored.name, "Local banner");
  assert.deepEqual(restored.state, entry.state);
  assert.throws(
    () =>
      parseProject(JSON.stringify({ ...entry, schema: 2 }), releases.versions),
    /schema 1/,
  );
  assert.throws(
    () =>
      parseProject(
        JSON.stringify({
          ...entry,
          state: { layers: [{ pattern: "../../asset" }] },
        }),
        releases.versions,
      ),
    /Invalid or unsupported/,
  );
});

test("Minecraft artwork follows the legacy and modern eras and item metadata", async () => {
  const { textureKey, textureSource } = await import("../src/textures.tsx");
  const oldSword = textureSource("diamond_sword", "1.7.10");
  const modernSword = textureSource("minecraft:diamond_sword", "1.21.5");
  assert.match(oldSword ?? "", /^data:image\/png;base64,/);
  assert.match(modernSword ?? "", /^data:image\/png;base64,/);
  assert.notEqual(oldSword, modernSword);
  assert.equal(textureKey("35", "1.7.10", registry("1.7.10"), 14), "red_wool");
  assert.match(textureSource("red_wool", "1.7.10") ?? "", /^data:image\/png;base64,/);
  assert.notEqual(textureSource("red_wool", "1.7.10"), textureSource("white_wool", "1.7.10"));
  assert.equal(textureSource("unknown_item", "1.21.5"), undefined);
  assert.equal(textureSource("../../example", "1.21.5"), undefined);
});

test("actual weapon sprites cover modern and legacy materials", async () => {
  const { textureSource, textureKey } = await import("../src/textures.tsx");
  for (const material of ["wooden", "stone", "iron", "golden", "diamond"]) {
    for (const tool of ["sword", "axe"]) {
      const key = material + "_" + tool;
      for (const version of ["1.7.10", "1.8.9", "1.12.2", "1.13", "1.14", "1.16.5", "1.21.5", "26.3"]) {
        assert.match(textureSource(key, version) ?? "", /^data:image\/png;base64,/, key + " " + version);
      }
    }
  }
  for (const weapon of ["bow", "crossbow", "trident", "mace", "netherite_sword", "copper_sword", "copper_axe", "diamond_spear", "copper_spear", "netherite_spear"]) {
    assert.match(textureSource(weapon, "26.3") ?? "", /^data:image\/png;base64,/, weapon);
  }
  assert.equal(textureSource("copper_sword", "1.21.5"), undefined);
  assert.equal(textureSource("diamond_spear", "1.21.9"), undefined);
  assert.equal(textureKey("mace", "1.7.10", registry("1.7.10")), "");
  assert.notEqual(textureSource("diamond_sword", "26.3"), textureSource("iron_sword", "26.3"));
});
