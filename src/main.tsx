import {
  Component,
  lazy,
  StrictMode,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Braces,
  Calculator,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Crosshair,
  Flag,
  FolderOpen,
  GitFork,
  History,
  House,
  Layers3,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Palette,
  Redo2,
  Save,
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Star,
  Sword,
  Terminal,
  Type,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";
import { loadRegistry, releases, type Registry } from "./minecraft";
import {
  clearProjects,
  deleteProject,
  download,
  listProjects,
  parseProject,
  preference,
  saveProject,
  setPreference,
  type Project,
  type State,
  type Tool,
} from "./workspace";
import { CheckField, Panel, TextField } from "./ui";
import { MinecraftTexture, textureKey, textureSource } from "./textures";
import "./styles.css";

const Editor = lazy(() => import("./editors"));
type Screen = "home" | "projects" | "settings" | Tool;
type ToolInfo = {
  id: Tool;
  title: string;
  group: string;
  icon: LucideIcon;
  description: string;
};
const tools: ToolInfo[] = [
  {
    id: "item",
    title: "Item Generator",
    group: "Generators",
    icon: Sword,
    description: "Build custom items with names, lore and enchantments.",
  },
  {
    id: "motd",
    title: "MOTD Generator",
    group: "Generators",
    icon: Server,
    description: "Design a server-list message for Velocity, Java servers and BungeeCord.",
  },
  {
    id: "banner",
    title: "Banner Studio",
    group: "Design studios",
    icon: Flag,
    description: "Layer Minecraft patterns and dyes on a live banner.",
  },
  {
    id: "text",
    title: "Text Studio",
    group: "Design studios",
    icon: Type,
    description: "Style text and convert it between Minecraft formats.",
  },
  {
    id: "tellraw",
    title: "Tellraw Studio",
    group: "Design studios",
    icon: MessageSquare,
    description: "Compose formatted chat messages for vanilla Minecraft.",
  },
  {
    id: "title",
    title: "Title Studio",
    group: "Design studios",
    icon: Layers3,
    description: "Generate title, subtitle and action bar commands.",
  },
  {
    id: "json",
    title: "JSON Editor",
    group: "Data tools",
    icon: Braces,
    description: "Validate, format and minify JSON.",
  },
  {
    id: "converter",
    title: "Command Converter",
    group: "Utilities",
    icon: ArrowRight,
    description: "Convert plain give commands across version boundaries.",
  },
  {
    id: "validator",
    title: "Command Validator",
    group: "Utilities",
    icon: ShieldCheck,
    description: "Check supported plain give syntax and identifiers.",
  },
  {
    id: "registry",
    title: "Registry Browser",
    group: "Utilities",
    icon: Layers3,
    description: "Find identifiers in the selected Java Edition registry.",
  },
  {
    id: "coordinates",
    title: "Coordinate Calculator",
    group: "Utilities",
    icon: Calculator,
    description: "Convert positions and measure block selections.",
  },
  {
    id: "color",
    title: "Color Converter",
    group: "Utilities",
    icon: Palette,
    description: "Convert HEX colors into Minecraft and CSS formats.",
  },
  {
    id: "selector",
    title: "Target Selector Builder",
    group: "Utilities",
    icon: Crosshair,
    description:
      "Build selectors with version-aware distance and limit arguments.",
  },
];
const toolTextures: Record<Tool, string> = {
  "item": "diamond_sword",
  "motd": "paper",
  "banner": "white_wool",
  "text": "book",
  "tellraw": "paper",
  "title": "name_tag",
  "registry": "bookshelf",
  "converter": "command_block",
  "validator": "enchanted_book",
  "coordinates": "compass",
  "color": "redstone",
  "selector": "bow",
  "json": "writable_book"
};

function ToolTexture({ tool, version, size = 18 }: { tool: Tool; version: string; size?: number }) {
  return <MinecraftTexture id={toolTextures[tool]} version={version} size={size} />;
}

const groups = [...new Set(tools.map((tool) => tool.group))];
const toolInfo = (id: string) => tools.find((tool) => tool.id === id);
const repo = "https://github.com/nesza0146/minecraft-tool";

function matches(query: string, text: string) {
  const normalized = text.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => {
      if (normalized.includes(word)) return true;
      let index = 0;
      for (const ch of word) {
        const next = normalized.indexOf(ch, index);
        if (next < 0) return false;
        index = next + 1;
      }
      return true;
    });
}

