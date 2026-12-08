import type { CapturedBody, CapturedRequest, ConsoleMessage } from "../../infrastructure/extension/bridge";

const NOISE_HEADERS =
  /^(:|sec-|accept($|-)|user-agent$|connection$|keep-alive$|host$|referer$|dnt$|pragma$|priority$|upgrade-insecure-requests$|date$|server$|vary$|alt-svc$|nel$|report-to$|transfer-encoding$|strict-transport-security$|x-content-type-options$|x-frame-options$|x-xss-protection$)/;

const STARTED_NOW = "Captura iniciada agora nesta aba; recarregue a página ou repita a ação.";

export interface RequestFilters {
  url?: string;
  method?: string;
  status?: string;
  limit: number;
}

export interface ConsoleFilters {
  level?: ConsoleMessage["level"][];
  text?: string;
  limit: number;
}

export interface DetailOptions {
  maxBodyChars: number;
  allHeaders?: boolean;
}

function matchesStatus({ status, error }: CapturedRequest, wanted: string): boolean {
  if (wanted === "failed") return error !== undefined;
  if (wanted.endsWith("xx")) return String(status ?? "").startsWith(wanted[0]!);
  return String(status) === wanted;
}

function outcome({ status, error }: CapturedRequest): string {
  if (error) return [status, `falhou (${error})`].filter(Boolean).join(" ");
  return String(status ?? "pendente");
}

const requestLine = (request: CapturedRequest) => `#${request.id} ${request.method} ${outcome(request)} ${request.url}`;

function listing(lines: string[], total: number, startedNow: boolean, emptyText: string): string {
  const parts = lines.length ? [...lines] : [emptyText];
  if (total > lines.length) parts.unshift(`Mostrando ${lines.length} de ${total} (aumente limit para ver mais).`);
  if (startedNow) parts.push(STARTED_NOW);
  return parts.join("\n");
}

export function formatRequestList(requests: CapturedRequest[], startedNow: boolean, filters: RequestFilters): string {
  const { url, method, status, limit } = filters;
  const matching = requests.filter(
    (request) =>
      (!url || request.url.includes(url)) &&
      (!method || request.method === method.toUpperCase()) &&
      (!status || matchesStatus(request, status)),
  );
  const lines = matching.slice(-limit).map(requestLine);
  return listing(lines, matching.length, startedNow, "Nenhuma requisição capturada com esses filtros.");
}

function headerLines(headers: Record<string, string> = {}, allHeaders?: boolean): string {
  const entries = Object.entries(headers);
  const relevant = allHeaders ? entries : entries.filter(([name]) => !NOISE_HEADERS.test(name));
  return relevant.map(([name, value]) => `  ${name}: ${value}`).join("\n");
}

function bodyText(body: CapturedBody | undefined, maxChars: number): string {
  if (!body) return "(sem corpo)";
  const shown = body.text.slice(0, maxChars);
  const hidden = body.length - shown.length;
  return hidden > 0 ? `${shown}…(+${hidden} chars)` : shown;
}

function requestDetail(request: CapturedRequest, { maxBodyChars, allHeaders }: DetailOptions): string {
  return [
    requestLine(request),
    "request headers:",
    headerLines(request.requestHeaders, allHeaders),
    "payload:",
    bodyText(request.payload, maxBodyChars),
    "response headers:",
    headerLines(request.responseHeaders, allHeaders),
    "response:",
    bodyText(request.response, maxBodyChars),
  ].join("\n");
}

export function formatRequestDetails(requests: CapturedRequest[], ids: number[], options: DetailOptions): string {
  const blocks = ids.map((id) => {
    const request = requests.find((candidate) => candidate.id === id);
    return request ? requestDetail(request, options) : `#${id} não está no buffer desta aba.`;
  });
  return blocks.join("\n\n");
}

function messageLines({ level, text, stack, count }: ConsoleMessage): string {
  const repeated = count > 1 ? ` (x${count})` : "";
  const frames = stack.map((frame) => `\n    at ${frame}`).join("");
  return `[${level}] ${text}${repeated}${frames}`;
}

export function formatConsole(messages: ConsoleMessage[], startedNow: boolean, filters: ConsoleFilters): string {
  const { level, text, limit } = filters;
  const matching = messages.filter(
    (message) => (!level?.length || level.includes(message.level)) && (!text || message.text.includes(text)),
  );
  const lines = matching.slice(-limit).map(messageLines);
  const emptyText = "Nenhuma mensagem de console com esses filtros.";
  const startedNote = startedNow && !messages.length;
  return listing(lines, matching.length, startedNote, emptyText);
}
