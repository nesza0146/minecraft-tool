import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Box,
  CopyPlus,
  Download,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import masks from "./banner-masks.json";
import { MinecraftTexture, textureKey } from "./textures";
import {
  bannerCommand,
  defaultBanner,
  dyes,
  patterns,
  type Banner,
} from "./banner";
import {
  atLeast,
  capabilities,
  colors,
  convertGive,
  coordinateSummary,
  decodeLegacy,
  defaultItem,
  generateItem,
  gradient,
  importGive,
  legacyText,
  loadRegistry,
  miniMessage,
  nearestColor,
  parseColor,
  releases,
  textComponent,
  target,
  type Item,
  type Registry,
  type Segment,
} from "./minecraft";
import {
  CheckField,
  evaluate,
  Field,
  Output,
  Panel,
  Status,
  str,
  TextField,
  type Result,
} from "./ui";
import { type State, type Tool } from "./workspace";
import { generateMotd, motdTargets, type MotdTarget } from "./motd";

export type EditorProps = {
  tool: Tool;
  state: State;
  update: (patch: State) => void;
  version: string;
  registry: Registry | null;
  registryError: string;
};
const label = (value: string) => value.replaceAll("_", " ");
type Palette = readonly (readonly [string, string])[];

function ColorSwatch({ hex }: { hex: string }) {
  return <span className="color-swatch" style={{ backgroundColor: hex }} aria-hidden="true" />;
}

function ColorPalette({ title, palette, value, change }: {
  title: string;
  palette: Palette;
  value: string;
  change: (value: string) => void;
}) {
  const selected = palette.find(([name]) => name === value);
  return (
    <fieldset className="color-palette">
      <legend>{title}</legend>
      <div className="color-palette-grid">
        {palette.map(([name, hex]) => (
          <button
            key={name}
            type="button"
            aria-label={label(name)}
            aria-pressed={name === value}
            title={label(name)}
            onClick={() => change(name)}
          >
            <ColorSwatch hex={hex} />
          </button>
        ))}
      </div>
      {selected && <span className="color-selection">{label(selected[0])} · {selected[1].toUpperCase()}</span>}
    </fieldset>
  );
}