function Dialog({
  label,
  close,
  children,
  wide = false,
}: {
  label: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={wide ? "wide" : undefined}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialog-heading">
        <h2>{label}</h2>
        <button
          className="icon"
          aria-label={"Close " + label.toLowerCase()}
          title="Close dialog"
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

type HistoryState = { past: State[]; current: State; future: State[] };
const emptyHistory: HistoryState = { past: [], current: {}, future: [] };
class EditorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <Panel title="Editor interrupted">
        <p>
          The editor could not display this configuration. Your inputs remain in
          the workspace.
        </p>
        <button onClick={() => this.setState({ failed: false })}>
          Retry editor
        </button>
      </Panel>
    ) : (
      this.props.children
    );
  }
}

function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [persist, setPersist] = useState(() =>
    preference("preferences-enabled", false),
  );
  const [version, setVersion] = useState(() => {
    const stored = preference("version", releases.latest);
    return releases.versions.includes(stored) ? stored : releases.latest;
  });
  const [collapsed, setCollapsed] = useState(() =>
    preference("sidebar-collapsed", false),
  );
  const [drawer, setDrawer] = useState(false);
  const [highContrast, setHighContrast] = useState(() =>
    preference("high-contrast", false),
  );
  const [recent, setRecent] = useState<Tool[]>(() => preference("recent", []));
  const [favorites, setFavorites] = useState<Tool[]>(() =>
    preference("favorites", []),
  );
  const [work, setWork] = useState<Partial<Record<Tool, HistoryState>>>({});
  const projectImport = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [project, setProject] = useState<Project | null>(null);
  const [saved, setSaved] = useState<Project[]>([]);
  const [registryData, setRegistryData] = useState<{
    version: string;
    data: Registry | null;
    error: string;
  }>();
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState("");
  const [dialog, setDialog] = useState<
    "search" | "save" | "delete" | "clear" | null
  >(null);
  const [pendingDelete, setPendingDelete] = useState<Project | null>(null);
  const [projectName, setProjectName] = useState("");
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [focus, setFocus] = useState(false);
  const info = toolInfo(screen);
  const activeTool = info?.id;
  const history = activeTool
    ? (work[activeTool] ?? emptyHistory)
    : emptyHistory;
  const registry = registryData?.version === version ? registryData.data : null;
  const registryError =
    registryData?.version === version ? registryData.error : "";
  const status = registry
    ? "Registry loaded"
    : registryError
      ? "Registry unavailable"
      : "Loading registry";

  useEffect(() => {
    let active = true;
    loadRegistry(version).then(
      (data) => {
        if (active) setRegistryData({ version, data, error: "" });
      },
      (error) => {
        if (active)
          setRegistryData({
            version,
            data: null,
            error: String(error.message),
          });
      },
    );
    return () => {
      active = false;
    };
  }, [version]);

  useEffect(() => {
    listProjects()
      .then((value) => setSaved(value.sort((a, b) => b.updated - a.updated)))
      .catch(() =>
        setStorageError(
          "Local project storage is unavailable in this browser.",
        ),
      );
  }, []);

  useEffect(() => {
    if (!persist) return;
    try {
      setPreference("version", version);
      setPreference("recent", recent);
      setPreference("favorites", favorites);
      setPreference("sidebar-collapsed", collapsed);
      setPreference("high-contrast", highContrast);
    } catch {
      setStorageError(
        "Browser preferences could not be saved. Changes remain available for this session.",
      );
    }
  }, [persist, version, recent, favorites, collapsed, highContrast]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  function changeScreen(next: Screen) {
    setScreen(next);
    setDrawer(false);
    setFocus(false);
    setNotice("");
    const entry = toolInfo(next);
    if (entry)
      setRecent((current) =>
        [entry.id, ...current.filter((id) => id !== entry.id)].slice(0, 8),
      );
    if (next !== screen) setProject(null);
  }
  function update(patch: State) {
    if (!activeTool) return;
    setWork((previous) => {
      const entry = previous[activeTool] ?? emptyHistory;
      return {
        ...previous,
        [activeTool]: {
          past: [...entry.past.slice(-79), entry.current],
          current: { ...entry.current, ...patch },
          future: [],
        },
      };
    });
  }
  function moveHistory(redo: boolean) {
    if (!activeTool) return;
    setWork((previous) => {
      const entry = previous[activeTool] ?? emptyHistory;
      if (redo && entry.future.length)
        return {
          ...previous,
          [activeTool]: {
            past: [...entry.past, entry.current],
            current: entry.future[0],
            future: entry.future.slice(1),
          },
        };
      if (!redo && entry.past.length)
        return {
          ...previous,
          [activeTool]: {
            past: entry.past.slice(0, -1),
            current: entry.past[entry.past.length - 1],
            future: [entry.current, ...entry.future],
          },
        };
      return previous;
    });
  }
  function openSearch() {
    setQuery("");
    setCursor(0);
    setDialog("search");
  }
  function openSave() {
    if (!info) return;
    setProjectName(project?.name ?? info.title + " project");
    setDialog("save");
  }
  useLayoutEffect(() => {
    function listener(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === "k") {
        event.preventDefault();
        openSearch();
      }
      if (key === "s" && activeTool && !dialog) {
        event.preventDefault();
        openSave();
      }
      if (
        key === "z" &&
        activeTool &&
        !dialog &&
        !(
          event.target instanceof HTMLElement &&
          event.target.closest("input,textarea,[contenteditable]")
        )
      ) {
        event.preventDefault();
        moveHistory(event.shiftKey);
      }
    }
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  });

  async function commitProject() {
    if (
      !activeTool ||
      !projectName.trim() ||
      projectName.trim().length > 100 ||
      saving
    )
      return;
    setSaving(true);
    const entry: Project = {
      schema: 1,
      id: project?.id ?? crypto.randomUUID(),
      tool: activeTool,
      name: projectName.trim(),
      version,
      state: history.current,
      updated: Date.now(),
    };
    try {
      await saveProject(entry);
      setSaved((current) => [
        entry,
        ...current.filter((existing) => existing.id !== entry.id),
      ]);
      setProject(entry);
      setDialog(null);
      setNotice("Project saved locally.");
    } catch {
      setNotice(
        "The project could not be saved. Check browser storage or export your generated output.",
      );
    } finally {
      setSaving(false);
    }
  }
  function loadProject(entry: Project) {
    if (!toolInfo(entry.tool) || !releases.versions.includes(entry.version)) {
      setNotice("This project requires an unavailable tool or Java version.");
      return;
    }
    changeScreen(entry.tool);
    setProject(entry);
    setVersion(entry.version);
    setWork((previous) => ({
      ...previous,
      [entry.tool]: { ...emptyHistory, current: entry.state },
    }));
    setDialog(null);
  }
  async function confirmDeletion() {
    try {
      if (dialog === "clear") {
        await clearProjects();
        setSaved([]);
        setProject(null);
        setRecent([]);
        setFavorites([]);
        setHighContrast(false);
        setCollapsed(false);
        setPersist(false);
        for (const key of [
          "version",
          "recent",
          "favorites",
          "sidebar-collapsed",
          "high-contrast",
          "preferences-enabled",
        ])
          setPreference(key, undefined);
        setNotice("Local projects and preferences cleared.");
      } else if (pendingDelete) {
        await deleteProject(pendingDelete.id);
        setSaved((current) =>
          current.filter((entry) => entry.id !== pendingDelete.id),
        );
        if (project?.id === pendingDelete.id) setProject(null);
        setNotice("Saved project deleted.");
      }
      setDialog(null);
    } catch {
      setNotice(
        "Local data could not be removed. Check whether browser storage is available.",
      );
      setDialog(null);
    }
  }
  function changeConsent(value: boolean) {
    try {
      if (value) setPreference("preferences-enabled", true);
      else
        for (const key of [
          "version",
          "recent",
          "favorites",
          "sidebar-collapsed",
          "high-contrast",
          "preferences-enabled",
        ])
          setPreference(key, undefined);
      setPersist(value);
      setNotice(
        value
          ? "Local preference storage enabled."
          : "Local preference storage disabled and saved preferences removed.",
      );
    } catch {
      setNotice("Browser preference storage could not be changed.");
    }
  }
  async function importProject(file: File) {
    try {
      if (file.size > 500_000)
        throw new Error("Import a project JSON file smaller than 500 KB.");
      const entry = parseProject(await file.text(), releases.versions);
      await saveProject(entry);
      setSaved((current) => [entry, ...current]);
      loadProject(entry);
      setNotice("Project imported and saved locally.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "The project could not be imported.",
      );
    }
  }
  function exportProject(entry: Project) {
    download(
      "craftsyntax-project.json",
      JSON.stringify(entry, null, 2),
      "application/json",
    );
    setNotice("Project export downloaded.");
  }
  const searchResults = [
    ...tools.map((entry) => ({
      name: entry.title,
      detail: entry.group,
      icon: <ToolTexture tool={entry.id} version={version} />,
      action: () => changeScreen(entry.id),
    })),
    ...saved.map((entry) => ({
      name: entry.name,
      detail: "Saved project",
      icon: <FolderOpen size={17} />,
      action: () => loadProject(entry),
    })),
    {
      name: "Settings and privacy",
      detail: "Workspace",
      icon: <Settings2 size={17} />,
      action: () => changeScreen("settings"),
    },
    ...(query.trim().length >= 2
      ? (registry?.items ?? [])
          .filter(([id, name]) => matches(query, id + " " + name))
          .slice(0, 8)
          .map(([id, name]) => ({
            name,
            detail: "Item · " + id,
            icon: <MinecraftTexture id={textureKey(id, version, registry)} version={version} size={20} />,
            action: () => {
              changeScreen("item");
              setWork((previous) => ({
                ...previous,
                item: { ...emptyHistory, current: { item: id } },
              }));
            },
          }))
      : []),
  ]
    .filter((entry) => matches(query, entry.name + " " + entry.detail))
    .slice(0, 18);
  const navButton = (destination: Screen, title: string, Icon: LucideIcon) => (
    <button
      key={destination}
      className="nav-item"
      aria-current={screen === destination ? "page" : undefined}
      title={collapsed ? title : undefined}
      onClick={() => changeScreen(destination)}
    >
      {toolInfo(destination) ? <ToolTexture tool={destination as Tool} version={version} /> : <Icon size={17} />}
      <span>{title}</span>
    </button>
  );
  const projectRows = (entries: Project[]) =>
    entries.length ? (
      <div className="project-list">
        {entries.map((entry) => (
          <div className="project-row" key={entry.id}>
            <button className="project-open" onClick={() => loadProject(entry)}>
              <FolderOpen size={18} />
              <span>
                {entry.name}
                <small>
                  {toolInfo(entry.tool)?.title} · Java {entry.version}
                </small>
              </span>
            </button>
            <button
              className="icon"
              aria-label={`Export project ${entry.name}`}
              title="Export project file"
              onClick={() => exportProject(entry)}
            >
              <ArrowDownToLine size={16} />
            </button>
            {screen === "projects" && (
              <button
                className="destructive"
                onClick={() => {
                  setPendingDelete(entry);
                  setDialog("delete");
                }}
              >
                Delete saved project
              </button>
            )}
          </div>
        ))}
      </div>
    ) : (
      <div className="empty">
        <FolderOpen size={24} />
        <div>
          <strong>No saved projects</strong>
          <p>Save an editor configuration to reopen it here.</p>
        </div>
      </div>
    );

  return (
    <div
      style={{
        "--terrain-texture": `url("${textureSource("stone", version, "block")}")`,
        "--wood-texture": `url("${textureSource("oak_planks", version, "block")}")`,
        "--soil-texture": `url("${textureSource("dirt", version, "block")}")`,
        "--grass-texture": `url("${textureSource("green_wool", version, "block")}")`,
      } as CSSProperties}
      className={`app ${collapsed ? "compact" : ""} ${focus ? "focused" : ""} ${highContrast ? "high-contrast" : ""}`}
    >
      <a className="skip" href="#content">
        Skip to workspace
      </a>
      <aside className="sidebar" aria-label="Workspace navigation">
        <button
          className="brand"
          onClick={() => changeScreen("home")}
          aria-label="CraftSyntax workspace"
        >
          <span className="brand-icon">
            <MinecraftTexture id="crafting_table" version={version} size={26} kind="block" />
          </span>
          <span>
            CraftSyntax<small>JAVA EDITION TOOLKIT</small>
          </span>
        </button>
        <nav>
          {navButton("home", "Overview", House)}
          {groups.map((group) => (
            <div className="nav-group" key={group}>
              <div className="nav-label">{group}</div>
              {tools
                .filter((entry) => entry.group === group)
                .map((entry) => navButton(entry.id, entry.title, entry.icon))}
            </div>
          ))}
          <div className="nav-group">
            <div className="nav-label">Workspace</div>
            {navButton("projects", "Saved projects", FolderOpen)}
            {navButton("settings", "Settings", Settings2)}
          </div>
        </nav>
        <div className="sidebar-bottom">
          <span>
            <span className="local-dot" /> Local workspace
          </span>
          <button
            className="icon"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}
          </button>
        </div>
      </aside>
      <div className="work">
        <header className="topbar">
          <button
            className="icon mobile-nav"
            aria-label="Open navigation"
            title="Open navigation"
            onClick={() => setDrawer(true)}
          >
            <Menu size={20} />
          </button>
          <div className="crumb">
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>
              {info?.title ??
                (screen === "projects"
                  ? "Saved projects"
                  : screen === "settings"
                    ? "Settings"
                    : "Overview")}
            </strong>
          </div>
          <button className="search-button" onClick={openSearch}>
            <Search size={17} />
            <span>Search tools, items and projects</span>
            <kbd>Ctrl K</kbd>
          </button>
          <label className="version">
            <span className="local-dot" />
            <span className="sr-only">Minecraft Java version</span>
            <select
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            >
              {releases.versions.map((entry) => (
                <option key={entry} value={entry}>
                  Java {entry}
                  {entry === releases.latest ? " · Latest" : ""}
                </option>
              ))}
            </select>
            <ChevronDown size={13} />
          </label>
          <a
            className="icon top-link"
            href={repo}
            target="_blank"
            rel="noreferrer"
            aria-label="Open GitHub repository"
            title="Open GitHub repository"
          >
            <GitFork size={18} />
          </a>
        </header>
        <main id="content" tabIndex={-1}>
          {screen === "home" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="breadcrumb-label">
                    <Terminal size={14} /> CREATOR WORKSPACE
                  </div>
                  <h1>Workspace overview</h1>
                  <p>Open a Minecraft tool or pick up a saved project.</p>
                </div>
                <button onClick={openSearch}>
                  <Search size={16} /> Find a tool
                </button>
              </div>
              <section className="launch">
                <div className="launch-icon">
                  <ToolTexture tool="item" version={version} size={32} />
                </div>
                <div>
                  <h2>Item Generator</h2>
                  <p>
                    Customize an item and generate its version-specific /give
                    command.
                  </p>
                </div>
                <button
                  className="primary"
                  onClick={() => changeScreen("item")}
                >
                  Open Item Generator <ArrowRight size={17} />
                </button>
              </section>
              <div className="overview-columns">
                <Panel title="Create & edit">
                  <div className="tool-list">
                    {tools
                      .filter(
                        (entry) =>
                          entry.group !== "Utilities" && entry.id !== "item",
                      )
                      .map((entry) => (
                        <button
                          key={entry.id}
                          onClick={() => changeScreen(entry.id)}
                        >
                          <span className="tool-icon">
                            <ToolTexture tool={entry.id} version={version} size={22} />
                          </span>
                          <span>
                            <strong>{entry.title}</strong>
                            <small>{entry.description}</small>
                          </span>
                          <ArrowUpRight size={16} />
                        </button>
                      ))}
                  </div>
                </Panel>
                <Panel title="Command utilities">
                  <div className="tool-list">
                    {tools
                      .filter((entry) => entry.group === "Utilities")
                      .map((entry) => (
                        <button
                          key={entry.id}
                          onClick={() => changeScreen(entry.id)}
                        >
                          <span className="tool-icon">
                            <ToolTexture tool={entry.id} version={version} size={22} />
                          </span>
                          <span>
                            <strong>{entry.title}</strong>
                            <small>{entry.description}</small>
                          </span>
                          <ArrowUpRight size={16} />
                        </button>
                      ))}
                  </div>
                </Panel>
              </div>
              <div className="overview-columns lower">
                <Panel title="Recent and favorite tools">
                  {recent.length || favorites.length ? (
                    <div className="actions">
                      {[...new Set([...favorites, ...recent])].map((id) => {
                        const entry = toolInfo(id);
                        return (
                          entry && (
                            <button key={id} onClick={() => changeScreen(id)}>
                              {favorites.includes(id) ? (
                                <Star size={15} />
                              ) : (
                                <History size={15} />
                              )}{" "}
                              {entry.title}
                            </button>
                          )
                        );
                      })}
                    </div>
                  ) : (
                    <div className="empty">
                      <History size={23} />
                      <div>
                        <strong>No recent tools</strong>
                        <p>Tools you open or favorite appear here.</p>
                      </div>
                    </div>
                  )}
                </Panel>
                <Panel title="Saved projects">
                  {projectRows(saved.slice(0, 4))}
                </Panel>
              </div>
            </>
          )}
          {info && (
            <>
              <div className="page-heading">
                <div>
                  <div className="breadcrumb-label">
                    <ToolTexture tool={info.id} version={version} size={16} /> {info.group.toUpperCase()}
                  </div>
                  <h1>{info.title}</h1>
                  <p>{info.description}</p>
                </div>
                <div className="actions">
                  <button
                    className="icon"
                    aria-label={
                      favorites.includes(info.id)
                        ? "Remove favorite tool"
                        : "Favorite tool"
                    }
                    title="Toggle favorite tool"
                    aria-pressed={favorites.includes(info.id)}
                    onClick={() =>
                      setFavorites((current) =>
                        current.includes(info.id)
                          ? current.filter((id) => id !== info.id)
                          : [...current, info.id],
                      )
                    }
                  >
                    <Star size={17} />
                  </button>
                  <button
                    className="icon"
                    aria-label="Undo editor change"
                    title="Undo editor change"
                    disabled={!history.past.length}
                    onClick={() => moveHistory(false)}
                  >
                    <Undo2 size={17} />
                  </button>
                  <button
                    className="icon"
                    aria-label="Redo editor change"
                    title="Redo editor change"
                    disabled={!history.future.length}
                    onClick={() => moveHistory(true)}
                  >
                    <Redo2 size={17} />
                  </button>
                  <button onClick={() => setFocus(!focus)}>
                    {focus ? "Exit focus mode" : "Enter focus mode"}
                  </button>
                  <button onClick={openSave}>
                    <Save size={16} /> Save project locally
                  </button>
                </div>
              </div>
              {project && (
                <div className="project-context">
                  <FolderOpen size={15} /> {project.name}
                </div>
              )}
              <EditorBoundary key={info.id}>
                <Suspense fallback={<p role="status">Loading editor…</p>}>
                  <Editor
                    tool={info.id}
                    version={version}
                    state={history.current}
                    update={update}
                    registry={registry}
                    registryError={registryError}
                  />
                </Suspense>
              </EditorBoundary>
            </>
          )}
          {screen === "projects" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="breadcrumb-label">
                    <FolderOpen size={14} /> LOCAL WORKSPACE
                  </div>
                  <h1>Saved projects</h1>
                  <p>Open or export projects stored in this browser.</p>
                </div>
                <button onClick={() => projectImport.current?.click()}>
                  Import project JSON
                </button>
                <input
                  ref={projectImport}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void importProject(file);
                  }}
                />
              </div>
              <Panel title="Local project files">
                {projectRows(saved)}
                <p className="note">
                  Estimated saved project payload:{" "}
                  {new Blob([JSON.stringify(saved)]).size.toLocaleString()}{" "}
                  bytes.
                </p>
              </Panel>
            </>
          )}
          {screen === "settings" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="breadcrumb-label">
                    <Settings2 size={14} /> WORKSPACE
                  </div>
                  <h1>Settings</h1>
                  <p>Control workspace appearance and local storage.</p>
                </div>
              </div>
              <div className="overview-columns">
                <Panel title="Appearance">
                  <CheckField
                    label="High-contrast interface"
                    checked={highContrast}
                    change={setHighContrast}
                  />
                </Panel>
                <Panel title="Cookie and storage preferences">
                  <CheckField
                    label="Remember preferences on this device"
                    checked={persist}
                    change={changeConsent}
                  />
                  <p className="note">
                    Optional preference storage remembers your selected version,
                    favorites, recent tools and appearance. It is off by
                    default.
                  </p>
                  <button
                    className="destructive"
                    onClick={() => setDialog("clear")}
                  >
                    Clear locally stored application data
                  </button>
                </Panel>
                <Panel title="Privacy policy">
                  <p>
                    CraftSyntax edits and processes your commands in this
                    browser. Saving a project writes it to IndexedDB on this
                    device. Exported files download to your device. The
                    application serves version registries and preview assets
                    from the same host.
                  </p>
                  <p>
                    CraftSyntax adds no accounts, analytics or advertising.
                    Opening the GitHub repository navigates to GitHub.
                  </p>
                </Panel>
                <Panel title="Cookie policy">
                  <p>
                    CraftSyntax sets no cookies. It uses IndexedDB for projects
                    you choose to save and local storage for preferences when
                    you enable them, including the setting itself. You can
                    withdraw optional storage permission above.
                  </p>
                </Panel>
              </div>
            </>
          )}
          <div className="live-notice" role="status">
            {notice || storageError}
          </div>
        </main>
        <footer className="statusbar">
          <span>
            <span className="local-dot" /> Java {version}
          </span>
          <span>
            {registryError ? <CircleAlert size={13} /> : <Layers3 size={13} />}{" "}
            {status}
          </span>
          <span className="status-right">
            Unofficial Minecraft Java toolkit
          </span>
        </footer>
      </div>
      {drawer && (
        <Dialog label="Navigation" close={() => setDrawer(false)}>
          <nav className="drawer-nav">
            {navButton("home", "Overview", House)}
            {tools.map((entry) => navButton(entry.id, entry.title, entry.icon))}
            {navButton("projects", "Saved projects", FolderOpen)}
            {navButton("settings", "Settings", Settings2)}
          </nav>
        </Dialog>
      )}
      {dialog === "search" && (
        <Dialog label="Search workspace" close={() => setDialog(null)} wide>
          <div className="dialog-body">
            <label className="sr-only" htmlFor="palette-query">
              Search tools, items and projects
            </label>
            <input
              id="palette-query"
              data-initial-focus
              value={query}
              placeholder="Type a tool, item or project…"
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const next = Math.max(
                    0,
                    Math.min(
                      searchResults.length - 1,
                      cursor + (e.key === "ArrowDown" ? 1 : -1),
                    ),
                  );
                  setCursor(next);
                  document
                    .getElementById("palette-result-" + next)
                    ?.scrollIntoView({ block: "nearest" });
                }
                if (e.key === "Enter" && searchResults[cursor]) {
                  searchResults[cursor].action();
                  setDialog(null);
                }
              }}
            />
            <div className="search-results">
              {searchResults.length ? (
                searchResults.map(({ name, detail, icon, action }, i) => (
                  <button
                    id={"palette-result-" + i}
                    key={detail + ":" + name}
                    className={i === cursor ? "highlight" : ""}
                    onClick={() => {
                      action();
                      setDialog(null);
                    }}
                  >
                    {icon}
                    <span>
                      {name}
                      <small>{detail}</small>
                    </span>
                    <ArrowRight size={15} />
                  </button>
                ))
              ) : (
                <p>No matching tools, items or saved projects.</p>
              )}
            </div>
          </div>
        </Dialog>
      )}
      {dialog === "save" && (
        <Dialog label="Save project locally" close={() => setDialog(null)}>
          <div className="dialog-body">
            <TextField
              label="Project name"
              value={projectName}
              change={setProjectName}
            />
            <button
              className="primary"
              disabled={
                !projectName.trim() || projectName.trim().length > 100 || saving
              }
              onClick={commitProject}
            >
              {saving ? "Saving project…" : "Save project locally"}
            </button>
            <p role="status">{notice}</p>
          </div>
        </Dialog>
      )}
      {(dialog === "delete" || dialog === "clear") && (
        <Dialog
          label={
            dialog === "clear"
              ? "Clear local application data"
              : "Delete saved project"
          }
          close={() => setDialog(null)}
        >
          <div className="dialog-body">
            <p>
              {dialog === "clear"
                ? "This permanently removes every saved project and workspace preference from this device."
                : `Permanently delete “${pendingDelete?.name}” from this device?`}
            </p>
            <div className="actions">
              <button onClick={() => setDialog(null)}>Cancel</button>
              <button className="destructive" onClick={confirmDeletion}>
                {dialog === "clear"
                  ? "Clear local data"
                  : "Delete saved project"}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
