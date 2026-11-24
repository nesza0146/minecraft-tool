import { capabilities, target } from "./minecraft";

export const dyes = [
  ["white", "#f9fffe"],
  ["orange", "#f9801d"],
  ["magenta", "#c74ebd"],
  ["light_blue", "#3ab3da"],
  ["yellow", "#fed83d"],
  ["lime", "#80c71f"],
  ["pink", "#f38baa"],
  ["gray", "#474f52"],
  ["light_gray", "#9d9d97"],
  ["cyan", "#169c9c"],
  ["purple", "#8932b8"],
  ["blue", "#3c44aa"],
  ["brown", "#835432"],
  ["green", "#5e7c16"],
  ["red", "#b02e26"],
  ["black", "#1d1d21"],
] as const;
export const patterns = [
  ["square_bottom_left", "bl"],
  ["square_bottom_right", "br"],
  ["square_top_left", "tl"],
  ["square_top_right", "tr"],
  ["stripe_bottom", "bs"],
  ["stripe_top", "ts"],
  ["stripe_left", "ls"],
  ["stripe_right", "rs"],
  ["stripe_center", "cs"],
  ["stripe_middle", "ms"],
  ["stripe_downright", "drs"],
  ["stripe_downleft", "dls"],
  ["small_stripes", "ss"],
  ["cross", "cr"],
  ["straight_cross", "sc"],
  ["triangle_bottom", "bt"],
  ["triangle_top", "tt"],
  ["triangles_bottom", "bts"],
  ["triangles_top", "tts"],
  ["diagonal_left", "ld"],
  ["diagonal_up_right", "rud"],
  ["diagonal_up_left", "lud"],
  ["diagonal_right", "rd"],
  ["circle", "mc"],
  ["rhombus", "mr"],
  ["half_vertical", "vh"],
  ["half_horizontal", "hh"],
  ["half_vertical_right", "vhr"],
  ["half_horizontal_bottom", "hhb"],
  ["border", "bo"],
  ["curly_border", "cbo"],
  ["gradient", "gra"],
  ["gradient_up", "gru"],
  ["bricks", "bri"],
  ["globe", "glb", "1.14"],
  ["creeper", "cre"],
  ["skull", "sku"],
  ["flower", "flo"],
  ["mojang", "moj"],
  ["piglin", "pig", "1.16"],
  ["flow", "flw", "1.21"],
  ["guster", "gus", "1.21"],
] as const;

export type Layer = { pattern: string; dye: string; visible: boolean };
export type Banner = { base: string; target: string; layers: Layer[] };
export const defaultBanner: Banner = {
  base: "black",
  target: "@p",
  layers: [],
};
export function bannerCommand(
  config: Banner,
  version: string,
  available: string[],
) {
  const cap = capabilities(version);
  if (!cap.banners) throw new Error("Banners were introduced in Java 1.8.");
  const base = dyes.findIndex(([name]) => name === config.base);
  if (base < 0) throw new Error("Select a valid base dye.");
  const recipient = target(config.target, version);
  const layers = config.layers
    .filter((layer) => layer.visible)
    .map((layer) => {
      const pattern = patterns.find(([key]) => key === layer.pattern);
      const dye = dyes.findIndex(([key]) => key === layer.dye);
      if (!pattern || !available.includes(layer.pattern) || dye < 0)
        throw new Error(
          `The ${layer.pattern} layer has an unsupported pattern or dye for Java ${version}.`,
        );
      return { pattern, dye, color: layer.dye };
    });
  if (cap.components) {
    const data = layers
      .map(
        ({ pattern, color }) =>
          `{pattern:"minecraft:${pattern[0]}",color:"${color}"}`,
      )
      .join(",");
    return `/give ${recipient} minecraft:${config.base}_banner${data ? `[minecraft:banner_patterns=[${data}]]` : ""} 1`;
  }
  const legacyColors = !cap.flattened;
  const data = layers
    .map(
      ({ pattern, dye }) =>
        `{Pattern:"${pattern[1]}",Color:${legacyColors ? 15 - dye : dye}}`,
    )
    .join(",");
  const nbt = data ? `{BlockEntityTag:{Patterns:[${data}]}}` : "";
  return cap.flattened
    ? `/give ${recipient} minecraft:${config.base}_banner${nbt} 1`
    : `/give ${recipient} minecraft:banner 1 ${15 - base}${nbt ? " " + nbt : ""}`;
}
