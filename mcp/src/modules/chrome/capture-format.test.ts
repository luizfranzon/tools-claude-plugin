import assert from "node:assert/strict";
import { test } from "node:test";
import { formatConsole, formatRequestDetails, formatRequestList } from "./capture-format";

const requests = [
  { id: 1, method: "GET", url: "https://api/users", status: 200 },
  { id: 2, method: "POST", url: "https://api/users", status: 422 },
  { id: 3, method: "GET", url: "https://api/jobs", error: "net::ERR_FAILED" },
];

test("lista só as requisições que passam pelos filtros", () => {
  const byStatus = formatRequestList(requests, false, { status: "4xx", limit: 50 });
  assert.equal(byStatus, "#2 POST 422 https://api/users");
  const failed = formatRequestList(requests, false, { status: "failed", method: "get", url: "jobs", limit: 50 });
  assert.equal(failed, "#3 GET falhou (net::ERR_FAILED) https://api/jobs");
});

test("avisa quando o limit corta a listagem", () => {
  const output = formatRequestList(requests, false, { limit: 1 });
  assert.match(output, /^Mostrando 1 de 3/);
  assert.match(output, /#3/);
});

test("detalhe esconde headers de ruído, mantém segredos e corta o corpo", () => {
  const detailed = {
    ...requests[0]!,
    requestHeaders: { "user-agent": "Chrome", authorization: "Bearer abc" },
    response: { text: "abcdef", length: 10 },
  };
  const output = formatRequestDetails([detailed], [1, 9], { maxBodyChars: 3 });
  assert.match(output, /authorization: Bearer abc/);
  assert.doesNotMatch(output, /user-agent/);
  assert.match(output, /abc…\(\+7 chars\)/);
  assert.match(output, /#9 não está no buffer/);
});

test("filtra o console por nível", () => {
  const messages = [
    { level: "info" as const, text: "oi", stack: [], count: 1 },
    { level: "error" as const, text: "quebrou", stack: ["f (a.js:1:1)"], count: 2 },
  ];
  const output = formatConsole(messages, false, { level: ["error"], limit: 50 });
  assert.equal(output, "[error] quebrou (x2)\n    at f (a.js:1:1)");
});
