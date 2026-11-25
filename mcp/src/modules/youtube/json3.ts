import type { Segment } from "./subtitle-format";

interface Json3Event {
  tStartMs?: number;
  dDurationMs?: number;
  segs?: { utf8?: string }[];
}

/** Converte a resposta `fmt=json3` das faixas de legenda do YouTube em segmentos. */
export function parseJson3(body: string): Segment[] {
  const { events = [] } = JSON.parse(body) as { events?: Json3Event[] };
  const segments: Segment[] = [];
  for (const event of events) {
    const text = (event.segs ?? [])
      .map((seg) => seg.utf8 ?? "")
      .join("")
      .replace(/\s*\n\s*/g, " ")
      .trim();
    if (!text) continue;
    const startMs = event.tStartMs ?? 0;
    segments.push({ text, startMs, endMs: startMs + (event.dDurationMs ?? 0) });
  }
  return segments;
}
