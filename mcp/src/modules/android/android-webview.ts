import { _android, type AndroidDevice, type AndroidWebView } from "playwright-core";
import { AppError } from "../../shared/errors";

interface WebViewLike {
  pid(): number;
  pkg(): string;
}

export function pickWebView<T extends WebViewLike>(webViews: T[], pid: number | undefined): T {
  const available = webViews.map((webView) => `${webView.pkg()} (pid ${webView.pid()})`).join(", ");
  if (!webViews.length) {
    throw new AppError("Nenhuma WebView depurável aberta. Abra o app (build debug) no device conectado via adb.");
  }
  if (pid !== undefined) {
    const found = webViews.find((webView) => webView.pid() === pid);
    if (!found) throw new AppError(`pid ${pid} não encontrado. Disponíveis: ${available}.`);
    return found;
  }
  if (webViews.length > 1) throw new AppError(`Mais de uma WebView aberta; informe o pid. Disponíveis: ${available}.`);
  return webViews[0]!;
}

async function connectDevices(): Promise<AndroidDevice[]> {
  try {
    return await _android.devices({ omitDriverInstall: true });
  } catch (error) {
    throw new AppError(`Não consegui falar com o adb (rode "adb devices"): ${(error as Error).message}`);
  }
}

export async function withDevices<T>(fn: (devices: AndroidDevice[]) => Promise<T>): Promise<T> {
  const devices = await connectDevices();
  try {
    return await fn(devices);
  } finally {
    await Promise.all(devices.map((device) => device.close()));
  }
}

export const withWebView = <T>(
  pid: number | undefined,
  fn: (webView: AndroidWebView, device: AndroidDevice) => Promise<T>,
): Promise<T> =>
  withDevices(async (devices) => {
    const webViews = devices.flatMap((device) => device.webViews());
    const webView = pickWebView(webViews, pid);
    const device = devices.find((candidate) => candidate.webViews().includes(webView))!;
    return fn(webView, device);
  });
