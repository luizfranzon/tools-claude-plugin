import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { AppError } from "../../shared/errors";
import { savePng } from "./save-png";

test("grava os bytes do PNG e não sobrescreve arquivo existente", async () => {
  const dir = await mkdtemp(join(tmpdir(), "save-png-"));
  const path = join(dir, "node.png");
  await savePng(path, Buffer.from("primeiro").toString("base64"));
  await assert.rejects(savePng(path, Buffer.from("segundo").toString("base64")), AppError);
  assert.equal(await readFile(path, "utf8"), "primeiro");
  await rm(dir, { recursive: true });
});

test("recusa caminho relativo ou sem extensão .png", async () => {
  await assert.rejects(savePng("node.png", ""), AppError);
  await assert.rejects(savePng("/tmp/node.txt", ""), AppError);
});
