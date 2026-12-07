import { writeFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { AppError } from "../../shared/errors";

export async function savePng(path: string, base64: string): Promise<void> {
  if (!isAbsolute(path) || !path.toLowerCase().endsWith(".png")) {
    throw new AppError(`savePath precisa ser absoluto e terminar em .png: ${path}`);
  }
  try {
    await writeFile(path, Buffer.from(base64, "base64"), { flag: "wx" });
  } catch (error) {
    throw new AppError(`Não consegui salvar (arquivos existentes não são sobrescritos): ${(error as Error).message}`);
  }
}
