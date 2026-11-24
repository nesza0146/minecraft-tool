import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import mcData from "minecraft-data";

const endpoint =
  "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
async function json(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
}

const [, , manifestPath, reportsDirectory] = process.argv;
const manifest = manifestPath
  ? JSON.parse(await readFile(manifestPath, "utf8"))
  : await json(endpoint);
const versions = manifest.versions.filter((entry) => entry.type === "release");
const lastIndex = versions.findIndex((entry) => entry.id === "1.7.10");
if (lastIndex < 0 || versions[0].id !== manifest.latest.release)
  throw new Error("Unexpected Mojang release manifest.");

const compact = (entries, legacy = false) =>
  entries?.map(({ name, displayName, id, stackSize, maxLevel }) => [
    name,
    displayName ?? name.replaceAll("_", " "),
    legacy ? (id ?? null) : null,
    stackSize ?? maxLevel ?? null,
  ]);
const sources = {};
const datasets = new Map();
const mappings = Object.fromEntries(
  Object.entries(mcData.legacy.pc.items).map(([key, value]) => [
    key,
    value.replace(/^minecraft:/, ""),
  ]),
);
const registryNames = {
  items: "item",
  blocks: "block",
  entities: "entity_type",
  enchantments: "enchantment",
  attributes: "attribute",
  effects: "mob_effect",
  particles: "particle_type",
  sounds: "sound_event",
  biomes: "worldgen/biome",
  dimensions: "dimension_type",
  banners: "banner_pattern",
  components: "data_component_type",
};
const fromReport = (names) =>
  Array.isArray(names)
    ? names.map((name) => [
        name.replace(/^minecraft:/, ""),
        name.replace(/^minecraft:/, "").replaceAll("_", " "),
        null,
        null,
      ])
    : [];
for (const { id } of versions.slice(0, lastIndex + 1)) {
  const data = mcData(id);
  const legacy = /^1\.(7|8|9|10|11|12)\b/.test(id);
  let registry;
  if (data?.itemsArray?.length) {
    registry = Object.fromEntries(
      Object.keys(registryNames).map((key) => [
        key,
        compact(data[key + "Array"], legacy) ?? [],
      ]),
    );
  } else {
    const reportFile =
      reportsDirectory && `${reportsDirectory}/craftsyntax-${id}.json`;
    try {
      const url = `https://raw.githubusercontent.com/misode/mcmeta/${id}-summary/registries/data.json`;
      const report = reportFile
        ? JSON.parse(await readFile(reportFile, "utf8"))
        : await json(url);
      registry = Object.fromEntries(
        Object.entries(registryNames).map(([key, reportKey]) => [
          key,
          fromReport(report[reportKey]),
        ]),
      );
      if (
        registry.items.length < 300 ||
        !registry.items.some(([name]) => name === "diamond_sword")
      )
        throw new Error("Incomplete item registry.");
    } catch (error) {
      console.warn(`Registry unavailable for ${id}: ${error.message}`);
      sources[id] = null;
      continue;
    }
  }
  const content = JSON.stringify(registry);
  const key = createHash("sha256").update(content).digest("hex").slice(0, 16);
  datasets.set(key, content);
  sources[id] = { key, source: data?.version.minecraftVersion ?? "mcmeta" };
}
await mkdir("public/data", { recursive: true });
await Promise.all(
  [...datasets].map(([key, content]) =>
    writeFile(`public/data/${key}.json`, content + "\n"),
  ),
);
await writeFile(
  "src/releases.json",
  JSON.stringify(
    {
      latest: manifest.latest.release,
      versions: Object.keys(sources),
      sources,
      mappings,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Imported ${Object.values(sources).filter(Boolean).length} release registries into ${datasets.size} datasets.`,
);
