import { z } from "zod";
import { defineTool, ToolResult } from "../../core/tool";
import { figmaTab } from "./figma-tab";
import { parseFigmaUrl, resolveNodeId } from "./figma-url";
import { assertExtracted, exportFromTab } from "./run-extraction";
import { savePng } from "./save-png";

export const figmaExportImageTool = defineTool({
  name: "figma_export_image",
  title: "Exportar um node do Figma como PNG",
  description:
    "Exporta um node do Figma como PNG pelo Chrome do usuário. Sem savePath, devolve a imagem na resposta (lado maior ≤ 1024px). " +
    "Com savePath, grava o arquivo em escala 1x e devolve só o caminho.",
  input: {
    url: z.string().describe("URL do Figma com node-id, ex.: https://www.figma.com/design/KEY/Nome?node-id=84-1618"),
    nodeId: z.string().optional().describe("Outro node do mesmo arquivo (ex.: 84:1700); sobrepõe o node-id da URL"),
    scale: z.number().min(0.01).max(4).optional().describe("Escala da exportação, ex.: 2 para @2x"),
    savePath: z.string().optional().describe("Caminho absoluto .png onde salvar; não sobrescreve arquivo existente"),
  },
  async execute({ url, nodeId, scale, savePath }) {
    const target = parseFigmaUrl(url);
    const id = resolveNodeId(nodeId, target);
    const tabId = await figmaTab(url, target.fileKey);
    const fileScale = savePath ? (scale ?? 1) : scale;
    const raw = await exportFromTab(tabId, { nodeId: id, scale: fileScale });
    assertExtracted(raw, id, target.fileKey);
    const image = raw.image!;
    if (!savePath) return new ToolResult(`node ${id}`, [{ data: image, mimeType: "image/png" }]);
    await savePng(savePath, image);
    return `node ${id} salvo em ${savePath}`;
  },
});
