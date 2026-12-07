const PORTS = Array.from({ length: 10 }, (_, index) => 17327 + index);
const VERSION = "0.2.0";

const sockets = new Map();

const summarize = ({ id, windowId, active, url, title }) => ({ id, windowId, active, url, title });

async function listTabs() {
  const tabs = await chrome.tabs.query({});
  return tabs.map(summarize);
}

async function openTab({ url }) {
  const { id, windowId, title } = await chrome.tabs.create({ url, active: false });
  return { id, windowId, active: false, url, title };
}

async function attachDebugger(tabId) {
  try {
    await chrome.debugger.attach({ tabId }, "1.3");
  } catch (error) {
    if (!/already attached/i.test(error.message)) throw error;
  }
}

async function cdp({ tabId, method, params }) {
  await attachDebugger(tabId);
  return chrome.debugger.sendCommand({ tabId }, method, params);
}

const handlers = { tabs: listTabs, openTab, cdp };

const send = (ws, payload) => ws.send(JSON.stringify(payload));

async function dispatch(ws, { id, method, params }) {
  try {
    const handler = handlers[method];
    if (!handler) throw new Error(`Método desconhecido: ${method}`);
    send(ws, { id, result: await handler(params) });
  } catch (error) {
    send(ws, { id, error: error?.message ?? String(error) });
  }
}

function connect(port) {
  if (sockets.get(port)?.readyState <= WebSocket.OPEN) return;
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  sockets.set(port, ws);
  ws.onopen = () => send(ws, { type: "hello", version: VERSION });
  ws.onmessage = ({ data }) => dispatch(ws, JSON.parse(data));
}

const connectAll = () => PORTS.forEach(connect);

function keepAlive() {
  for (const ws of sockets.values()) {
    if (ws.readyState === WebSocket.OPEN) send(ws, { type: "ping" });
  }
}

setInterval(keepAlive, 20000);
setInterval(connectAll, 5000);
chrome.alarms.create("reconnect", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(connectAll);
connectAll();
