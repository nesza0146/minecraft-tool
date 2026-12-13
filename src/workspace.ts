export type Tool =
  | "item"
  | "motd"
  | "banner"
  | "text"
  | "tellraw"
  | "title"
  | "converter"
  | "validator"
  | "registry"
  | "coordinates"
  | "color"
  | "json"
  | "selector";
export type State = Record<string, unknown>;
export interface Project {
  schema: 1;
  id: string;
  tool: Tool;
  name: string;
  version: string;
  state: State;
  updated: number;
}

async function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("craftsyntax", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("projects", { keyPath: "id" });
    request.onblocked = () =>
      reject(
        new Error(
          "Close other CraftSyntax tabs to unlock local project storage.",
        ),
      );
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  operate: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("projects", mode);
      const request = operate(tx.objectStore("projects"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () =>
        reject(
          tx.error ??
            request.error ??
            new Error("Local project storage was interrupted."),
        );
    });
  } finally {
    db.close();
  }
}

export const listProjects = () =>
  transaction<Project[]>("readonly", (store) => store.getAll());
export const saveProject = (project: Project) =>
  transaction("readwrite", (store) => store.put(project));
export const deleteProject = (id: string) =>
  transaction("readwrite", (store) => store.delete(id));
export const clearProjects = () =>
  transaction("readwrite", (store) => store.clear());

export function download(name: string, content: string, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function preference<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("craftsyntax:" + key) ?? "null") ??
      fallback
    );
  } catch {
    return fallback;
  }
}
export function setPreference(key: string, value: unknown) {
  if (value === undefined) localStorage.removeItem("craftsyntax:" + key);
  else localStorage.setItem("craftsyntax:" + key, JSON.stringify(value));
}

const fields: Record<Tool, { strings: string[]; booleans?: string[] }> = {
  item: {
    strings: [
      "item",
      "count",
      "target",
      "metadata",
      "damage",
      "name",
      "lore",
      "rarity",
    ],
    booleans: ["unbreakable", "glint", "unsafe"],
  },
  motd: { strings: ["firstLine", "secondLine", "serverType"] },
  banner: { strings: ["base", "target"] },
  text: {
    strings: ["text", "input", "output", "target", "operation", "color"],
    booleans: ["bold", "italic", "underlined", "strikethrough", "obfuscated"],
  },
  tellraw: {
    strings: ["text", "input", "output", "target", "operation", "color"],
    booleans: ["bold", "italic", "underlined", "strikethrough", "obfuscated"],
  },
  title: {
    strings: ["text", "input", "output", "target", "operation", "color"],
    booleans: ["bold", "italic", "underlined", "strikethrough", "obfuscated"],
  },
  converter: { strings: ["command", "from"] },
  validator: { strings: ["command"] },
  registry: { strings: ["kind", "search"] },
  coordinates: { strings: ["x", "y", "z", "x2", "y2", "z2"] },
  color: { strings: ["value"] },
  json: { strings: ["json"], booleans: ["minify"] },
  selector: { strings: ["selector", "limit", "radius"] },
};
function plain(value: unknown): value is State {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

export function parseProject(input: string, versions: string[]): Project {
  if (input.length > 500_000)
    throw new Error("Import a project JSON file smaller than 500 KB.");
  const data: unknown = JSON.parse(input);
  if (
    !plain(data) ||
    data.schema !== 1 ||
    typeof data.name !== "string" ||
    !data.name.trim() ||
    data.name.length > 100 ||
    typeof data.tool !== "string" ||
    !Object.hasOwn(fields, data.tool) ||
    typeof data.version !== "string" ||
    !versions.includes(data.version) ||
    !plain(data.state)
  )
    throw new Error(
      "Select a CraftSyntax schema 1 project file for an available Java version.",
    );
  const tool = data.tool as Tool;
  const { strings, booleans = [] } = fields[tool];
  const state: State = {};
  for (const [key, value] of Object.entries(data.state)) {
    if (strings.includes(key) && typeof value === "string") state[key] = value;
    else if (booleans.includes(key) && typeof value === "boolean")
      state[key] = value;
    else if (
      key === "enchantments" &&
      tool === "item" &&
      Array.isArray(value) &&
      value.length <= 64 &&
      value.every(
        (row) =>
          plain(row) &&
          typeof row.id === "string" &&
          typeof row.level === "string",
      )
    )
      state[key] = value.map(({ id, level }) => ({ id, level }));
    else if (
      key === "layers" &&
      tool === "banner" &&
      Array.isArray(value) &&
      value.length <= 32 &&
      value.every(
        (row) =>
          plain(row) &&
          typeof row.pattern === "string" &&
          /^[a-z_]+$/.test(row.pattern) &&
          typeof row.dye === "string" &&
          typeof row.visible === "boolean",
      )
    )
      state[key] = value.map(({ pattern, dye, visible }) => ({
        pattern,
        dye,
        visible,
      }));
    else if (
      key === "stops" &&
      ["text", "tellraw", "title"].includes(tool) &&
      Array.isArray(value) &&
      value.length >= 2 &&
      value.length <= 12 &&
      value.every(
        (stop) => typeof stop === "string" && /^#[0-9a-f]{6}$/i.test(stop),
      )
    )
      state[key] = value;
    else throw new Error(`Invalid or unsupported project property “${key}”.`);
  }
  if (
    tool === "title" &&
    state.operation &&
    !["title", "subtitle", "actionbar"].includes(String(state.operation))
  )
    throw new Error("The project contains an unsupported title placement.");
  return {
    schema: 1,
    id: crypto.randomUUID(),
    tool,
    name: data.name.trim(),
    version: data.version,
    state,
    updated: Date.now(),
  };
}
