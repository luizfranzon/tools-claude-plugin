import { AppError } from "../../shared/errors";

const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;
const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"]);

/** Aceita URL do YouTube (watch, youtu.be, embed, shorts, live) ou o ID de 11 caracteres. */
export function extractVideoId(input: string): string {
  const value = input.trim();
  if (VIDEO_ID.test(value)) return value;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(`Não consegui extrair o ID do vídeo de "${input}".`);
  }
  if (!HOSTS.has(url.hostname)) throw new AppError(`"${url.hostname}" não é um endereço do YouTube.`);

  const [first, second] = url.pathname.split("/").filter(Boolean);
  const candidate = url.hostname === "youtu.be" ? first : first === "watch" ? url.searchParams.get("v") : second;
  if (!candidate || !VIDEO_ID.test(candidate)) {
    throw new AppError(`Não consegui extrair o ID do vídeo de "${input}".`);
  }
  return candidate;
}
