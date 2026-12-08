export const BUFFER_SIZE = 150;
export const MAX_BODY_CHARS = 100_000;
const MAX_MESSAGE_CHARS = 1000;
const STACK_FRAMES = 3;
const CAPTURED_TYPES = new Set(["Fetch", "XHR", "Document"]);
const BASE64 = /(data:[\w.+/-]+;base64,)?(?:[A-Za-z0-9+/]|\\\/){200,}={0,2}/g;

export const stripBase64 = (text) => text.replace(BASE64, (match) => `[base64 removido, ${match.length} chars]`);

function toBody(text) {
  const clean = stripBase64(text);
  return { text: clean.slice(0, MAX_BODY_CHARS), length: clean.length };
}

const lowerKeys = (headers = {}) => Object.fromEntries(Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]));

function describeArg(arg) {
  if ("value" in arg) return typeof arg.value === "string" ? arg.value : JSON.stringify(arg.value);
  const properties = arg.subtype === "error" ? undefined : arg.preview?.properties;
  if (!properties) return arg.description ?? arg.unserializableValue ?? arg.type;
  const isArray = arg.subtype === "array";
  const items = properties.map(({ name, value }) => (isArray ? value : `${name}: ${value}`));
  if (arg.preview.overflow) items.push("…");
  const list = items.join(", ");
  return isArray ? `[${list}]` : `{${list}}`;
}

function describeFrames(stackTrace) {
  const frames = stackTrace?.callFrames?.slice(0, STACK_FRAMES) ?? [];
  return frames.map((frame) => `${frame.functionName || "<anônima>"} (${frame.url}:${frame.lineNumber + 1}:${frame.columnNumber + 1})`);
}

const CONSOLE_LEVELS = { error: "error", assert: "error", warning: "warn" };
const BROWSER_LEVELS = { error: "error", warning: "warn" };

function exceptionText({ text, exception }) {
  if (!exception?.description) return [text, exception?.value].filter(Boolean).join(" ");
  const [withoutStack] = exception.description.split("\n    at ");
  return text.includes("(in promise)") ? `(in promise) ${withoutStack}` : withoutStack;
}

const messageReaders = {
  "Runtime.consoleAPICalled": ({ type, args, stackTrace }) => ({
    level: CONSOLE_LEVELS[type] ?? "info",
    text: args.map(describeArg).join(" "),
    stackTrace,
  }),
  "Runtime.exceptionThrown": ({ exceptionDetails }) => ({
    level: "error",
    text: exceptionText(exceptionDetails),
    stackTrace: exceptionDetails.stackTrace,
  }),
  "Log.entryAdded": ({ entry }) => ({
    level: BROWSER_LEVELS[entry.level] ?? "info",
    text: [entry.text, entry.url].filter(Boolean).join(" "),
    stackTrace: entry.stackTrace,
  }),
};

