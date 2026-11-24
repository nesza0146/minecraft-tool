import releaseData from "./releases.json";

export const releases = releaseData;
export type Entry = [
  key: string,
  name: string,
  legacyId: number | null,
  limit: number | null,
];
export type Registry = Record<string, Entry[]>;
const metadata: Record<string, string> = releases.mappings;
const catalogs: Record<string, { key: string; source: string } | null> =
  releases.sources;
const cached = new Map<string, Promise<Registry>>();
export function loadRegistry(version: string): Promise<Registry> {
  const key = catalogs[version]?.key;
  if (!key)
    return Promise.reject(
      new Error(`No registry data is available for Java ${version}.`),
    );
  const previous = cached.get(key);
  if (previous) return previous;
  const request = fetch(`${import.meta.env.BASE_URL}data/${key}.json`)
    .then((response) => {
      if (!response.ok)
        throw new Error(
          "The registry could not be loaded. Retry by changing the version or reloading the page.",
        );
      return response.json() as Promise<Registry>;
    })
    .catch((error) => {
      cached.delete(key);
      throw error;
    });
  cached.set(key, request);
  return request;
}

export function atLeast(version: string, boundary: string) {
  const a = version.split(".").map(Number),
    b = boundary.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference) return difference > 0;
  }
  return true;
}

export function capabilities(version: string) {
  return {
    numericIds: !atLeast(version, "1.8"),
    flattened: atLeast(version, "1.13"),
    namespacedEntities: atLeast(version, "1.11"),
    banners: atLeast(version, "1.8"),
    title: atLeast(version, "1.8"),
    actionBar: atLeast(version, "1.11"),
    hex: atLeast(version, "1.16"),
    components: atLeast(version, "1.20.5"),
    inlineText: atLeast(version, "1.21.5"),
    flatEnchantments: atLeast(version, "1.21.5"),
  };
}

