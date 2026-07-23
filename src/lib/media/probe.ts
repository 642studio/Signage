import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { writeFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import ffprobeStatic from "ffprobe-static";

const execFileAsync = promisify(execFile);

export type ProbeResult = {
  durationSeconds: number | null;
  codec: string | null;
  width: number | null;
  height: number | null;
};

type FfprobeStream = {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
};

/** Extrae duración/codec/dimensiones de video o audio vía ffprobe. Best-effort: null si falla. */
export async function probeMedia(buffer: Buffer, extension: string): Promise<ProbeResult> {
  const tmpPath = join(tmpdir(), `veridis-probe-${randomUUID()}${extension}`);
  await writeFile(tmpPath, buffer);

  try {
    const { stdout } = await execFileAsync(ffprobeStatic.path, [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      tmpPath,
    ]);

    const data = JSON.parse(stdout) as { format?: { duration?: string }; streams?: FfprobeStream[] };
    const videoStream = data.streams?.find((s) => s.codec_type === "video");
    const audioStream = data.streams?.find((s) => s.codec_type === "audio");

    return {
      durationSeconds: data.format?.duration ? Number(data.format.duration) : null,
      codec: videoStream?.codec_name ?? audioStream?.codec_name ?? null,
      width: videoStream?.width ?? null,
      height: videoStream?.height ?? null,
    };
  } catch (e) {
    console.error("probeMedia failed:", e);
    return { durationSeconds: null, codec: null, width: null, height: null };
  } finally {
    await unlink(tmpPath).catch(() => {});
  }
}