export function createCapture({ attach, detach, send }) {
  const tabs = new Map();
  let nextId = 1;

  async function enable(tabId, state) {
    await attach(tabId);
    for (const domain of ["Network", "Runtime", "Log"]) await send(tabId, `${domain}.enable`);
    if (tabs.get(tabId) !== state) await detach(tabId);
  }

  async function ensure(tabId) {
    const current = tabs.get(tabId);
    if (current) {
      await current.ready;
      return false;
    }
    const state = { requests: [], messages: [], pending: new Map(), extraHeaders: new Map(), redirects: new Map() };
    tabs.set(tabId, state);
    state.ready = enable(tabId, state);
    try {
      await state.ready;
    } catch (error) {
      tabs.delete(tabId);
      throw error;
    }
    return true;
  }

  function addMessage(state, { level, text, stackTrace }) {
    const clean = stripBase64(text).slice(0, MAX_MESSAGE_CHARS);
    const last = state.messages.at(-1);
    if (last?.level === level && last.text === clean) {
      last.count++;
      return;
    }
    const stack = level === "error" ? describeFrames(stackTrace) : [];
    state.messages.push({ level, text: clean, stack, count: 1 });
    if (state.messages.length > BUFFER_SIZE) state.messages.shift();
  }

  function addExtraHeaders(state, requestId, side, headers) {
    const entry = state.pending.get(requestId);
    if (entry) {
      Object.assign(entry[side], lowerKeys(headers));
      return;
    }
    const stashed = state.extraHeaders.get(requestId) ?? {};
    stashed[side] = lowerKeys(headers);
    state.extraHeaders.set(requestId, stashed);
    if (state.extraHeaders.size > BUFFER_SIZE) state.extraHeaders.delete(state.extraHeaders.keys().next().value);
  }

  function addResponseExtraHeaders(state, { requestId, headers, statusCode }) {
    const redirected = state.redirects.get(requestId);
    // O Chrome pode entregar os headers do redirect depois de já ter anunciado a requisição seguinte.
    if (redirected && statusCode >= 300 && statusCode < 400) {
      state.redirects.delete(requestId);
      Object.assign(redirected.responseHeaders, lowerKeys(headers));
      return;
    }
    addExtraHeaders(state, requestId, "responseHeaders", headers);
  }

  function setResponse(entry, response) {
    entry.status = response.status;
    entry.mimeType = response.mimeType;
    entry.responseHeaders = { ...lowerKeys(response.headers), ...entry.responseHeaders };
  }

  async function addRequest(tabId, state, { requestId, request, type, redirectResponse }) {
    const previous = state.pending.get(requestId);
    if (previous && redirectResponse) {
      setResponse(previous, redirectResponse);
      state.redirects.set(requestId, previous);
    }
    if (!CAPTURED_TYPES.has(type)) return;
    const stashed = state.extraHeaders.get(requestId);
    state.extraHeaders.delete(requestId);
    const entry = {
      id: nextId++,
      requestId,
      method: request.method,
      url: stripBase64(request.url),
      requestHeaders: { ...lowerKeys(request.headers), ...stashed?.requestHeaders },
      responseHeaders: { ...stashed?.responseHeaders },
    };
    if (request.postData) entry.payload = toBody(request.postData);
    state.pending.set(requestId, entry);
    state.requests.push(entry);
    if (state.requests.length > BUFFER_SIZE) {
      const evicted = state.requests.shift();
      if (state.pending.get(evicted.requestId) === evicted) state.pending.delete(evicted.requestId);
    }
    if (request.postData || !request.hasPostData) return;
    const { postData } = await send(tabId, "Network.getRequestPostData", { requestId });
    entry.payload = toBody(postData);
  }

  async function finishRequest(tabId, state, { requestId, encodedDataLength }) {
    const entry = state.pending.get(requestId);
    if (!entry) return;
    const { body, base64Encoded } = await send(tabId, "Network.getResponseBody", { requestId });
    entry.response = base64Encoded
      ? toBody(`[binário removido, ${entry.mimeType}, ${encodedDataLength} bytes]`)
      : toBody(body);
  }

  function failRequest(state, { requestId, errorText, blockedReason, corsErrorStatus, canceled }) {
    const entry = state.pending.get(requestId);
    if (!entry) return;
    const reasons = [canceled && "cancelada", errorText, blockedReason, corsErrorStatus?.corsError];
    entry.error = reasons.filter(Boolean).join(", ");
  }

  const networkHandlers = {
    "Network.requestWillBeSent": addRequest,
    "Network.requestWillBeSentExtraInfo": (_tabId, state, { requestId, headers }) =>
      addExtraHeaders(state, requestId, "requestHeaders", headers),
    "Network.responseReceivedExtraInfo": (_tabId, state, params) => addResponseExtraHeaders(state, params),
    "Network.responseReceived": (_tabId, state, { requestId, response }) => {
      const entry = state.pending.get(requestId);
      if (entry) setResponse(entry, response);
    },
    "Network.loadingFinished": finishRequest,
    "Network.loadingFailed": (_tabId, state, params) => failRequest(state, params),
  };

  async function onEvent(tabId, method, params) {
    const state = tabs.get(tabId);
    if (!state) return;
    const readMessage = messageReaders[method];
    if (readMessage) return addMessage(state, readMessage(params));
    try {
      await networkHandlers[method]?.(tabId, state, params);
    } catch {
      // O Chrome recusa devolver corpo de respostas vazias, redirecionadas ou já descartadas.
    }
  }

  const summarize = ({ id, method, url, status, error }) => ({ id, method, url, status, error });

  async function network(tabId, ids) {
    const startedNow = await ensure(tabId);
    const { requests } = tabs.get(tabId);
    if (!ids) return { startedNow, requests: requests.map(summarize) };
    return { startedNow, requests: requests.filter((entry) => ids.includes(entry.id)) };
  }

  async function consoleMessages(tabId) {
    const startedNow = await ensure(tabId);
    return { startedNow, messages: tabs.get(tabId).messages };
  }

  const drop = (tabId) => tabs.delete(tabId);

  async function stop() {
    const tabIds = [...tabs.keys()];
    tabs.clear();
    await Promise.all(tabIds.map(detach));
  }

  return { ensure, onEvent, network, console: consoleMessages, drop, stop };
}
