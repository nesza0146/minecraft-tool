import { decodeLegacy, legacyText, miniMessage, nearestColor } from "./minecraft";

export const motdTargets = {
  velocity: {
    label: "Velocity",
    location: "Replace the top-level motd setting in velocity.toml.",
    extension: "toml",
  },
  java: {
    label: "Vanilla, Paper, Purpur, Spigot, Fabric, Forge & NeoForge",
    location: "Replace the motd setting in server.properties.",
    extension: "properties",
  },
  bungee: {
    label: "BungeeCord & Waterfall",
    location: "Replace the motd setting under the desired listener in config.yml. Keep its indentation.",
    extension: "yml",
  },
} as const;

export type MotdTarget = keyof typeof motdTargets;

export function generateMotd(first: string, second: string, target: MotdTarget) {
  const input = second ? [first, second] : [first];
  if (input.some((line) => /[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(line)))
    throw new Error("Enter each MOTD line separately and remove control characters.");
  if (input.some((line) => line.length > 2048))
    throw new Error("Each MOTD line is limited to 2,048 characters.");

  const lines = input.map((line) =>
    decodeLegacy(line, "&").map((segment) => {
      if (target === "velocity" || !segment.color?.startsWith("#")) return segment;
      return { ...segment, color: nearestColor(segment.color)[0] };
    }),
  );
  if (!lines.some((line) => line.some(({ text }) => text.trim())))
    throw new Error("Enter at least one MOTD line.");

  if (target === "velocity") {
    const value = lines.map(miniMessage).join("\n");
    return { lines, config: `motd = ${JSON.stringify(value)}` };
  }

  const segments = lines.flatMap((line, index) =>
    index ? [{ text: "\n" }, ...line] : line,
  );
  if (target === "bungee") {
    return { lines, config: `motd: ${JSON.stringify(legacyText(segments, "&"))}` };
  }

  const value = legacyText(segments, "§");
  const escaped = value.replace(/[\\\n\u0080-\uFFFF]/g, (character) => {
    if (character === "\\") return "\\\\";
    if (character === "\n") return "\\n";
    return "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0");
  }).replace(/^ +/, (spaces) => "\\ ".repeat(spaces.length));
  return { lines, config: `motd=${escaped}` };
}