function toHex(value: string) {
  const hex = value.trim().replace(/^#/, "");
  return /^[a-f0-9]{6}$/i.test(hex) ? "#" + hex.toLowerCase() : "";
}

function HexColor({ title, value, change }: {
  title: string;
  value: string;
  change: (value: string) => void;
}) {
  const [draft, setDraft] = useState<{ forValue: string; text: string }>();
  const hex = toHex(value) || colors.find(([name]) => name === value)?.[1];
  const pending = draft?.forValue === value ? draft.text : undefined;
  function choose(hex: string) {
    setDraft(undefined);
    change(hex);
  }
  return (
    <div className="hex-color">
      <Field label={title}>
        <input
          type="color"
          value={hex ?? "#ffffff"}
          onChange={(e) => choose(e.target.value)}
        />
      </Field>
      <Field label={title + " HEX"}>
        <input
          value={pending ?? (toHex(value) ? hex : "")}
          placeholder="#RRGGBB"
          spellCheck={false}
          aria-invalid={Boolean(pending)}
          onBlur={() => setDraft(undefined)}
          onChange={(e) => {
            const next = toHex(e.target.value);
            if (next) choose(next);
            else setDraft({ forValue: value, text: e.target.value });
          }}
        />
      </Field>
      {pending && <p className="note">Enter six HEX digits, for example #55FF55.</p>}
    </div>
  );
}

function PreviewText({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((segment, i) => (
        <span
          key={i}
          style={{
            color:
              colors.find(([name]) => name === segment.color)?.[1] ??
              segment.color,
            fontWeight: segment.bold ? 700 : undefined,
            fontStyle: segment.italic ? "italic" : undefined,
            textDecoration: [
              segment.underlined ? "underline" : "",
              segment.strikethrough ? "line-through" : "",
            ].join(" "),
          }}
        >
          {segment.text}
        </span>
      ))}
    </>
  );
}
function registryPending(registryError: string) {
  return { error: registryError || "Loading the selected Java registry…" };
}

function EditorColumns({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState(0);
  return (
    <div>
      <div className="compact-editor-nav" role="group" aria-label="Editor pane">
        {["Properties", "Preview", "Output"].map((title, index) => (
          <button
            key={title}
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
          >
            {title}
          </button>
        ))}
      </div>
      <div className={`editor-grid editor-pane-${selected + 1}`}>
        {children}
      </div>
    </div>
  );
}

function ItemEditor({
  state,
  update,
  version,
  registry,
  registryError,
}: EditorProps) {
  const [format, setFormat] = useState("command");
  const [source, setSource] = useState("");
  const [problem, setProblem] = useState("");
  const config = { ...defaultItem, ...state } as Item;
  const cap = capabilities(version);
  const generated = registry
    ? evaluate(() => {
        const item = generateItem(config, version, registry);
        if (format === "data") return item.data;
        if (format === "json") return JSON.stringify(config, null, 2);
        return item.command;
      })
    : registryPending(registryError);
  const matches = (registry?.items ?? [])
    .filter(([id, name]) =>
      (id + " " + name)
        .toLowerCase()
        .includes(config.item.toLowerCase().replace(/^minecraft:/, "")),
    )
    .slice(0, 80);
  const change = (key: keyof Item) => (value: string | boolean) =>
    update({ [key]: value });
  const enchantments = config.enchantments;
  return (
    <EditorColumns>
      <Panel title="Item properties">
        <Field label="Item identifier">
          <input
            value={config.item}
            list="items"
            onChange={(e) => change("item")(e.target.value)}
            autoComplete="off"
          />
        </Field>
        <div className="item-texture-results" aria-label="Item suggestions">
          {matches.slice(0, 8).map(([id, name]) => (
            <button type="button" key={id} aria-pressed={config.item === id} onClick={() => change("item")(id)}>
              <MinecraftTexture id={textureKey(id, version, registry)} version={version} size={22} />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <datalist id="items">
          {matches.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </datalist>
        <div className="split">
          <TextField
            label="Target player"
            value={config.target}
            change={change("target")}
          />
          <TextField
            label="Quantity"
            type="number"
            value={config.count}
            change={change("count")}
          />
        </div>
        <TextField
          label="Custom display name"
          value={config.name}
          change={change("name")}
        />
        <TextField
          label="Lore (one line per entry)"
          value={config.lore}
          change={change("lore")}
          multiline
        />
        {!cap.flattened && (
          <TextField
            label="Legacy metadata"
            type="number"
            value={config.metadata}
            change={change("metadata")}
          />
        )}
        <TextField
          label="Item damage"
          type="number"
          value={config.damage}
          change={change("damage")}
        />
        <CheckField
          label="Unbreakable item"
          checked={config.unbreakable}
          change={change("unbreakable")}
        />
        {cap.components && (
          <>
            <CheckField
              label="Force enchantment glint"
              checked={config.glint}
              change={change("glint")}
            />
            <Field label="Item rarity">
              <select
                value={config.rarity}
                onChange={(e) => change("rarity")(e.target.value)}
              >
                <option value="">Default rarity</option>
                {["common", "uncommon", "rare", "epic"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </Field>
          </>
        )}
        <details>
          <summary>Import plain /give command</summary>
          <TextField
            label="Minecraft command"
            value={source}
            change={setSource}
            multiline
          />
          <button
            disabled={!registry}
            onClick={() => {
              if (!registry) return;
              try {
                update(importGive(source, version, registry));
                setProblem("Command imported.");
              } catch (error) {
                setProblem(String(error));
              }
            }}
          >
            Import Minecraft command
          </button>
          <p role="status">{problem}</p>
        </details>
      </Panel>
      <div className="editor-middle">
        <Panel title="Tooltip preview">
          <div className="preview">
            <div
              className={
                "slot " +
                (config.glint || enchantments.length ? "enchanted" : "")
              }
            >
              <MinecraftTexture id={textureKey(config.item, version, registry, Number(config.metadata))} version={version} size={34} decorative={false} />
              <span>{config.count}</span>
            </div>
            <div className="tooltip">
              <strong>
                <PreviewText
                  segments={decodeLegacy(
                    config.name || label(config.item),
                    "&",
                  )}
                />
              </strong>
              {enchantments.map((enchant, i) => (
                <div key={i} className="enchant-line">
                  {label(enchant.id)} {enchant.level}
                </div>
              ))}
              {config.lore && (
                <div className="lore">
                  <PreviewText segments={decodeLegacy(config.lore, "&")} />
                </div>
              )}
              {config.unbreakable && (
                <div className="unbreakable">Unbreakable</div>
              )}
              <small>{config.item}</small>
            </div>
          </div>
          <p className="note">
            Item artwork uses locally bundled Minecraft textures. Unsupported textures are marked with a dash.
          </p>
        </Panel>
        <Panel title="Enchantments">
          <CheckField
            label="Allow unsafe enchantment levels"
            checked={config.unsafe}
            change={(value) => update({ unsafe: value })}
          />
          {enchantments.map((enchant, i) => (
            <div className="enchant" key={i}>
              <Field label={"Enchantment " + (i + 1)}>
                <select
                  value={enchant.id}
                  onChange={(e) =>
                    update({
                      enchantments: enchantments.map((entry, index) =>
                        index === i ? { ...entry, id: e.target.value } : entry,
                      ),
                    })
                  }
                >
                  {!registry?.enchantments.some(
                    (row) => row[0] === enchant.id,
                  ) && (
                    <option value={enchant.id}>
                      {enchant.id} · unavailable
                    </option>
                  )}
                  {registry?.enchantments.map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
              <TextField
                label="Level"
                type="number"
                value={enchant.level}
                change={(value) =>
                  update({
                    enchantments: enchantments.map((entry, index) =>
                      index === i ? { ...entry, level: value } : entry,
                    ),
                  })
                }
              />
              <button
                className="icon"
                aria-label={`Remove enchantment ${i + 1}`}
                title="Remove enchantment"
                onClick={() =>
                  update({
                    enchantments: enchantments.filter(
                      (_, index) => index !== i,
                    ),
                  })
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <button
            disabled={
              !registry?.enchantments.length || enchantments.length >= 64
            }
            onClick={() =>
              update({
                enchantments: [
                  ...enchantments,
                  {
                    id:
                      registry?.enchantments.find(
                        ([key]) => !enchantments.some((e) => e.id === key),
                      )?.[0] ?? "",
                    level: "1",
                  },
                ],
              })
            }
          >
            <Plus size={16} /> Add enchantment
          </button>
          <p className="note">
            Registry and level checks run locally. Item applicability and
            enchantment conflicts require in-game review.
          </p>
        </Panel>
      </div>
      <div className="editor-right">
        <Panel title="Output settings">
          <Field label="Output format">
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="command">Vanilla /give</option>
              <option value="data">
                {cap.components ? "Item components" : "Item SNBT"}
              </option>
              <option value="json">Editor configuration JSON</option>
            </select>
          </Field>
        </Panel>
        <Output
          result={generated}
          canDownload={format !== "command" || atLeast(version, "1.12")}
          name={format === "command" ? "command" : "item data"}
          extension={
            format === "command"
              ? "mcfunction"
              : format === "json"
                ? "json"
                : "txt"
          }
        />
      </div>
    </EditorColumns>
  );
}

const bannerMasks: Record<string, string> = masks;

function BannerPatternThumbnail({ pattern, base, dye }: {
  pattern: string;
  base: string;
  dye: string;
}) {
  const mask = bannerMasks[pattern];
  return (
    <span className="pattern-thumbnail" aria-hidden="true" style={{ backgroundColor: base === dye ? (base === "#f9fffe" ? "#1d1d21" : "#f9fffe") : base }}>
      {mask && <span className="pattern-mask" style={{
        backgroundColor: dye,
        maskImage: `url(${mask})`,
      }} />}
    </span>
  );
}

function BannerPatternPicker({ title, value, available, base, dye, change }: {
  title: string;
  value: string;
  available: string[];
  base: string;
  dye: string;
  change: (pattern: string) => void;
}) {
  const [query, setQuery] = useState("");
  const filtered = available.filter((pattern) =>
    label(pattern).includes(query.trim().toLowerCase().replaceAll("_", " ")),
  );
  return (
    <details className="pattern-picker">
      <summary>
        <BannerPatternThumbnail pattern={value} base={base} dye={dye} />
        <span><strong>{title}</strong><small>{label(value)}{!available.includes(value) && " · unavailable"}</small></span>
      </summary>
      <TextField label={`Search ${title.toLowerCase()}s`} value={query} change={setQuery} />
      <div className="pattern-grid" role="group" aria-label={title}>
        {filtered.map((pattern) => (
          <button type="button" key={pattern} aria-pressed={value === pattern}
            aria-label={label(pattern)} title={label(pattern)}
            onClick={() => change(pattern)}>
            <BannerPatternThumbnail pattern={pattern} base={base} dye={dye} />
            <span>{label(pattern)}</span>
          </button>
        ))}
      </div>
      {!filtered.length && <p className="note">No matching patterns for this version.</p>}
    </details>
  );
}

function BannerEditor({ state, update, version, registry }: EditorProps) {
  const config = { ...defaultBanner, ...state } as Banner;
  const [pattern, setPattern] = useState("stripe_bottom");
  const [zoom, setZoom] = useState("1");
  const [exportStatus, setExportStatus] = useState("");
  const [exporting, setExporting] = useState(false);
  async function exportBanner() {
    if (exporting) return;
    setExporting(true);
    try {
      const canvas = document.createElement("canvas");
      const tile = document.createElement("canvas");
      canvas.width = tile.width = 20;
      canvas.height = tile.height = 40;
      const context = canvas.getContext("2d"),
        maskContext = tile.getContext("2d");
      if (!context || !maskContext)
        throw new Error("Canvas is unavailable in this browser.");
      context.fillStyle = dyeColor(config.base);
      context.fillRect(0, 0, 20, 40);
      for (const layer of shown) {
        const source = (masks as Record<string, string>)[layer.pattern];
        if (!source)
          throw new Error(`No preview mask is available for ${layer.pattern}.`);
        const image = new Image();
        image.src = source;
        await image.decode();
        maskContext.clearRect(0, 0, 20, 40);
        maskContext.globalCompositeOperation = "source-over";
        maskContext.drawImage(image, 0, 0);
        maskContext.globalCompositeOperation = "source-in";
        maskContext.fillStyle = dyeColor(layer.dye);
        maskContext.fillRect(0, 0, 20, 40);
        context.drawImage(tile, 0, 0);
      }
      const enlarged = document.createElement("canvas");
      enlarged.width = 200;
      enlarged.height = 400;
      const drawing = enlarged.getContext("2d");
      if (!drawing) throw new Error("Canvas is unavailable in this browser.");
      drawing.imageSmoothingEnabled = false;
      drawing.drawImage(canvas, 0, 0, 200, 400);
      const anchor = document.createElement("a");
      anchor.href = enlarged.toDataURL("image/png");
      anchor.download = "craftsyntax-banner.png";
      anchor.click();
      setExportStatus("Banner PNG downloaded.");
    } catch (error) {
      setExportStatus(
        error instanceof Error
          ? error.message
          : "The banner image could not be exported.",
      );
    } finally {
      setExporting(false);
    }
  }
  const available = patterns
    .filter(([id, , boundary]) =>
      atLeast(version, boundary ?? "1.8") &&
      Object.hasOwn(bannerMasks, id) &&
      (!registry?.banners.length || registry.banners.some((row) => row[0] === id)),
    )
    .map(([id]) => id as string);
  const shown = config.layers.filter((layer) => layer.visible);
  const result = evaluate(() => bannerCommand(config, version, available));
  const replace = (i: number, patch: Partial<Banner["layers"][number]>) =>
    update({
      layers: config.layers.map((layer, index) =>
        i === index ? { ...layer, ...patch } : layer,
      ),
    });
  function move(from: number, to: number) {
    if (
      to < 0 ||
      to >= config.layers.length ||
      from < 0 ||
      from >= config.layers.length ||
      from === to
    )
      return;
    const layers = [...config.layers];
    layers.splice(to, 0, ...layers.splice(from, 1));
    update({ layers });
  }
  const dyeColor = (dye: string) =>
    dyes.find(([key]) => key === dye)?.[1] ?? "#ffffff";
  return (
    <EditorColumns>
      <Panel title="Banner layers">
        <ColorPalette title="Base dye" palette={dyes} value={config.base} change={(base) => update({ base })} />
        <p className="note">Minecraft banners use the 16 in-game dyes.</p>
        <TextField
          label="Target player"
          value={config.target}
          change={(value) => update({ target: value })}
        />
        <BannerPatternPicker title="New banner pattern" value={pattern}
          available={available} base={dyeColor(config.base)} dye={dyeColor("lime")}
          change={setPattern} />
        <div className="actions">
          <button
            disabled={
              !available.includes(pattern) || config.layers.length >= 32
            }
            onClick={() =>
              update({
                layers: [
                  ...config.layers,
                  { pattern, dye: "lime", visible: true },
                ],
              })
            }
          >
            <Plus size={15} /> Add banner layer
          </button>
          <button
            disabled={!available.length}
            onClick={() =>
              update({
                base: dyes[Math.floor(Math.random() * dyes.length)][0],
                layers: Array.from({ length: 4 }, () => ({
                  pattern:
                    available[Math.floor(Math.random() * available.length)],
                  dye: dyes[Math.floor(Math.random() * dyes.length)][0],
                  visible: true,
                })),
              })
            }
          >
            <Sparkles size={15} /> Randomize banner
          </button>
        </div>
        {config.layers.map((layer, i) => (
          <fieldset
            key={i}
            className="layer"
            draggable
            onDragStart={(e) =>
              e.dataTransfer.setData("text/craftsyntax-layer", String(i))
            }
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const source = e.dataTransfer.getData("text/craftsyntax-layer");
              if (/^\d+$/.test(source)) move(Number(source), i);
            }}
          >
            <legend>Layer {i + 1}</legend>
            <BannerPatternPicker title={`Layer ${i + 1} pattern`} value={layer.pattern}
              available={available} base={dyeColor(config.base)} dye={dyeColor(layer.dye)}
              change={(pattern) => replace(i, { pattern })} />
            <ColorPalette title={`Layer ${i + 1} dye`} palette={dyes} value={layer.dye} change={(dye) => replace(i, { dye })} />
            <CheckField
              label="Show banner layer"
              checked={layer.visible}
              change={(visible) => replace(i, { visible })}
            />
            <div className="actions">
              <button
                className="icon"
                aria-label={`Move layer ${i + 1} up`}
                title="Move layer up"
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                className="icon"
                aria-label={`Move layer ${i + 1} down`}
                title="Move layer down"
                disabled={i === config.layers.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                className="icon"
                aria-label={`Duplicate layer ${i + 1}`}
                title="Duplicate layer"
                disabled={config.layers.length >= 32}
                onClick={() =>
                  update({
                    layers: [
                      ...config.layers.slice(0, i + 1),
                      { ...layer },
                      ...config.layers.slice(i + 1),
                    ],
                  })
                }
              >
                <CopyPlus size={16} />
              </button>
              <button
                className="icon"
                aria-label={`Remove banner layer ${i + 1}`}
                title="Remove banner layer"
                onClick={() =>
                  update({ layers: config.layers.filter((_, j) => i !== j) })
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          </fieldset>
        ))}
      </Panel>
      <Panel title="Banner preview">
        <div className="preview banner-preview">
          <div
            className="banner-cloth"
            style={
              {
                backgroundColor: dyeColor(config.base),
                "--zoom": zoom,
              } as CSSProperties
            }
          >
            {shown.map((layer, i) => (
              <div
                key={i}
                style={{
                  backgroundColor: dyeColor(layer.dye),
                  maskImage: `url(${(masks as Record<string, string>)[layer.pattern]})`,
                }}
              />
            ))}
          </div>
        </div>
        <Field label="Preview zoom">
          <select value={zoom} onChange={(e) => setZoom(e.target.value)}>
            <option value=".75">75%</option>
            <option value="1">100%</option>
            <option value="1.25">125%</option>
          </select>
        </Field>
        <button onClick={exportBanner} disabled={exporting}>
          <Download size={15} />{" "}
          {exporting ? "Rendering banner…" : "Download banner PNG"}
        </button>
        <p className="note" role="status">
          {exportStatus}
        </p>
        <p className="note">
          <MinecraftTexture id="white_wool" version={version} size={16} /> {shown.length} visible layers. Survival banner
          crafting normally allows up to six layers.
        </p>
      </Panel>
      <Output result={result} canDownload={atLeast(version, "1.12")} />
    </EditorColumns>
  );
}

function MotdEditor({ state, update }: EditorProps) {
  const selected = str(state, "serverType", "velocity");
  const serverType = Object.hasOwn(motdTargets, selected)
    ? selected as MotdTarget
    : "velocity";
  const firstLine = str(state, "firstLine", "&a&lMinecraft Server");
  const secondLine = str(state, "secondLine", "&7Welcome to the server!");
  const format = motdTargets[serverType];
  let preview: Segment[][] = [];
  const result = evaluate(() => {
    const motd = generateMotd(firstLine, secondLine, serverType);
    preview = motd.lines;
    return motd.config;
  });

  return (
    <EditorColumns>
      <Panel title="Server message">
        <Field label="Server software">
          <select
            value={serverType}
            onChange={(event) => update({ serverType: event.target.value })}
          >
            {Object.entries(motdTargets).map(([id, target]) => (
              <option key={id} value={id}>{target.label}</option>
            ))}
          </select>
        </Field>
        <TextField label="First line" value={firstLine} change={(value) => update({ firstLine: value })} />
        <TextField label="Second line (optional)" value={secondLine} change={(value) => update({ secondLine: value })} />
        <p className="note">
          Use <code>&amp;a</code> for green, <code>&amp;l</code> for bold and <code>&amp;r</code> to reset.
          HEX codes such as <code>&amp;#39d353</code> keep their color in Velocity and use the nearest Minecraft color in the legacy formats.
        </p>
      </Panel>
      <Panel title="Server list preview">
        <div className="preview text-preview motd-preview">
          <strong>Minecraft Server</strong>
          {preview.map((segments, index) => (
            <div key={index}><PreviewText segments={segments} /></div>
          ))}
        </div>
      </Panel>
      <Output
        result={result}
        name="MOTD setting"
        extension={format.extension}
        description={format.location}
      />
    </EditorColumns>
  );
}

function TextEditor({ state, update, tool, version }: EditorProps) {
  const text = str(state, "text", "Hello, Minecraft!");
  const input = str(state, "input", "plain");
  const out = str(state, "output", "mini");
  const stops = Array.isArray(state.stops)
    ? (state.stops as string[])
    : ["#39d353", "#a3e6ad"];
  const recipient = str(state, "target", "@p");
  const operation = str(state, "operation", "title");
  const rendered = useMemo(() => {
    let segments: Segment[] = [];
    const problem = evaluate(() => {
      if (text.length > 12_000)
        throw new Error("Text is limited to 12,000 characters.");
      segments =
        input === "gradient"
          ? gradient(text, stops)
          : input === "&" || input === "§"
            ? decodeLegacy(text, input)
            : [{ text }];
      const color = str(state, "color");
      segments = segments.map((segment) => ({
        ...segment,
        ...(color && !segment.color ? { color } : {}),
        ...(state.bold ? { bold: true } : {}),
        ...(state.italic ? { italic: true } : {}),
        ...(state.underlined ? { underlined: true } : {}),
        ...(state.strikethrough ? { strikethrough: true } : {}),
        ...(state.obfuscated ? { obfuscated: true } : {}),
      }));
      return "";
    });
    return { segments, error: problem.error };
  }, [text, input, state, stops]);
  const segments = rendered.segments;
  const color = str(state, "color");
  const legacyOutput = tool === "text" && (out === "&" || out === "§");
  const plainOutput = tool === "text" && out === "plain";
  const supportsHex = (tool === "text" && out !== "vanilla") || capabilities(version).hex;
  const previewSegments = plainOutput
    ? [{ text: segments.map((segment) => segment.text).join("") }]
    : legacyOutput
      ? segments.map((segment) => segment.color?.startsWith("#")
        ? { ...segment, color: nearestColor(segment.color)[0] }
        : segment)
      : segments;
  const result = rendered.error
    ? { error: rendered.error }
    : evaluate(() => {
        if (tool === "tellraw")
          return `/tellraw ${target(recipient, version)} ${textComponent(segments, version)}`;
        if (tool === "title") {
          if (!capabilities(version).title)
            throw new Error("/title was introduced in Java 1.8.");
          if (operation === "actionbar" && !capabilities(version).actionBar)
            throw new Error(
              "Title action bar messages require Java 1.11 or later.",
            );
          return `/title ${target(recipient, version)} ${operation} ${textComponent(segments, version)}`;
        }
        if (out === "mini") return miniMessage(segments);
        if (out === "vanilla") return textComponent(segments, version);
        if (out === "&" || out === "§" || out === "rgb")
          return legacyText(segments, out === "§" ? "§" : "&", out === "rgb");
        return segments.map((segment) => segment.text).join("");
      });
  return (
    <EditorColumns>
      <Panel title="Text formatting">
        <Field label="Color mode">
          <select
            value={input}
            onChange={(e) => update({ input: e.target.value })}
          >
            <option value="plain">Single color</option>
            <option value="&">Import text with &amp; codes</option>
            <option value="§">Import text with § codes</option>
            <option value="gradient">Multicolor gradient</option>
          </select>
        </Field>
        <TextField
          label="Message text"
          value={text}
          change={(value) => update({ text: value })}
          multiline
        />
        <p className="note">{Array.from(text).length} characters</p>
        {tool !== "text" && (
          <TextField
            label="Target player"
            value={recipient}
            change={(value) => update({ target: value })}
          />
        )}
        {tool === "title" && (
          <Field label="Title placement">
            <select
              value={operation}
              onChange={(e) => update({ operation: e.target.value })}
            >
              <option value="title">Title</option>
              <option value="subtitle">Subtitle</option>
              <option value="actionbar">Action bar</option>
            </select>
          </Field>
        )}
        <div className="format-buttons">
          {(
            [
              "bold",
              "italic",
              "underlined",
              "strikethrough",
              "obfuscated",
            ] as const
          ).map((flag) => (
            <button
              key={flag}
              aria-pressed={Boolean(state[flag])}
              onClick={() => update({ [flag]: !state[flag] })}
            >
              {flag[0].toUpperCase() + flag.slice(1)}
            </button>
          ))}
        </div>
        {input !== "gradient" && (
          <>
            <ColorPalette title="Text color" palette={colors} value={color} change={(color) => update({ color })} />
            <button type="button" disabled={!color} onClick={() => update({ color: "" })}>
              Clear text color
            </button>
            {supportsHex ? (
              <HexColor title="Custom color" value={color} change={(color) => update({ color })} />
            ) : (
              <p className="note">Custom HEX colors require Java 1.16 or later for vanilla output.</p>
            )}
          </>
        )}
        {input === "gradient" && (
          <div className="stops">
            <p className="note">{supportsHex
              ? "Pick a start and end color to blend across your message."
              : "Vanilla gradients require Java 1.16 or later."}</p>
            {stops.map((stop, i) => (
              <div className="actions" key={i}>
                <HexColor
                  title={`Gradient color ${i + 1}`}
                  value={stop}
                  change={(hex) => update({ stops: stops.map((value, j) => j === i ? hex : value) })}
                />
                <button
                  className="icon"
                  disabled={stops.length <= 2}
                  aria-label={`Remove gradient color ${i + 1}`}
                  title="Remove gradient color"
                  onClick={() =>
                    update({ stops: stops.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <div className="actions">
              <button
                disabled={stops.length >= 12}
                onClick={() => update({ stops: [...stops, "#ffffff"] })}
              >
                <Plus size={15} /> Add gradient color
              </button>
              <button onClick={() => update({ stops: [...stops].reverse() })}>
                Reverse gradient
              </button>
            </div>
          </div>
        )}
      </Panel>
      <Panel title="Message preview">
        <div
          className={
            "preview text-preview " + (tool === "title" ? "title-preview" : "")
          }
        >
          <PreviewText segments={previewSegments} />
        </div>
        {Boolean(state.obfuscated) && (
          <p className="note">
            Obfuscation is encoded in output. The preview keeps the message
            readable.
          </p>
        )}
        {tool === "text" && (
          <Field label="Output format">
            <select
              value={out}
              onChange={(e) => update({ output: e.target.value })}
            >
              <option value="mini">Adventure MiniMessage</option>
              <option value="vanilla">Vanilla text component</option>
              <option value="&">Legacy ampersand</option>
              <option value="§">Legacy section sign</option>
              <option value="rgb">BungeeCord RGB</option>
              <option value="plain">Plain text</option>
            </select>
          </Field>
        )}
        {tool === "text" &&
          legacyOutput &&
          segments.some((segment) => segment.color?.startsWith("#")) && (
            <p className="note">
              Legacy output replaces HEX colors with their nearest Minecraft
              colors.
            </p>
          )}
      </Panel>
      <Output
        result={result}
        canDownload={tool === "text" || atLeast(version, "1.12")}
        name={tool === "text" ? "formatted text" : "command"}
        extension={
          tool === "text" ? (out === "vanilla" ? "json" : "txt") : "mcfunction"
        }
      />
    </EditorColumns>
  );
}

function CommandEditor({
  state,
  update,
  version,
  tool,
  registry,
  registryError,
}: EditorProps) {
  const command = str(state, "command");
  const from = str(state, "from", "1.12.2");
  const [result, setResult] = useState<{ key: string; output: Result } | null>(
    null,
  );
  const [working, setWorking] = useState(false);
  const key = JSON.stringify([command, version, from]);
  async function run() {
    if (!registry || working) return;
    setWorking(true);
    try {
      if (tool === "validator") {
        importGive(command, version, registry);
        setResult({
          key,
          output: {
            value:
              "Plain /give passed the supported static checks. Minecraft server execution has not been tested.",
          },
        });
      } else {
        const source = await loadRegistry(from);
        setResult({
          key,
          output: {
            value: convertGive(command, from, version, source, registry),
          },
        });
      }
    } catch (error) {
      setResult({
        key,
        output: {
          error:
            error instanceof Error
              ? error.message
              : "Command processing failed.",
        },
      });
    } finally {
      setWorking(false);
    }
  }
  return (
    <div className="utility-grid">
      <Panel title="Source command">
        <p className="note">
          This tool covers plain /give commands. Commands containing NBT, item
          components or compound selectors need manual review.
        </p>
        {tool === "converter" && (
          <Field label="Source Java version">
            <select
              value={from}
              onChange={(e) => update({ from: e.target.value })}
            >
              {releases.versions.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </Field>
        )}
        <TextField
          label="Minecraft command"
          multiline
          value={command}
          change={(value) => update({ command: value })}
        />
        <button
          className="primary"
          disabled={!registry || !command.trim() || working}
          onClick={run}
        >
          {working
            ? "Processing command…"
            : tool === "converter"
              ? "Convert /give command"
              : "Validate command syntax"}
        </button>
        {registryError && <p role="status">{registryError}</p>}
      </Panel>
      {tool === "converter" ? (
        <Output
          result={result?.key === key ? result.output : {}}
          canDownload={atLeast(version, "1.12")}
        />
      ) : (
        <Panel title="Static validation">
          {result?.key !== key ? (
            <p className="note">
              Validate a plain /give command to see its result.
            </p>
          ) : result.output.error ? (
            <p role="status" className="feedback">
              {result.output.error}
            </p>
          ) : (
            <Status>{result.output.value}</Status>
          )}
        </Panel>
      )}
    </div>
  );
}

function RegistryEditor({
  state,
  update,
  version,
  registry,
  registryError,
}: EditorProps) {
  const kind = str(state, "kind", "items"),
    search = str(state, "search");
  const size = 60;
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("");
  const rows = (registry?.[kind] ?? [])
    .filter((row) =>
      row
        .filter((value) => value != null)
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .sort((a, b) => a[0].localeCompare(b[0]));
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / size) - 1),
  );
  return (
    <Panel title="Version registry">
      <div className="split">
        <TextField
          label="Search registry"
          value={search}
          change={(value) => {
            update({ search: value });
            setPage(0);
          }}
        />
        <Field label="Registry type">
          <select
            value={kind}
            onChange={(e) => {
              update({ kind: e.target.value });
              setPage(0);
            }}
          >
            {Object.keys(registry ?? { items: [] }).map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p className="note">
        {registryError ||
          (registry
            ? `${rows.length} entries. Registry types without upstream data may be empty.`
            : "Loading registry…")}
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Identifier</th>
              <th scope="col">Display name</th>
              <th scope="col">Legacy ID</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .slice(current * size, (current + 1) * size)
              .map(([id, name, legacyId], i) => (
                <tr key={id + i}>
                  <td>
                    <code>{id}</code>
                  </td>
                  <td><div className="registry-name">{(kind === "items" || kind === "blocks") && <MinecraftTexture id={kind === "items" ? textureKey(id, version, registry) : id} kind={kind === "blocks" ? "block" : "item"} version={version} size={22} />}{name}</div></td>
                  <td>{legacyId ?? "—"}</td>
                  <td>
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(id);
                          setStatus(`Copied ${id}.`);
                        } catch {
                          setStatus(
                            "Clipboard unavailable. Copy the identifier manually.",
                          );
                        }
                      }}
                      aria-label={`Copy identifier ${id}`}
                    >
                      Copy identifier
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <div className="actions">
        <button disabled={!current} onClick={() => setPage(current - 1)}>
          Previous registry page
        </button>
        <button
          disabled={(current + 1) * size >= rows.length}
          onClick={() => setPage(current + 1)}
        >
          Next registry page
        </button>
      </div>
      <p role="status">{status}</p>
    </Panel>
  );
}

function UtilityEditor({ state, update, tool, version }: EditorProps) {
  const field = (
    key: string,
    title: string,
    defaultValue = "",
    type = "text",
  ) => (
    <TextField
      key={key}
      label={title}
      value={str(state, key, defaultValue)}
      change={(value) => update({ [key]: value })}
      type={type}
    />
  );
  if (tool === "coordinates") {
    const keys = ["x", "y", "z", "x2", "y2", "z2"];
    const result = evaluate(() => {
      const value = keys.map((key) => {
        const raw = str(state, key, "0");
        return /^-?\d+$/.test(raw) ? Number(raw) : NaN;
      });
      return coordinateSummary(
        value[0],
        value[1],
        value[2],
        value[3],
        value[4],
        value[5],
      )
        .map(([key, detail]) => key + "  " + detail)
        .join("\n");
    });
    return (
      <div className="utility-grid">
        <Panel title="Block coordinates">
          <div className="coordinate-fields">
            {keys.map((key, i) =>
              field(
                key,
                `Position ${i < 3 ? "A" : "B"} · ${key[0].toUpperCase()}`,
                "0",
                "number",
              ),
            )}
          </div>
        </Panel>
        <Output result={result} name="coordinate results" extension="txt" />
      </div>
    );
  }
  if (tool === "color") {
    const value = str(state, "value", "#39d353");
    const customHex = toHex(value);
    const namedHex = colors.find(([name]) => name === value.trim().toLowerCase())?.[1];
    const sourceHex = customHex || namedHex;
    const match = sourceHex ? nearestColor(sourceHex) : null;
    const result = evaluate(() => {
      const rgb = parseColor(sourceHex ?? value);
      const [r, g, b] = rgb.map((c) => c / 255);
      const max = Math.max(r, g, b),
        min = Math.min(r, g, b),
        delta = max - min,
        l = (max + min) / 2;
      const h = !delta
        ? 0
        : max === r
          ? (g - b) / delta
          : max === g
            ? (b - r) / delta + 2
            : (r - g) / delta + 4;
      const s = delta ? delta / (1 - Math.abs(2 * l - 1)) : 0;
      const hex =
        "#" + rgb.map((c) => c.toString(16).padStart(2, "0")).join("");
      const legacy = nearestColor(hex);
      return `HEX  ${hex}\nRGB  ${rgb.join(", ")}\nHSL  ${((h * 60 + 360) % 360).toFixed(1)}, ${(s * 100).toFixed(1)}%, ${(l * 100).toFixed(1)}%\nLegacy  &${colors.indexOf(legacy).toString(16)} (${legacy[0]})\nMiniMessage  <${hex}>`;
    });
    return (
      <div className="utility-grid">
        <Panel title="Source color">
          <ColorPalette title="Minecraft text colors" palette={colors} value={value.trim().toLowerCase()} change={(value) => update({ value })} />
          {field("value", "HEX or Minecraft color name", "#39d353")}
          <Field label="Choose HEX color">
            <input
              type="color"
              value={sourceHex ?? "#39d353"}
              onChange={(e) => update({ value: e.target.value })}
            />
          </Field>
          {sourceHex && match && (
            <div className="color-comparison">
              <div><ColorSwatch hex={sourceHex} /> Your color · {sourceHex.toUpperCase()}</div>
              <div><ColorSwatch hex={match[1]} /> Closest Minecraft color · {label(match[0])}</div>
            </div>
          )}
        </Panel>
        <Output result={result} name="color values" extension="txt" />
      </div>
    );
  }
  if (tool === "json") {
    const raw = str(state, "json", '{\n  "text": "Hello, Minecraft!"\n}');
    const result = evaluate(() => {
      if (raw.length > 250_000)
        throw new Error("JSON input is limited to 250,000 characters.");
      return JSON.stringify(JSON.parse(raw), null, state.minify ? 0 : 2);
    });
    return (
      <div className="utility-grid">
        <Panel title="JSON source">
          <TextField
            label="Editable JSON"
            value={raw}
            change={(value) => update({ json: value })}
            multiline
          />
          <CheckField
            label="Minify formatted JSON"
            checked={Boolean(state.minify)}
            change={(value) => update({ minify: value })}
          />
        </Panel>
        <Output result={result} name="JSON" extension="json" />
      </div>
    );
  }
  const selector = str(state, "selector", "@p");
  const result = evaluate(() => {
    if (
      !["@p", "@a", "@r", "@e", "@s"].includes(selector) ||
      (selector === "@e" && !atLeast(version, "1.8")) ||
      (selector === "@s" && !atLeast(version, "1.12"))
    )
      throw new Error(`This selector is unavailable in Java ${version}.`);
    const limit = str(state, "limit");
    const radius = str(state, "radius");
    const modern = capabilities(version).flattened;
    const args = [];
    if (radius) {
      if (
        !(modern ? /^\d+(\.\d+)?$/ : /^\d+$/).test(radius) ||
        !Number.isFinite(Number(radius))
      )
        throw new Error(
          modern
            ? "Maximum distance must be a non-negative number."
            : "Legacy radius must be a non-negative integer.",
        );
      args.push(modern ? "distance=.." + radius : "r=" + radius);
    }
    if (limit) {
      if (
        !/^\d+$/.test(limit) ||
        Number(limit) < 1 ||
        Number(limit) > 2147483647
      )
        throw new Error("Result limit must be a positive integer.");
      if (selector === "@s" && modern)
        throw new Error(
          "@s always targets the executing entity. Clear the result limit.",
        );
      args.push((modern ? "limit=" : "c=") + limit);
    }
    return selector + (args.length ? "[" + args.join(",") + "]" : "");
  });
  return (
    <div className="utility-grid">
      <Panel title="Selector properties">
        <Field label="Target selector">
          <select
            value={selector}
            onChange={(e) => update({ selector: e.target.value })}
          >
            {["@p", "@a", "@r", "@e", "@s"].map((key) => (
              <option key={key}>{key}</option>
            ))}
          </select>
        </Field>
        {field("radius", "Maximum distance", "", "number")}
        {field("limit", "Result limit", "", "number")}
      </Panel>
      <Output result={result} name="target selector" extension="txt" />
    </div>
  );
}

export default function Editor(props: EditorProps) {
  switch (props.tool) {
    case "item":
      return <ItemEditor {...props} />;
    case "motd":
      return <MotdEditor {...props} />;
    case "banner":
      return <BannerEditor {...props} />;
    case "tellraw":
    case "title":
    case "text":
      return <TextEditor {...props} />;
    case "converter":
    case "validator":
      return <CommandEditor {...props} />;
    case "registry":
      return <RegistryEditor {...props} />;
    case "coordinates":
    case "selector":
    case "color":
    case "json":
      return <UtilityEditor {...props} />;
    default:
      return (
        <p>
          <Box /> Choose a tool to start.
        </p>
      );
  }
}
