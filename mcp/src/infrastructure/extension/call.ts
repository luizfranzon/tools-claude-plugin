import { AppError } from "../../shared/errors";
import { logger } from "../../shared/logger";
import { BridgeServer } from "./bridge-server";
import { PendingCalls } from "./pending-calls";
import { describeStatus, EXPECTED_EXTENSION_VERSION, type ExtensionStatus } from "./version";

export const extensionPort = Number(process.env.MCP_EXTENSION_PORT ?? 17327);

const PORT_RANGE = 10;
const CALL_TIMEOUT_MS = 30_000;
const CONNECT_TIMEOUT_MS = 35_000;

const calls = new PendingCalls();
function reportHello(version?: string): void {
  if (version === EXPECTED_EXTENSION_VERSION) {
    logger.info(`Extensão do Chrome conectada (v${version})`);
    return;
  }
  logger.error(
    `Extensão do Chrome desatualizada: v${version ?? "desconhecida"}, esperada v${EXPECTED_EXTENSION_VERSION}. Recarregue em chrome://extensions.`,
  );
}

const bridge = new BridgeServer(calls, reportHello);

export const extensionStatus = (): ExtensionStatus => describeStatus(bridge.hasSocket, bridge.extensionVersion);

export async function startExtensionBridge(firstPort = extensionPort): Promise<number> {
  for (let port = firstPort; port < firstPort + PORT_RANGE; port++) {
    try {
      return await bridge.start(port);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") throw error;
    }
  }
  throw new AppError(`Portas ${firstPort}-${firstPort + PORT_RANGE - 1} da ponte do Chrome todas ocupadas.`);
}

export const stopExtensionBridge = () => bridge.stop();

async function ensureListening(): Promise<void> {
  if (bridge.listening) return;
  await startExtensionBridge();
}

async function ensureConnected(): Promise<void> {
  if (bridge.hasSocket) return;
  try {
    await bridge.waitForConnection(CONNECT_TIMEOUT_MS);
  } catch {
    throw new AppError("Extensão do Chrome não conectada. Ela está instalada e ativa?");
  }
}

export async function callExtension(method: string, params?: unknown, timeoutMs = CALL_TIMEOUT_MS): Promise<unknown> {
  await ensureListening();
  await ensureConnected();
  bridge.assertOpen();
  const { id, promise } = calls.register(method, timeoutMs);
  bridge.send({ id, method, params });
  return promise;
}
