import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type IO, run } from "../src/run.ts";

const tools = Bun.which("rsvg-convert") !== null && Bun.which("magick") !== null;

async function renderDark(source: string): Promise<string> {
  let svg = "";
  const io: IO = {
    readStdin: async () => source,
    readFile: async () => {
      throw new Error("unexpected readFile");
    },
    writeFile: async () => {},
    stdout: (data) => {
      svg += data;
    },
    stderr: () => {},
  };
  expect(await run(["-t", "dark"], io)).toBe(0);
  return svg;
}

async function pixel(png: string, x: number, y: number): Promise<string> {
  const proc = Bun.spawn(["magick", png, "-format", `%[hex:p{${x},${y}}]`, "info:"], {
    stdout: "pipe",
  });
  return (await new Response(proc.stdout).text()).trim().slice(0, 6).toLowerCase();
}

test.skipIf(!tools)("rsvg-convert draws -t dark output in the dark colors, not black", async () => {
  const source = await Bun.file(new URL("fixtures/diagrams/sequence.mmd", import.meta.url)).text();
  const svg = await renderDark(source);
  const dir = await mkdtemp(join(tmpdir(), "pele-rasterize-"));
  await Bun.write(join(dir, "dark.svg"), svg);

  const convert = Bun.spawn(["rsvg-convert", "-o", join(dir, "dark.png"), join(dir, "dark.svg")]);
  expect(await convert.exited).toBe(0);

  const box = /pele-actor-participant[^"]*"[^>]*><rect x="([\d.]+)" y="([\d.]+)"/.exec(svg);
  expect(box).not.toBeNull();
  const offset = /<g transform="translate\(([\d.]+),([\d.]+)\)">/.exec(svg);
  expect(offset).not.toBeNull();
  const boxX = Math.round(Number(offset![1]) + Number(box![1]) + 8);
  const boxY = Math.round(Number(offset![2]) + Number(box![2]) + 8);
  expect(await pixel(join(dir, "dark.png"), 1, 1)).toBe("100f0f");
  expect(await pixel(join(dir, "dark.png"), boxX, boxY)).toBe("1c1b1a");
  await rm(dir, { recursive: true, force: true });
});
