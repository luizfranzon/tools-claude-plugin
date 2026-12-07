import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type AddressInfo } from "node:net";
import { test } from "node:test";
import { startExtensionBridge, stopExtensionBridge } from "./bridge";

test("sobe na próxima porta livre quando a primeira está ocupada", async () => {
  const other = createServer().listen(0, "127.0.0.1");
  await once(other, "listening");
  const busy = (other.address() as AddressInfo).port;

  const port = await startExtensionBridge(busy);

  assert.ok(port > busy && port < busy + 10);
  await stopExtensionBridge();
  other.close();
});