function quote(text: string) {
  // Brigadier's quoted strings escape the quote delimiter and backslash only.
  if (/[\u0000-\u001f]/.test(text))
    throw new Error(
      "Control characters cannot be written inside this SNBT string.",
    );
  return '"' + text.replace(/[\\"]/g, "\\$&") + '"';
}

export const colors = [
  ["black", "#000000"],
  ["dark_blue", "#0000aa"],
  ["dark_green", "#00aa00"],
  ["dark_aqua", "#00aaaa"],
  ["dark_red", "#aa0000"],
  ["dark_purple", "#aa00aa"],
  ["gold", "#ffaa00"],
  ["gray", "#aaaaaa"],
  ["dark_gray", "#555555"],
  ["blue", "#5555ff"],
  ["green", "#55ff55"],
  ["aqua", "#55ffff"],
  ["red", "#ff5555"],
  ["light_purple", "#ff55ff"],
  ["yellow", "#ffff55"],
  ["white", "#ffffff"],
] as const;
const flags = {
  k: "obfuscated",
  l: "bold",
  m: "strikethrough",
  n: "underlined",
  o: "italic",
} as const;
type Flag = (typeof flags)[keyof typeof flags];
export type Style = { color?: string } & Partial<Record<Flag, boolean>>;
export type Segment = { text: string } & Style;

export function decodeLegacy(input: string, marker: "&" | "§"): Segment[] {
  const out: Segment[] = [];
  let style: Style = {},
    pending = "";
  const flush = () => {
    if (pending) out.push({ text: pending, ...style });
    pending = "";
  };
  for (let i = 0; i < input.length; i++) {
    if (input[i] !== marker) {
      pending += input[i];
      continue;
    }
    const rest = input.slice(i + 1);
    const code = rest[0]?.toLowerCase();
    if (code === "x") {
      const digits = Array.from({ length: 6 }, (_, index) =>
        rest.slice(1 + index * 2, 3 + index * 2),
      );
      if (
        digits.every(
          (pair) => pair[0] === marker && /^[0-9a-f]$/i.test(pair[1]),
        )
      ) {
        flush();
        style = {
          color:
            "#" +
            digits
              .map((pair) => pair[1])
              .join("")
              .toLowerCase(),
        };
        i += 13;
        continue;
      }
    }
    const hex = rest.match(/^#[0-9a-f]{6}/i)?.[0];
    if (hex) {
      flush();
      style = { color: hex.toLowerCase() };
      i += 7;
      continue;
    }
    if (code && /^[0-9a-f]$/.test(code)) {
      flush();
      style = { color: colors[parseInt(code, 16)][0] };
      i++;
      continue;
    }
    if (code && Object.hasOwn(flags, code)) {
      flush();
      style = { ...style, [flags[code as keyof typeof flags]]: true };
      i++;
      continue;
    }
    if (code === "r") {
      flush();
      style = {};
      i++;
      continue;
    }
    pending += marker;
  }
  flush();
  return out;
}

export function parseColor(value: string) {
  const hex = colors.find(([name]) => name === value)?.[1] ?? value;
  if (!/^#[0-9a-f]{6}$/i.test(hex))
    throw new Error("Enter a six-digit HEX color or a Minecraft color name.");
  return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
}

export function nearestColor(value: string) {
  const rgb = parseColor(value);
  return colors.reduce((closest, candidate) => {
    const distance = (hex: string) =>
      parseColor(hex).reduce(
        (total, channel, i) => total + (channel - rgb[i]) ** 2,
        0,
      );
    return distance(candidate[1]) < distance(closest[1]) ? candidate : closest;
  });
}

export function gradient(text: string, stops: string[]): Segment[] {
  if (text.length > 4000)
    throw new Error("Gradient input is limited to 4,000 characters.");
  if (stops.length < 2) throw new Error("Add at least two gradient colors.");
  const channels = stops.map(parseColor);
  const glyphs = Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text),
    (part) => part.segment,
  );
  return glyphs.map((glyph, index) => {
    const position =
      (index / Math.max(1, glyphs.length - 1)) * (channels.length - 1);
    const lower = Math.min(Math.floor(position), channels.length - 2);
    const fraction = position - lower;
    const color =
      "#" +
      channels[lower]
        .map((start, channel) =>
          Math.round(start + (channels[lower + 1][channel] - start) * fraction)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    return { text: glyph, color };
  });
}

export function legacyText(
  segments: Segment[],
  marker: "&" | "§",
  rgb = false,
) {
  let current = "";
  return segments
    .map(({ text, color, ...style }) => {
      let prefix = "";
      if (color?.startsWith("#") && rgb)
        prefix =
          marker +
          "x" +
          Array.from(color.slice(1), (digit) => marker + digit).join("");
      else if (color)
        prefix = marker + colors.indexOf(nearestColor(color)).toString(16);
      for (const [code, flag] of Object.entries(flags))
        if (style[flag]) prefix += marker + code;
      if (current === prefix) return text;
      const reset = current && (!color || !prefix) ? marker + "r" : "";
      current = prefix;
      return reset + prefix + text;
    })
    .join("");
}

export function miniMessage(segments: Segment[]) {
  return segments
    .map(({ text, color, ...style }) => {
      const tags = [
        ...(color ? [color] : []),
        ...Object.values(flags).filter((flag) => style[flag]),
      ];
      return (
        tags.map((tag) => `<${tag}>`).join("") +
        text.replace(/[\\<]/g, "\\$&") +
        tags
          .reverse()
          .map((tag) => `</${tag}>`)
          .join("")
      );
    })
    .join("");
}

export function textComponent(segments: Segment[], version: string) {
  if (
    !capabilities(version).hex &&
    segments.some((segment) => segment.color?.startsWith("#"))
  ) {
    throw new Error(
      `HEX colors require Java 1.16 or later. Change the color or select a newer version than ${version}.`,
    );
  }
  return JSON.stringify({ text: "", extra: segments });
}

function itemText(text: string, version: string) {
  const segments = decodeLegacy(text, "&");
  const component = textComponent(segments, version);
  return capabilities(version).inlineText ? component : quote(component);
}

export function target(value: string, version: string) {
  // Restrict generators to bare selectors. Compound selector grammars differ across releases.
  if (/^[a-z0-9_]{1,16}$/i.test(value)) return value;
  if (/^@[par]$/.test(value)) return value;
  if (value === "@s" && atLeast(version, "1.12")) return value;
  throw new Error(
    "Enter a player name or a supported bare player selector (@p, @a, @r, or @s from Java 1.12).",
  );
}

export type Item = {
  item: string;
  count: string;
  target: string;
  metadata: string;
  damage: string;
  name: string;
  lore: string;
  unbreakable: boolean;
  glint: boolean;
  rarity: string;
  enchantments: { id: string; level: string }[];
  unsafe: boolean;
};
export const defaultItem: Item = {
  item: "diamond_sword",
  count: "1",
  target: "@p",
  metadata: "0",
  damage: "0",
  name: "",
  lore: "",
  unbreakable: false,
  glint: false,
  rarity: "",
  enchantments: [],
  unsafe: false,
};
function integer(raw: string, min: number, max: number, label: string) {
  if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max)
    throw new Error(`${label} must be a whole number from ${min} to ${max}.`);
  return Number(raw);
}
function id(value: string) {
  return value.replace(/^minecraft:/, "");
}
export function resolveItem(
  raw: string,
  version: string,
  registry: Registry,
  meta: number,
) {
  const cap = capabilities(version);
  const wanted = id(raw);
  if (cap.flattened) {
    const itemKey = /^\d+$/.test(wanted)
      ? metadata[`${wanted}:${meta}`]
      : wanted;
    return { entry: registry.items.find((row) => row[0] === itemKey), meta: 0 };
  }
  const direct = registry.items.find(
    ([name, , legacyId]) => name === wanted || String(legacyId) === wanted,
  );
  if (direct) return { entry: direct, meta };
  const legacy = Object.entries(metadata).find(
    ([, name]) => name === wanted,
  )?.[0];
  const [legacyId, variant] = legacy?.split(":").map(Number) ?? [];
  return {
    entry: registry.items.find((row) => row[2] === legacyId),
    meta: variant ?? meta,
  };
}

export function generateItem(
  config: Item,
  version: string,
  registry: Registry,
) {
  const cap = capabilities(version);
  const meta = integer(config.metadata, 0, 32767, "Legacy metadata");
  const damage = integer(config.damage, 0, 2147483647, "Damage");
  const { entry, meta: variant } = resolveItem(
    config.item,
    version,
    registry,
    meta,
  );
  if (!entry)
    throw new Error(
      `Item “${config.item}” is absent from the Java ${version} item registry.`,
    );
  if (cap.flattened && meta !== 0 && !/^\d+$/.test(id(config.item)))
    throw new Error(
      "Legacy metadata requires a numeric legacy item ID on Java 1.13 or later.",
    );
  if (!cap.flattened && damage && variant)
    throw new Error(
      "Legacy items use a single value for damage or metadata. Set one value to zero.",
    );
  if (!cap.flattened && damage > 32767)
    throw new Error("Legacy damage cannot exceed 32767.");
  if (config.unbreakable && !atLeast(version, "1.7.10"))
    throw new Error("This release does not support Unbreakable.");
  if (!cap.components && (config.glint || config.rarity))
    throw new Error(
      "Custom rarity and glint override require Java 1.20.5 or later.",
    );
  if (
    config.rarity &&
    !["common", "uncommon", "rare", "epic"].includes(config.rarity)
  )
    throw new Error("Select a supported rarity.");
  const count = integer(
    config.count,
    1,
    cap.flattened ? (entry[3] ?? 1) * 100 : 64,
    "Quantity",
  );
  const recipient = target(config.target, version);
  const lore = config.lore ? config.lore.split(/\r?\n/) : [];
  const components: string[] = [],
    nbt: string[] = [];
  const stored = entry[0] === "enchanted_book";
  const seen = new Set<string>();
  const enchantments = config.enchantments.map((enchant) => {
    const row = registry.enchantments.find(
      (candidate) => candidate[0] === id(enchant.id),
    );
    if (!row)
      throw new Error(
        `Enchantment “${enchant.id}” is unavailable in Java ${version}.`,
      );
    if (seen.has(row[0]))
      throw new Error(`Remove the duplicate ${row[1]} enchantment.`);
    seen.add(row[0]);
    const max = config.unsafe ? (cap.components ? 255 : 32767) : row[3];
    if (!max)
      throw new Error(
        `A vanilla level limit is unavailable for ${row[1]}. Enable unsafe levels to set one explicitly.`,
      );
    return { row, level: integer(enchant.level, 1, max, row[1] + " level") };
  });
  if (cap.components) {
    if (config.name)
      components.push(
        `minecraft:custom_name=${itemText(config.name, version)}`,
      );
    if (lore.length)
      components.push(
        `minecraft:lore=[${lore.map((line) => itemText(line, version)).join(",")}]`,
      );
    if (damage) components.push(`minecraft:damage=${damage}`);
    if (config.glint)
      components.push("minecraft:enchantment_glint_override=true");
    if (config.rarity)
      components.push(`minecraft:rarity=${quote(config.rarity)}`);
    if (config.unbreakable) components.push("minecraft:unbreakable={}");
    if (enchantments.length) {
      const levels =
        "{" +
        enchantments
          .map(({ row, level }) => `${quote("minecraft:" + row[0])}:${level}`)
          .join(",") +
        "}";
      components.push(
        `minecraft:${stored ? "stored_enchantments" : "enchantments"}=${cap.flatEnchantments ? levels : `{levels:${levels}}`}`,
      );
    }
  } else {
    const display: string[] = [];
    const legacy = (line: string) => {
      const segments = decodeLegacy(line, "&");
      if (segments.some((segment) => segment.color?.startsWith("#")))
        throw new Error("HEX colors require Java 1.16 or later.");
      return quote(legacyText(segments, "§"));
    };
    if (config.name)
      display.push(
        "Name:" +
          (cap.flattened
            ? itemText(config.name, version)
            : legacy(config.name)),
      );
    if (lore.length)
      display.push(
        "Lore:[" +
          lore
            .map((line) =>
              atLeast(version, "1.14") ? itemText(line, version) : legacy(line),
            )
            .join(",") +
          "]",
      );
    if (display.length) nbt.push(`display:{${display.join(",")}}`);
    if (cap.flattened && damage) nbt.push(`Damage:${damage}`);
    if (config.unbreakable) nbt.push("Unbreakable:1b");
    if (enchantments.length) {
      nbt.push(
        `${stored ? "StoredEnchantments" : cap.flattened ? "Enchantments" : "ench"}:[${enchantments.map(({ row, level }) => `{id:${cap.flattened ? quote("minecraft:" + row[0]) : row[2] + "s"},lvl:${level}s}`).join(",")}]`,
      );
    }
  }
  const data = components.length
    ? `[${components.join(",")}]`
    : nbt.length
      ? `{${nbt.join(",")}}`
      : "";
  const name = cap.numericIds ? String(entry[2]) : "minecraft:" + entry[0];
  const command = cap.flattened
    ? `/give ${recipient} ${name}${data} ${count}`
    : `/give ${recipient} ${name} ${count} ${damage || variant}${data ? " " + data : ""}`;
  return { command, data: data || (cap.components ? "[]" : "{}"), entry };
}

export function tokenize(command: string) {
  if (command.length > 65_536)
    throw new Error("Command exceeds the 65,536-character parser limit.");
  const tokens: string[] = [];
  const stack: string[] = [];
  let start = -1,
    delimiter = "",
    escaped = false;
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (/\s/.test(ch) && !stack.length && !delimiter) {
      if (start >= 0) tokens.push(command.slice(start, i));
      start = -1;
      continue;
    }
    if (start < 0) start = i;
    if (delimiter) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === delimiter) delimiter = "";
    } else if (ch === '"' || ch === "'") delimiter = ch;
    else if (ch === "[" || ch === "{") {
      if (stack.length >= 80)
        throw new Error("Command exceeds the nesting limit.");
      stack.push(ch === "[" ? "]" : "}");
    } else if (ch === "]" || ch === "}") {
      if (stack.pop() !== ch)
        throw new Error(`Unexpected ${ch} at character ${i + 1}.`);
    }
  }
  if (delimiter || stack.length)
    throw new Error("A quoted string or structure is unfinished.");
  if (start >= 0) tokens.push(command.slice(start));
  return tokens;
}

