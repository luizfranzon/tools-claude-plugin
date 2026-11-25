import assert from "node:assert/strict";
import { test } from "node:test";
import { AppError } from "../../shared/errors";
import { parseJson3 } from "./json3";
import { formatSegments, formatTimestamp } from "./subtitle-format";
import { extractVideoId } from "./youtube-url";

const ID = "dQw4w9WgXcQ";

test("extrai o ID de todas as formas de URL e do ID puro", () => {
  for (const input of [
    ID,
    `https://www.youtube.com/watch?v=${ID}&t=10s`,
    `https://youtu.be/${ID}?si=x`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
  ]) {
    assert.equal(extractVideoId(input), ID);
  }
});

test("recusa entradas que não são do YouTube", () => {
  for (const input of ["nada", "https://evil.com/watch?v=" + ID, "https://www.youtube.com/watch?v=curto"]) {
    assert.throws(() => extractVideoId(input), AppError);
  }
});

test("formata timestamps em SRT (vírgula) e VTT (ponto)", () => {
  assert.equal(formatTimestamp(3_723_045, ","), "01:02:03,045");
  assert.equal(formatTimestamp(3_723_045, "."), "01:02:03.045");
});

test("json3: junta segs, ignora eventos vazios e quebras de linha", () => {
  const body = JSON.stringify({
    events: [
      { tStartMs: 1000 },
      { tStartMs: 1200, dDurationMs: 800, segs: [{ utf8: "All right,\nso" }, { utf8: " here" }] },
      { tStartMs: 2000, segs: [{ utf8: "\n" }] },
    ],
  });
  assert.deepEqual(parseJson3(body), [{ text: "All right, so here", startMs: 1200, endMs: 2000 }]);
});

test("gera SRT, VTT, TXT e JSON", () => {
  const segments = [
    { text: "Olá", startMs: 0, endMs: 1500 },
    { text: "mundo", startMs: 1500, endMs: 3000 },
  ];
  assert.equal(
    formatSegments(segments, "SRT"),
    "1\n00:00:00,000 --> 00:00:01,500\nOlá\n\n2\n00:00:01,500 --> 00:00:03,000\nmundo",
  );
  assert.ok(formatSegments(segments, "VTT").startsWith("WEBVTT\n\n00:00:00.000 --> 00:00:01.500\nOlá"));
  assert.equal(formatSegments(segments, "TXT"), "Olá\nmundo");
  assert.deepEqual(JSON.parse(formatSegments(segments, "JSON"))[1], { text: "mundo", start: 1500, end: 3000, duration: 1500 });
});
