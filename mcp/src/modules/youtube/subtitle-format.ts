export const SUBTITLE_FORMATS = ["SRT", "VTT", "TXT", "JSON"] as const;
export type SubtitleFormat = (typeof SUBTITLE_FORMATS)[number];

export interface Segment {
  text: string;
  startMs: number;
  endMs: number;
}

const pad = (value: number, size = 2) => String(value).padStart(size, "0");

export function formatTimestamp(ms: number, separator: "," | "."): string {
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}${separator}${pad(Math.floor(ms % 1000), 3)}`;
}

const cue = (segment: Segment, separator: "," | ".") =>
  `${formatTimestamp(segment.startMs, separator)} --> ${formatTimestamp(segment.endMs, separator)}\n${segment.text}`;

export function formatSegments(segments: Segment[], format: SubtitleFormat): string {
  switch (format) {
    case "SRT":
      return segments.map((segment, index) => `${index + 1}\n${cue(segment, ",")}`).join("\n\n");
    case "VTT":
      return `WEBVTT\n\n${segments.map((segment) => cue(segment, ".")).join("\n\n")}`;
    case "TXT":
      return segments.map((segment) => segment.text).join("\n");
    case "JSON":
      return JSON.stringify(
        segments.map(({ text, startMs, endMs }) => ({ text, start: startMs, end: endMs, duration: endMs - startMs })),
        null,
        2,
      );
  }
}
