import assert from "node:assert/strict";
import { test } from "node:test";
import { generateMotd } from "../src/motd.ts";

test("Velocity quotes config values and preserves RGB, styles and two lines", () => {
  const motd = generateMotd('&lHello "<tag>" \\', "Żółw 🐢", "velocity");
  assert.equal(
    JSON.parse(motd.config.slice("motd = ".length)),
    '<bold>Hello "\\<tag>" \\\\</bold>\nŻółw 🐢',
  );
  assert.equal(generateMotd("&#39d353Hello", "", "velocity").config,
    'motd = "<#39d353>Hello</#39d353>"');
});

test("Java properties escape whitespace, formatting and Unicode", () => {
  const motd = generateMotd("  &#ff5555Hi \\", "Ż🐢", "java");
  assert.equal(motd.lines[0][1].color, "red");
  assert.equal(motd.config,
    String.raw`motd=\ \ \u00a7cHi \\\u00a7r\n\u017b\ud83d\udc22`);
});

test("Bungee listener output preserves quotes and resets color across lines", () => {
  const motd = generateMotd('&a"Lobby"', "Plain #2", "bungee");
  assert.equal(JSON.parse(motd.config.slice("motd: ".length)), '&a"Lobby"&r\nPlain #2');
});

test("only visible text within the two MOTD lines can be exported", () => {
  assert.throws(() => generateMotd("&a", " ", "java"), /at least one/);
  assert.throws(() => generateMotd("a\nb", "", "velocity"), /separately/);
  assert.equal(generateMotd("", "&aSecond", "bungee").lines.length, 2);
});
