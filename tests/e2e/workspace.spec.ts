import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("keyboard search, item generation, undo, and local project reload", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Workspace overview" }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await page
    .getByRole("textbox", { name: "Search tools, items and projects" })
    .fill("item generator");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Item Generator" }),
  ).toBeVisible();
  await page.getByLabel("Custom display name").fill("&aBlade");
  await expect(
    page.getByLabel("Generated output", { exact: true }),
  ).toContainText("Blade");
  await page.getByRole("button", { name: "Undo editor change" }).click();
  await expect(page.getByLabel("Custom display name")).toHaveValue("");
  await page.getByRole("button", { name: "Redo editor change" }).click();
  await page.getByRole("button", { name: "Save project locally" }).click();
  await page.getByLabel("Project name").fill("Green Blade");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save project locally", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Project saved locally." }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /^Green Blade/ }).click();
  await expect(page.getByLabel("Custom display name")).toHaveValue("&aBlade");
  await page.getByLabel("Minecraft Java version").selectOption("1.7.10");
  await expect(
    page.getByLabel("Generated output", { exact: true }),
  ).toContainText("/give @p 276 1 0");
});

test("banner layers, command conversion and text gradient", async ({
  page,
}) => {
  await page.goto("/");
  const navigation = page.getByRole("navigation");
  await navigation.getByRole("button", { name: "Banner Studio" }).click();
  await page.getByRole("button", { name: "Add banner layer" }).click();
  await expect(
    page.getByLabel("Generated output", { exact: true }),
  ).toContainText("banner_patterns");
  await page.getByRole("button", { name: "Duplicate layer 1" }).click();
  await page.getByRole("button", { name: "Move layer 2 up" }).click();
  await expect(page.getByText("2 visible layers")).toBeVisible();
  await navigation.getByRole("button", { name: "Text Studio" }).click();
  await page.getByLabel("Color mode").selectOption("gradient");
  await expect(
    page.getByLabel("Generated output", { exact: true }),
  ).toContainText("<#39d353>");
  const converter = navigation.getByRole("button", { name: "Command Converter" });
  await expect(converter).toBeHidden();
  await navigation.getByText("Advanced tools", { exact: true }).click();
  await navigation.getByRole("button", { name: "Command Converter" }).click();
  await page
    .getByLabel("Minecraft command")
    .fill("/give @p minecraft:wool 3 14");
  await page.getByRole("button", { name: "Convert /give command" }).click();
  await expect(page.getByLabel("Generated output", { exact: true })).toHaveText(
    "/give @p minecraft:red_wool 3",
  );
});

test("local preferences are opt-in and removable", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Minecraft Java version").selectOption("1.20.5");
  expect(
    await page.evaluate(() => localStorage.getItem("craftsyntax:version")),
  ).toBeNull();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Settings" })
    .click();
  const permission = page.getByLabel("Remember preferences on this device");
  await permission.check();
  expect(
    await page.evaluate(() => localStorage.getItem("craftsyntax:version")),
  ).toBe('"1.20.5"');
  await permission.uncheck();
  expect(
    await page.evaluate(() => localStorage.getItem("craftsyntax:version")),
  ).toBeNull();
});

