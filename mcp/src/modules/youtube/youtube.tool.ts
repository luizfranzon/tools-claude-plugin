import { Innertube, Log } from "youtubei.js";
import { z } from "zod";
import { defineTool } from "../../core/tool";
import { AppError } from "../../shared/errors";
import { parseJson3 } from "./json3";
import { formatSegments, SUBTITLE_FORMATS } from "./subtitle-format";
import { extractVideoId } from "./youtube-url";

// O parser da lib despeja avisos no stderr a cada vídeo; não ajudam em nada aqui.
Log.setLevel(Log.Level.NONE);

const input = {
  url: z.string().describe("URL do vídeo (watch, youtu.be, embed, shorts) ou o ID de 11 caracteres."),
  format: z
    .enum(SUBTITLE_FORMATS)
    .default("TXT")
    .describe("SRT e VTT trazem timestamps, TXT só o texto, JSON a lista estruturada com start/end em ms."),
  lang: z
    .string()
    .optional()
    .describe('Código do idioma da legenda (ex.: "en", "pt-BR", "ko"). Sem isso usa a primeira faixa do vídeo.'),
};

interface CaptionTrack {
  base_url: string;
  language_code: string;
  kind?: string;
}

const label = (track: CaptionTrack) => `${track.language_code}${track.kind === "asr" ? " (automática)" : ""}`;

function pickTrack(tracks: CaptionTrack[], lang: string | undefined): CaptionTrack {
  if (!lang) return tracks[0]!;
  const wanted = lang.toLowerCase();
  const matches = tracks.filter((track) => track.language_code.toLowerCase() === wanted);
  // Legenda escrita por pessoas vem antes da automática (asr).
  const track = matches.find((candidate) => candidate.kind !== "asr") ?? matches[0];
  if (!track) throw new AppError(`Idioma "${lang}" indisponível. Opções: ${tracks.map(label).join(", ")}.`);
  return track;
}

async function downloadTrack(track: CaptionTrack): Promise<string> {
  const url = new URL(track.base_url);
  url.searchParams.set("fmt", "json3");
  const response = await fetch(url);
  const body = await response.text();
  if (!response.ok || !body) throw new AppError(`O YouTube recusou o download da legenda (HTTP ${response.status}).`);
  return body;
}

export const youtubeSubtitlesTool = defineTool({
  name: "youtube_subtitles",
  title: "Legendas de um vídeo do YouTube",
  description:
    "Busca a legenda/transcrição de um vídeo do YouTube em SRT, VTT, TXT ou JSON com o intuito de extrair informações do video. Informe a URL ou o ID do vídeo; use lang para escolher o idioma.",
  input,
  async execute({ url, format, lang }) {
    const videoId = extractVideoId(url);
    const youtube = await Innertube.create();
    // O cliente WEB exige PO token para baixar legendas (resposta vazia); o ANDROID não.
    const info = await youtube.getInfo(videoId, { client: "ANDROID" });

    const status = info.playability_status?.status;
    if (status && status !== "OK") {
      throw new AppError(`Vídeo indisponível (${status}): ${info.playability_status?.reason ?? "sem motivo informado"}.`);
    }
    const tracks = (info.captions?.caption_tracks ?? []) as CaptionTrack[];
    if (!tracks.length) throw new AppError("Este vídeo não tem legendas.");

    const track = pickTrack(tracks, lang);
    const segments = parseJson3(await downloadTrack(track));
    if (!segments.length) throw new AppError("A legenda veio vazia.");

    return [
      `title: ${info.basic_info.title ?? "N/A"}`,
      `videoId: ${videoId}`,
      `language: ${label(track)}`,
      `available: ${tracks.map(label).join(", ")}`,
      `format: ${format}`,
      `segments: ${segments.length}`,
      "",
      formatSegments(segments, format),
    ].join("\n");
  },
});
