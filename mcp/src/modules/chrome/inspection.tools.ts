import { z } from "zod";
import { defineTool } from "../../core/tool";
import { capturedConsole, capturedRequests } from "../../infrastructure/extension/bridge";
import { formatConsole, formatRequestDetails, formatRequestList } from "./capture-format";

const tabId = z.number().int().describe("id da aba, obtido com chrome_tabs");
const limit = z.number().int().min(1).max(150).default(50).describe("Quantos itens mais recentes devolver (default 50)");

export const chromeConsoleTool = defineTool({
  name: "chrome_console",
  description:
    "Mostra as mensagens de console de uma aba do Chrome: console.*, exceções não tratadas, promises rejeitadas e avisos do navegador. " +
    "Guarda as últimas 150 por aba.",
  input: {
    tabId,
    level: z
      .array(z.enum(["error", "warn", "info"]))
      .optional()
      .describe("Níveis desejados (default: todos). info inclui console.log e console.debug"),
    text: z.string().optional().describe("Só mensagens que contêm este trecho"),
    limit,
  },
  async execute({ tabId, ...filters }) {
    const { messages, startedNow } = await capturedConsole(tabId);
    return formatConsole(messages, startedNow, filters);
  },
});

export const chromeNetworkTool = defineTool({
  name: "chrome_network",
  description:
    "Mostra as requisições (Fetch, XHR e Document) de uma aba do Chrome; guarda as últimas 150 por aba. " +
    "Sem ids, lista uma linha por requisição (#id, método, status, URL). Com ids, devolve headers, payload e response delas. " +
    "Os dados incluem tokens e cookies reais do usuário.",
  input: {
    tabId,
    ids: z.array(z.number().int()).min(1).optional().describe("#id das requisições a detalhar, obtidos na listagem"),
    url: z.string().optional().describe("Listagem: só URLs que contêm este trecho"),
    method: z.string().optional().describe("Listagem: método HTTP, ex.: POST"),
    status: z
      .string()
      .regex(/^(\d{3}|[1-5]xx|failed)$/)
      .optional()
      .describe("Listagem: 404, 4xx ou failed (erro de rede, CORS, cancelada)"),
    limit,
    maxBodyChars: z
      .number()
      .int()
      .min(1)
      .max(100_000)
      .default(4000)
      .describe("Detalhe: tamanho máximo de payload e response (default 4000)"),
    allHeaders: z.boolean().optional().describe("Detalhe: inclui também os headers de ruído (sec-*, user-agent etc.)"),
  },
  async execute({ tabId, ids, maxBodyChars, allHeaders, ...filters }) {
    const { requests, startedNow } = await capturedRequests(tabId, ids);
    if (ids) return formatRequestDetails(requests, ids, { maxBodyChars, allHeaders });
    return formatRequestList(requests, startedNow, filters);
  },
});
