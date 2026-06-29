import { spawn } from "child_process";
import * as fs from "fs";
import * as path from "path";

const IS_WINDOWS = process.platform === "win32";
const DEFAULT_BINARY = IS_WINDOWS ? "../engine/piper.exe" : "../engine/piper";

const PIPER_BINARY = path.resolve(
  process.env.PIPER_BINARY_PATH ?? DEFAULT_BINARY
);
const MODELS_PATH = path.resolve(
  process.env.PIPER_MODELS_PATH ?? "../engine/models"
);

// Resolve the Bangla model name (download.sh writes the chosen name to .bn_model)
function getBnModelName(): string {
  const marker = path.join(MODELS_PATH, ".bn_model");
  if (fs.existsSync(marker)) {
    return fs.readFileSync(marker, "utf8").trim();
  }
  return "bn_BD-multi-medium";
}

// ── Language segmentation ─────────────────────────────────────────────────────

interface Segment {
  lang: "en" | "bn";
  text: string;
}

// Bangla Unicode block: U+0980–U+09FF
const BANGLA_RE = /[ঀ-৿]/;

function segmentText(input: string): Segment[] {
  if (!input.trim()) return [];

  const segments: Segment[] = [];
  let current = "";
  let currentLang: "en" | "bn" = "en";

  for (const char of input) {
    const lang: "en" | "bn" = BANGLA_RE.test(char) ? "bn" : "en";

    if (lang !== currentLang && current.trim()) {
      segments.push({ lang: currentLang, text: current });
      current = "";
    }
    currentLang = lang;
    current += char;
  }

  if (current.trim()) {
    segments.push({ lang: currentLang, text: current });
  }

  // Merge very short ambiguous segments (pure whitespace/punctuation) into adjacent
  return segments.filter((s) => s.text.trim().length > 0);
}

// ── Piper subprocess ──────────────────────────────────────────────────────────

function runPiper(
  text: string,
  lang: "en" | "bn",
  speed: number
): Promise<Buffer> {
  const modelName =
    lang === "bn" ? getBnModelName() : "en_US-lessac-medium";
  const modelPath = path.join(MODELS_PATH, `${modelName}.onnx`);
  const lengthScale = (1.0 / speed).toFixed(3);

  return new Promise((resolve, reject) => {
    if (!fs.existsSync(modelPath)) {
      reject(new Error(`Model not found: ${modelName}.onnx — run npm run setup`));
      return;
    }

    const proc = spawn(PIPER_BINARY, [
      "--model",
      modelPath,
      "--length-scale",
      lengthScale,
      "--output-raw",
    ]);

    proc.stdin.write(text, "utf8");
    proc.stdin.end();

    const chunks: Buffer[] = [];
    proc.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));

    const stderrLines: string[] = [];
    proc.stderr.on("data", (d: Buffer) => stderrLines.push(d.toString()));

    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`piper exited ${code}: ${stderrLines.join("")}`));
      } else {
        resolve(Buffer.concat(chunks));
      }
    });
  });
}

// ── WAV assembly ──────────────────────────────────────────────────────────────

function buildWav(pcmChunks: Buffer[]): Buffer {
  const pcm = Buffer.concat(pcmChunks);
  const sampleRate = 22050;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

// ── POST handler ──────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  let text: string;
  let speed: number;

  try {
    const body = await req.json();
    text = typeof body.text === "string" ? body.text : "";
    speed = typeof body.speed === "number" ? body.speed : 1.0;
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!text.trim()) {
    return Response.json({ error: "Text is empty" }, { status: 400 });
  }

  if (!fs.existsSync(PIPER_BINARY)) {
    return Response.json(
      { error: "Piper binary not found. Run: npm run setup" },
      { status: 500 }
    );
  }

  const clampedSpeed = Math.min(2.0, Math.max(0.5, speed));
  const segments = segmentText(text);

  try {
    // Run segments sequentially to avoid resource contention on low-end CPUs
    const pcmBuffers: Buffer[] = [];
    for (const seg of segments) {
      const pcm = await runPiper(seg.text, seg.lang, clampedSpeed);
      pcmBuffers.push(pcm);
    }

    const wav = buildWav(pcmBuffers);

    return new Response(wav, {
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": wav.length.toString(),
        "Content-Disposition": 'inline; filename="speech.wav"',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "TTS failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
