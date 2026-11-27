import { useState } from "react";
import legacyIconKeys from "./legacy-inventory-icons.json";
import textures from "./minecraft-textures.json";
import weapons from "./minecraft-weapons.json";
import { atLeast, releases, resolveItem, type Registry } from "./minecraft";

type TextureKind = "item" | "block";
type TextureSet = Record<TextureKind, Record<string, string>>;
const catalog: Record<"legacy" | "modern", TextureSet> = textures;
const mappings: Record<string, string> = releases.mappings;
const weaponCatalog: Record<string, Record<string, string>> = weapons;
const weaponReleases = [
  ["26.3", "26.3"], ["26.2", "26.2"], ["26.1", "26.1"],
  ["1.21.11", "1.21.11"], ["1.21.9", "1.21.9"], ["1.21.5", "1.21.5"],
  ["1.21", "1.21.5"], ["1.16", "1.16.5"], ["1.14", "1.14.4"],
  ["1.13", "1.13.2"], ["1.12", "1.12.2"], ["1.8", "1.8.9"],
] as const;

function weaponTexture(key: string, version: string): string | undefined {
  for (const [boundary, release] of weaponReleases) {
    if (!atLeast(version, boundary)) continue;
    const sprites = weaponCatalog[release];
    if (sprites && Object.hasOwn(sprites, key)) return sprites[key];
  }
}


const legacyNames: Record<string, string> = {
  golden_sword: "gold_sword", golden_pickaxe: "gold_pickaxe", golden_axe: "gold_axe",
  wooden_pickaxe: "wood_pickaxe", wooden_axe: "wood_axe",
  golden_apple: "apple_golden", enchanted_golden_apple: "apple_golden",
  enchanted_book: "book_enchanted", writable_book: "book_writable", written_book: "book_written",
  map: "map_empty", filled_map: "map_filled", ender_eye: "eye_of_ender",
  potion: "potion_bottle_drinkable", splash_potion: "potion_bottle_splash", glass_bottle: "potion_bottle_empty",
  cooked_beef: "beef_cooked", bucket: "bucket_empty", water_bucket: "bucket_water", lava_bucket: "bucket_lava",
  oak_planks: "planks_oak", oak_log: "log_oak", torch: "torch_on", furnace: "furnace_front_off", spawner: "mob_spawner",
};

export function textureKey(value: string, version: string, registry: Registry | null, metadata = 0) {
  const raw = value.replace(/^minecraft:/, "");
  if (!registry || !Number.isInteger(metadata) || metadata < 0) return raw;
  const resolved = resolveItem(raw, version, registry, metadata);
  if (!resolved.entry) return "";
  const [key, , legacyId] = resolved.entry;
  if (!atLeast(version, "1.13") && legacyId !== null) {
    if (legacyId === 31 && resolved.meta === 1) return "tallgrass";
    if (legacyId === 355 && !atLeast(version, "1.12")) return "red_bed";
    return mappings[`${legacyId}:${resolved.meta}`] ?? mappings[`${legacyId}:0`] ?? key;
  }
  return key;
}

export function textureSource(id: string, version: string, kind: TextureKind = "item") {
  const key = id.replace(/^minecraft:/, "");
  if (!/^[a-z0-9_]+$/.test(key)) return undefined;
  if (kind === "item") {
    const weapon = weaponTexture(key, version);
    if (weapon) return weapon;
    if ((key.endsWith("_spear") && !atLeast(version, "1.21.11")) ||
        (key.startsWith("copper_") && /_(sword|axe)$/.test(key) && !atLeast(version, "1.21.9")) ||
        (key === "mace" && !atLeast(version, "1.21")) ||
        (key === "trident" && !atLeast(version, "1.13")) ||
        (key === "crossbow" && !atLeast(version, "1.14")) ||
        (key.startsWith("netherite_") && !atLeast(version, "1.16"))) return undefined;
  }
  const era = atLeast(version, "1.13") ? "modern" : "legacy";
  const family = catalog[era];
  const dye = key.match(/^(.+)_wool$/)?.[1];
  const oldWool = dye ? "wool_colored_" + (dye === "light_gray" ? "silver" : dye) : undefined;
  const oldName = Object.hasOwn(legacyNames, key) ? legacyNames[key] : (oldWool ?? key);
  const resolvedKey = era === "legacy" ? oldName : key === "enchanted_golden_apple" ? "golden_apple" : key;
  const other = kind === "item" ? "block" : "item";
  if (Object.hasOwn(family[kind], resolvedKey)) return family[kind][resolvedKey];
  if (Object.hasOwn(family[other], resolvedKey)) return family[other][resolvedKey];
  return undefined;
}

const iconHost = "https://assets.rendermite.dev";
const inventoryVersions = new Set(releases.versions);
const legacyAliases: Record<string, string> = legacyIconKeys.common;
const oldestAliases: Record<string, string> = legacyIconKeys.oldest;
const renamedItems: Record<string, string> = {
  cactus_green: "green_dye",
  dandelion_yellow: "yellow_dye",
  grass_path: "dirt_path",
  rose_red: "red_dye",
  tallgrass: "short_grass",
};

function iconUrl(key: string, version: string) {
  return `${iconHost}/icons/${version}/items/minecraft/${key}.webp`;
}

function inventorySources(key: string, version: string, kind: TextureKind) {
  if (!/^[a-z0-9_]+$/.test(key) || key === "air") return [];
  const bundled = textureSource(key, version, kind);
  if (!inventoryVersions.has(version)) return bundled ? [bundled] : [];

  const sources: string[] = [];
  if (!atLeast(version, "1.13")) {
    const aliases = !atLeast(version, "1.8") ? oldestAliases : legacyAliases;
    const alias = Object.hasOwn(aliases, key) ? aliases[key]
      : Object.hasOwn(legacyAliases, key) ? legacyAliases[key] : undefined;
    if (alias) sources.push(iconUrl(alias, version));
  }
  sources.push(iconUrl(key, version));
  if (bundled) sources.push(bundled);
  if (version !== releases.latest) {
    const currentKey = Object.hasOwn(renamedItems, key) ? renamedItems[key] : key;
    sources.push(iconUrl(currentKey, releases.latest));
  }
  return sources;
}

function InventoryImage({ id, size, decorative, sources }: {
  id: string;
  size: number;
  decorative: boolean;
  sources: string[];
}) {
  const [attempt, setAttempt] = useState(0);
  const source = sources[attempt];
  const empty = id === "air";
  if (!source) {
    return <span className="minecraft-texture-missing" style={{ width: size, height: size }}
      aria-hidden={decorative || undefined} role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : empty ? "Air (empty slot)" : "Texture unavailable for " + id}
      title={empty ? undefined : "Texture unavailable"}>{empty ? "" : "–"}</span>;
  }
  return <img key={source} className="minecraft-texture" src={source} width={size} height={size}
    alt={decorative ? "" : id.replaceAll("_", " ")} draggable={false} decoding="async"
    loading={decorative ? "lazy" : "eager"} referrerPolicy="no-referrer"
    onError={() => setAttempt((current) => current === attempt ? current + 1 : current)} />;
}

export function MinecraftTexture({ id, version, size = 20, kind = "item", decorative = true }: {
  id: string;
  version: string;
  size?: number;
  kind?: TextureKind;
  decorative?: boolean;
}) {
  const key = id.replace(/^minecraft:/, "");
  return <InventoryImage key={`${version}/${kind}/${key}`} id={key} size={size}
    decorative={decorative} sources={inventorySources(key, version, kind)} />;
}