export function importGive(
  command: string,
  version: string,
  registry: Registry,
) {
  const [verb, recipient, item, count = "1", rawMeta = "0", ...extra] =
    tokenize(command.trim());
  if (verb?.replace(/^\//, "") !== "give" || !recipient || !item)
    throw new Error("Enter a /give command with a target and item.");
  const cap = capabilities(version);
  if (
    !/^(?:minecraft:)?[a-z0-9_]+$/.test(item) ||
    extra.length ||
    (cap.flattened && tokenize(command).length > 4)
  ) {
    throw new Error(
      "Import currently covers plain /give commands. NBT, components and custom namespaces require manual editing.",
    );
  }
  const identifier = id(item);
  const validIdentifier = registry.items.some(
    ([key, , numeric]) =>
      key === identifier ||
      (cap.numericIds &&
        item === identifier &&
        numeric !== null &&
        String(numeric) === identifier),
  );
  if (!validIdentifier)
    throw new Error(`Unknown item “${item}” for Java ${version}.`);
  const meta = cap.flattened ? "0" : rawMeta;
  const resolved = resolveItem(
    item,
    version,
    registry,
    integer(meta, 0, 32767, "Legacy metadata"),
  );
  if (!resolved.entry)
    throw new Error(`Unknown item “${item}” for Java ${version}.`);
  const config = {
    ...defaultItem,
    target: recipient,
    count,
    item,
    metadata: meta,
  };
  generateItem(config, version, registry);
  return config;
}

export function convertGive(
  command: string,
  from: string,
  to: string,
  source: Registry,
  destination: Registry,
) {
  const parsed = importGive(command, from, source);
  if (!capabilities(from).flattened) {
    const meta = Number(parsed.metadata);
    const { entry, meta: variant } = resolveItem(
      parsed.item,
      from,
      source,
      meta,
    );
    const modern = entry && metadata[`${entry[2]}:${variant}`];
    if (!modern && capabilities(to).flattened)
      throw new Error(
        "The legacy item and metadata have no verified mapping. Check whether the value encodes damage.",
      );
    if (capabilities(to).flattened && modern)
      Object.assign(parsed, { item: modern, metadata: "0" });
    else if (entry) parsed.item = entry[0];
  }
  return generateItem(parsed, to, destination).command;
}

export function coordinateSummary(
  x: number,
  y: number,
  z: number,
  x2: number,
  y2: number,
  z2: number,
) {
  if (![x, y, z, x2, y2, z2].every(Number.isSafeInteger))
    throw new Error("Enter whole block coordinates for both positions.");
  const min = [Math.min(x, x2), Math.min(y, y2), Math.min(z, z2)];
  const max = [Math.max(x, x2), Math.max(y, y2), Math.max(z, z2)];
  const volume = max.reduce(
    (total, value, i) => total * (BigInt(value) - BigInt(min[i]) + 1n),
    1n,
  );
  return [
    ["Overworld → Nether", [Math.floor(x / 8), y, Math.floor(z / 8)].join(" ")],
    ["Nether → Overworld", [BigInt(x) * 8n, y, BigInt(z) * 8n].join(" ")],
    ["Chunk", [Math.floor(x / 16), Math.floor(z / 16)].join(" ")],
    ["Region", [Math.floor(x / 512), Math.floor(z / 512)].join(" ")],
    [
      "Relative position",
      [x2 - x, y2 - y, z2 - z]
        .map((value) => (value ? "~" + value : "~"))
        .join(" "),
    ],
    ["Distance", Math.hypot(x2 - x, y2 - y, z2 - z).toFixed(3) + " blocks"],
    ["Bounding box", min.join(" ") + " → " + max.join(" ")],
    ["Selection volume", volume.toString() + " blocks"],
  ];
}
