import { evaluate } from "../../infrastructure/extension/bridge";
import { AppError } from "../../shared/errors";
import { PAGE_SCRIPT } from "./page/page-script.generated";
import type { ExtractOptions, RawExtraction } from "./page/types";

const EXTRACT_TIMEOUT_MS = 120_000;

async function runInPage(tabId: number, fn: "extractInPage" | "exportNodeInPage", opts: object): Promise<RawExtraction> {
  const expression = `(() => {\n${PAGE_SCRIPT}\nreturn FigmaPage.${fn}(${JSON.stringify(opts)});\n})()`;
  return (await evaluate(tabId, expression, EXTRACT_TIMEOUT_MS)) as RawExtraction;
}

export const extractFromTab = (tabId: number, opts: ExtractOptions) => runInPage(tabId, "extractInPage", opts);

export const exportFromTab = (tabId: number, opts: { nodeId: string; scale?: number }) =>
  runInPage(tabId, "exportNodeInPage", opts);

export function assertExtracted(raw: RawExtraction, nodeId: string, fileKey: string): void {
  if (raw.error === "no-figma") {
    throw new AppError("Não achei a Plugin API do Figma na aba (nem global, nem a VM interna do Inspect). O Figma pode ter mudado o bundle.");
  }
  if (raw.error === "not-found") throw new AppError(`Node ${nodeId} não encontrado no arquivo ${fileKey}.`);
}
