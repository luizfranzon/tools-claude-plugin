import assert from "node:assert/strict";
import { test } from "node:test";
import { BUFFER_SIZE, createCapture, stripBase64 } from "./capture.js";

async function startedCapture(replies = {}) {
  const detached = [];
  const capture = createCapture({
    attach: async () => {},
    detach: async (tabId) => detached.push(tabId),
    send: async (_tabId, method) => replies[method] ?? {},
  });
  await capture.ensure(1);
  return { capture, detached };
}

const willBeSent = (requestId, type = "Fetch", extra = {}) => ({
  requestId,
  type,
  request: { url: `https://api/${requestId}`, method: "GET", headers: {} },
  ...extra,
});

test("guarda só Fetch, XHR e Document", async () => {
  const { capture } = await startedCapture();
  for (const type of ["Fetch", "XHR", "Document", "Image", "Script"]) {
    await capture.onEvent(1, "Network.requestWillBeSent", willBeSent(type, type));
  }
  const { requests } = await capture.network(1);
  assert.deepEqual(requests.map((request) => request.url), ["https://api/Fetch", "https://api/XHR", "https://api/Document"]);
});

test("mantém apenas as requisições mais recentes quando o buffer enche", async () => {
  const { capture } = await startedCapture();
  for (let index = 0; index <= BUFFER_SIZE; index++) {
    await capture.onEvent(1, "Network.requestWillBeSent", willBeSent(String(index)));
  }
  const { requests } = await capture.network(1);
  assert.equal(requests.length, BUFFER_SIZE);
  assert.equal(requests[0].url, "https://api/1");
});

test("detalhe junta headers extras, status e corpo", async () => {
  const { capture } = await startedCapture({ "Network.getResponseBody": { body: '{"ok":true}' } });
  await capture.onEvent(1, "Network.requestWillBeSentExtraInfo", { requestId: "a", headers: { Cookie: "s=1" } });
  await capture.onEvent(1, "Network.requestWillBeSent", willBeSent("a"));
  await capture.onEvent(1, "Network.responseReceived", { requestId: "a", response: { status: 201, headers: {} } });
  await capture.onEvent(1, "Network.loadingFinished", { requestId: "a" });
  const [{ id }] = (await capture.network(1)).requests;
  const [detail] = (await capture.network(1, [id])).requests;
  assert.equal(detail.status, 201);
  assert.equal(detail.requestHeaders.cookie, "s=1");
  assert.equal(detail.response.text, '{"ok":true}');
});

test("redirecionamento fecha a requisição anterior com o status dela", async () => {
  const { capture } = await startedCapture();
  await capture.onEvent(1, "Network.requestWillBeSent", willBeSent("a"));
  const redirect = willBeSent("a", "Fetch", { redirectResponse: { status: 302, headers: {} } });
  await capture.onEvent(1, "Network.requestWillBeSent", redirect);
  const { requests } = await capture.network(1);
  assert.deepEqual(requests.map((request) => request.status), [302, undefined]);
});

test("headers de redirect que chegam atrasados ficam na requisição redirecionada", async () => {
  const { capture } = await startedCapture();
  await capture.onEvent(1, "Network.requestWillBeSent", willBeSent("a"));
  const redirect = willBeSent("a", "Fetch", { redirectResponse: { status: 302, headers: {} } });
  await capture.onEvent(1, "Network.requestWillBeSent", redirect);
  await capture.onEvent(1, "Network.responseReceivedExtraInfo", { requestId: "a", statusCode: 302, headers: { location: "/b" } });
  const { requests } = await capture.network(1);
  const [first, second] = (await capture.network(1, requests.map((request) => request.id))).requests;
  assert.equal(first.responseHeaders.location, "/b");
  assert.equal(second.responseHeaders.location, undefined);
});

test("marca base64 como removido, inclusive dentro de JSON", () => {
  const encoded = "QUJD".repeat(100);
  assert.equal(stripBase64(`{"foto":"${encoded}"}`), '{"foto":"[base64 removido, 400 chars]"}');
});

test("classifica o nível e agrupa mensagens iguais seguidas", async () => {
  const { capture } = await startedCapture();
  const log = (type, value) => capture.onEvent(1, "Runtime.consoleAPICalled", { type, args: [{ type: "string", value }] });
  await log("log", "oi");
  await log("log", "oi");
  await log("warning", "cuidado");
  await capture.onEvent(1, "Runtime.exceptionThrown", {
    exceptionDetails: { text: "Uncaught (in promise)", exception: { description: "Error: x\n    at f (a.js:1:1)" } },
  });
  const { messages } = await capture.console(1);
  assert.deepEqual(
    messages.map(({ level, text, count }) => [level, text, count]),
    [["info", "oi", 2], ["warn", "cuidado", 1], ["error", "(in promise) Error: x", 1]],
  );
});

test("parar a captura solta as abas e apaga o que foi guardado", async () => {
  const { capture, detached } = await startedCapture();
  await capture.onEvent(1, "Network.requestWillBeSent", willBeSent("a"));
  await capture.stop();
  assert.deepEqual(detached, [1]);
  assert.deepEqual(await capture.network(1), { startedNow: true, requests: [] });
});