for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
  test(`workspace fits ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Workspace overview" }),
    ).toBeVisible();
    if (width < 821) {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Item Generator" })
        .click();
    } else {
      await page.getByRole("button", { name: "Open Item Generator" }).click();
    }
    await expect(
      page.getByRole("heading", { name: "Item Generator" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("axe checks the workspace and item editor", async ({ page }) => {
  await page.goto("/");
  const check = () =>
    new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
  expect((await check()).violations).toEqual([]);
  await page.getByRole("button", { name: "Open Item Generator" }).click();
  await expect(page.getByLabel("Item identifier")).toBeVisible();
  expect((await check()).violations).toEqual([]);
});

test.describe("touchscreen phone", () => {
  test.use({ viewport: { width: 320, height: 750 }, hasTouch: true, isMobile: true });

  test("mobile item preview updates and incompatible output remains blocked", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open navigation" }).tap();
    await page
      .getByRole("dialog", { name: "Navigation" })
      .getByRole("button", { name: "Item Generator" })
      .tap();
    await expect(page.getByLabel("Custom display name")).toHaveCSS("font-size", "16px");
    await expect(page.getByLabel("Minecraft Java version")).toHaveCSS("font-size", "16px");
    await page.getByLabel("Custom display name").fill("Pocket Blade");
    await page.getByLabel("Force enchantment glint").check();
    await expect(page.getByText("Pocket Blade", { exact: true })).toBeVisible();
    await expect(
      page.getByLabel("Generated output", { exact: true }),
    ).toContainText("enchantment_glint_override=true");
    await page.getByLabel("Minecraft Java version").selectOption("1.20.4");
    await expect(
      page.getByText(/glint override require Java 1.20.5/),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Copy command" }),
    ).toBeDisabled();
    await page.getByLabel("Minecraft Java version").selectOption("1.20.5");
    await expect(
      page.getByLabel("Generated output", { exact: true }),
    ).toContainText("Pocket Blade");
    await expect(
      page.getByLabel("Generated output", { exact: true }),
    ).toContainText("enchantment_glint_override=true");
  });

  test("advanced tools stay out of the landing page and open from the mobile menu", async ({ page }) => {
    await page.goto("/");
    const home = page.getByRole("main");
    await expect(home.getByRole("button", { name: /Coordinate Calculator/ })).toBeVisible();
    await expect(home.getByRole("button", { name: /JSON Editor/ })).toHaveCount(0);
    await expect(home.getByRole("heading", { name: "Saved projects" })).toHaveCount(0);

    await page.getByRole("button", { name: "Open navigation" }).tap();
    const navigation = page.getByRole("dialog", { name: "Navigation" });
    await expect(navigation.getByRole("button", { name: "JSON Editor" })).toBeHidden();
    await navigation.getByText("Advanced tools", { exact: true }).tap();
    await navigation.getByRole("button", { name: "JSON Editor" }).tap();
    await expect(page.getByRole("heading", { name: "JSON Editor" })).toBeVisible();
  });

  test("Text Studio shows the live preview below the form", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open navigation" }).tap();
    await page.getByRole("dialog", { name: "Navigation" })
      .getByRole("button", { name: "Text Studio" }).tap();
    await page.getByLabel("Message text").fill("Hello Fox Jumping Over");
    await page.getByRole("button", { name: "Bold", exact: true }).tap();

    const formatting = page.locator("section").filter({ has: page.getByRole("heading", { name: "Text formatting" }) });
    const preview = page.locator("section").filter({ has: page.getByRole("heading", { name: "Message preview" }) });
    await expect(preview.getByText("Hello Fox Jumping Over")).toHaveCSS("font-weight", "700");
    const formBounds = await formatting.boundingBox();
    const previewBounds = await preview.boundingBox();
    expect(previewBounds!.y).toBeGreaterThanOrEqual(formBounds!.y + formBounds!.height);
    await expect(page.getByLabel("Generated output", { exact: true })).toContainText("<bold>Hello Fox Jumping Over</bold>");
  });

  test("MOTD preview and config follow the selected server software", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open navigation" }).tap();
    await page.getByRole("dialog", { name: "Navigation" })
      .getByRole("button", { name: "MOTD Generator" }).tap();
    await page.getByLabel("First line").fill("&#ff5555Polski serwer");
    await page.getByLabel("Second line (optional)").fill("Zapraszamy!");
    await expect(page.getByText("Polski serwer", { exact: true })).toHaveCSS("color", "rgb(255, 85, 85)");
    const output = page.getByLabel("Generated output", { exact: true });
    await expect(output).toContainText("<#ff5555>Polski serwer</#ff5555>");

    await page.getByLabel("Server software").selectOption("java");
    await expect(output).toHaveText(String.raw`motd=\u00a7cPolski serwer\u00a7r\nZapraszamy!`);
    await expect(page.getByText("Replace the motd setting in server.properties.")).toBeVisible();

    await page.getByLabel("Server software").selectOption("bungee");
    await expect(output).toHaveText(String.raw`motd: "&cPolski serwer&r\nZapraszamy!"`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
});

test("project files import into the matching editor and save a local copy", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Saved projects" })
    .click();
  const fileChooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project JSON" }).click();
  await (
    await fileChooser
  ).setFiles({
    name: "blade.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        schema: 1,
        name: "Imported blade",
        tool: "item",
        version: "1.20.5",
        state: { name: "From JSON" },
      }),
    ),
  });
  await expect(page.getByLabel("Custom display name")).toHaveValue("From JSON");
  await expect(
    page.getByText("Project imported and saved locally."),
  ).toBeVisible();
});

test("banner artwork renders to a PNG download", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Banner Studio" })
    .click();
  await page.getByRole("button", { name: "Add banner layer" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download banner PNG" }).click();
  const image = await download;
  expect(image.suggestedFilename()).toBe("craftsyntax-banner.png");
  expect(await image.failure()).toBeNull();
});

test("banner picker shows actual masks and edits layers visually", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: "Banner Studio" }).click();
  await page.getByText("New banner pattern", { exact: true }).click();
  await page.getByRole("textbox", { name: "Search new banner patterns" }).fill("creeper");
  const choice = page.getByRole("group", { name: "New banner pattern" }).getByRole("button", { name: "creeper", exact: true });
  await expect(choice.locator(".pattern-mask")).toHaveCSS("mask-image", /data:image\/png;base64,/);
  await choice.click();
  await page.getByRole("button", { name: "Add banner layer" }).click();
  await expect(page.getByLabel("Generated output", { exact: true })).toContainText("minecraft:creeper");
  await page.getByText("Layer 1 pattern", { exact: true }).click();
  await page.getByRole("group", { name: "Layer 1 pattern" }).getByRole("button", { name: "skull", exact: true }).click();
  await expect(page.getByLabel("Generated output", { exact: true })).toContainText("minecraft:skull");
  await page.getByLabel("Minecraft Java version").selectOption("1.7.10");
  await expect(page.getByText("No matching patterns for this version.").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Add banner layer" })).toBeDisabled();
});

test("item preview displays the selected Minecraft weapon sprite", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open Item Generator" }).click();
  const item = page.getByLabel("Item identifier");
  const sprite = page.locator(".slot img");
  await expect(sprite).toHaveAttribute("alt", "diamond sword");
  const original = await sprite.getAttribute("src");
  await item.fill("copper_sword");
  await expect(sprite).toHaveAttribute("alt", "copper sword");
  await expect(sprite).not.toHaveAttribute("src", original!);
  await item.fill("netherite_spear");
  await expect(sprite).toHaveAttribute("alt", "netherite spear");
  await page.getByLabel("Minecraft Java version").selectOption("1.7.10");
  await expect(page.locator(".slot .minecraft-texture-missing")).toBeVisible();
  await item.fill("diamond_sword");
  await expect(sprite).toHaveAttribute("alt", "diamond sword");
  await expect(sprite).not.toHaveAttribute("src", original!);
});
