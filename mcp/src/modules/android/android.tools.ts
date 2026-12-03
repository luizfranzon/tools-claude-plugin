import { z } from "zod";
import { defineTool, ToolResult } from "../../core/tool";
import { withDevices, withWebView } from "./android-webview";

const pid = z
  .number()
  .int()
  .optional()
  .describe("pid da WebView, obtido com android_webviews. Opcional quando só há uma aberta.");

export const androidWebViewsTool = defineTool({
  name: "android_webviews",
  description:
    "Lista as WebViews depuráveis dos apps abertos nos devices Android conectados via adb (o mesmo que o chrome://inspect mostra). " +
    "Só aparecem apps buildados com debug de WebView habilitado.",
  input: {},
  execute: () =>
    withDevices(async (devices) =>
      devices.map((device) => ({
        serial: device.serial(),
        model: device.model(),
        webViews: device.webViews().map((webView) => ({ pkg: webView.pkg(), pid: webView.pid() })),
      })),
    ),
});

export const androidEvalTool = defineTool({
  name: "android_eval",
  description:
    "Executa uma expressão JavaScript na WebView de um app Android (via adb/CDP) e devolve o valor serializado em JSON, junto com a URL atual. " +
    "Promises são aguardadas. Devolva só o necessário: o resultado inteiro volta para o contexto.",
  input: {
    pid,
    expression: z.string().describe("Expressão JS, ex.: document.title ou (async () => { ... })()"),
  },
  execute: ({ pid, expression }) =>
    withWebView(pid, async (webView) => {
      const page = await webView.page();
      return { url: page.url(), value: await page.evaluate(expression) };
    }),
});

export const androidScreenshotTool = defineTool({
  name: "android_screenshot",
  description: "Tira um screenshot da tela do device Android onde está a WebView do app (via adb screencap).",
  input: { pid },
  execute: ({ pid }) =>
    withWebView(pid, async (webView, device) => {
      // Page.captureScreenshot (CDP) trava em WebView Android parada, esperando um frame novo.
      const png = await device.screenshot();
      return new ToolResult(`${webView.pkg()} (pid ${webView.pid()})`, [{ data: png.toString("base64"), mimeType: "image/png" }]);
    }),
});
