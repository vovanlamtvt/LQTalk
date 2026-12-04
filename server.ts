import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocket, WebSocketServer } from "ws";
import {
  createLiveTranscriptionSession,
  synthesizeSpeech,
  transcribeAudio,
  translateText,
} from "./server/gemini.ts";
import type {
  ContextTurn,
  EnglishAccent,
  TranslationDirection,
  VietnameseRegion,
  VoiceGender,
} from "./server/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function formatGeminiError(err: unknown): { status: number; message: string; debug?: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusProp =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status: unknown }).status)
      : undefined;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: "Chưa cấu hình GEMINI_API_KEY trên máy chủ.",
    };
  }
  if (
    statusProp === 403 ||
    raw.includes("403") ||
    raw.includes("PERMISSION_DENIED") ||
    raw.includes("API_KEY_INVALID")
  ) {
    return {
      status: 403,
      message: "API key Gemini không hợp lệ hoặc thiếu quyền truy cập. Vui lòng kiểm tra Settings > Secrets.",
      debug: raw.slice(0, 300),
    };
  }
  if (statusProp === 429 || raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Hệ thống đang quá tải hoặc vượt hạn mức tạm thời. Vui lòng thử lại sau ít giây.",
      debug: raw.slice(0, 300),
    };
  }
  if (statusProp === 404 || raw.includes("404") || raw.includes("NOT_FOUND")) {
    return {
      status: 502,
      message: "Mô hình AI yêu cầu hiện không khả dụng trên phiên bản API này.",
      debug: raw.slice(0, 300),
    };
  }
  if (statusProp === 400 || raw.includes("400") || raw.includes("INVALID_ARGUMENT")) {
    return {
      status: 400,
      message: "Định dạng âm thanh hoặc tham số gửi tới AI chưa phù hợp.",
      debug: raw.slice(0, 300),
    };
  }
  return {
    status: 500,
    message: "Không thể kết nối tới dịch vụ AI lúc này. Vui lòng kiểm tra mạng và thử lại.",
    debug: raw.slice(0, 300),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post("/api/speech-translate", async (req, res) => {
    try {
      const body = req.body as {
        audioBase64?: unknown;
        mimeType?: unknown;
        direction?: unknown;
        context?: unknown;
      };

      if (typeof body.audioBase64 !== "string" || body.audioBase64.length === 0) {
        res.status(400).json({ error: "Dữ liệu âm thanh không hợp lệ." });
        return;
      }
      if (body.audioBase64.length > 14 * 1024 * 1024) {
        res.status(413).json({ error: "Đoạn ghi âm quá dài. Vui lòng nói từng đoạn ngắn hơn." });
        return;
      }

      const direction: TranslationDirection =
        body.direction === "en-to-vi" ? "en-to-vi" : "vi-to-en";
      const mimeType =
        typeof body.mimeType === "string" && body.mimeType.startsWith("audio/")
          ? body.mimeType
          : "audio/webm";
      const sourceLang = direction === "vi-to-en" ? "vi" : "en";

      const rawContext = Array.isArray(body.context) ? body.context : [];
      const safeContext: ContextTurn[] = rawContext
        .slice(-3)
        .filter(
          (item): item is ContextTurn =>
            Boolean(item) &&
            typeof item.source === "string" &&
            typeof item.translated === "string"
        )
        .map((item) => ({
          source: item.source.slice(0, 500),
          translated: item.translated.slice(0, 500),
        }));

      const transcription = await transcribeAudio(body.audioBase64, mimeType, sourceLang);
      if (transcription.isUnclear || !transcription.text) {
        res.json({
          isUnclear: true,
          sourceText: "",
          translatedText: "",
          uncertaintyNote: "Chưa nghe rõ nội dung. Vui lòng nói lại.",
        });
        return;
      }

      const translation = await translateText(transcription.text, direction, safeContext);
      if (translation.isUnclear && !translation.translatedText) {
        res.json({
          isUnclear: true,
          sourceText: transcription.text,
          translatedText: "",
          uncertaintyNote:
            translation.uncertaintyNote || "Chưa nghe rõ nội dung. Vui lòng nói lại.",
        });
        return;
      }

      res.json({
        isUnclear: translation.isUnclear,
        sourceText: transcription.text,
        translatedText: translation.translatedText,
        uncertaintyNote: translation.uncertaintyNote,
      });
    } catch (err) {
      console.error("Error in /api/speech-translate:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/translate-text", async (req, res) => {
    try {
      const body = req.body as {
        text?: unknown;
        direction?: unknown;
        context?: unknown;
      };

      if (typeof body.text !== "string" || body.text.trim().length === 0) {
        res.status(400).json({ error: "Vui lòng nhập nội dung cần dịch." });
        return;
      }
      if (body.text.length > 4000) {
        res.status(400).json({ error: "Văn bản vượt quá giới hạn 4.000 ký tự." });
        return;
      }

      const direction: TranslationDirection =
        body.direction === "en-to-vi" ? "en-to-vi" : "vi-to-en";

      const rawContext = Array.isArray(body.context) ? body.context : [];
      const safeContext: ContextTurn[] = rawContext
        .slice(-3)
        .filter(
          (item): item is ContextTurn =>
            Boolean(item) &&
            typeof item.source === "string" &&
            typeof item.translated === "string"
        )
        .map((item) => ({
          source: item.source.slice(0, 500),
          translated: item.translated.slice(0, 500),
        }));

      const result = await translateText(body.text, direction, safeContext);
      res.json(result);
    } catch (err) {
      console.error("Error in /api/translate-text:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/tts", async (req, res) => {
    try {
      const body = req.body as {
        text?: unknown;
        language?: unknown;
        voiceGender?: unknown;
        englishAccent?: unknown;
        vietnameseRegion?: unknown;
      };

      if (typeof body.text !== "string" || body.text.trim().length === 0) {
        res.status(400).json({ error: "Không có nội dung để đọc." });
        return;
      }
      if (body.text.length > 2000) {
        res.status(400).json({ error: "Đoạn văn bản quá dài để phát giọng nói." });
        return;
      }

      const language = body.language === "vi" ? "vi" : "en";
      const voiceGender: VoiceGender = body.voiceGender === "male" ? "male" : "female";
      const englishAccent: EnglishAccent =
        body.englishAccent === "en-GB" ? "en-GB" : "en-US";
      const vietnameseRegion: VietnameseRegion =
        body.vietnameseRegion === "south" ? "south" : "north";

      const audio = await synthesizeSpeech({
        text: body.text,
        language,
        voiceGender,
        englishAccent,
        vietnameseRegion,
      });

      res.json(audio);
    } catch (err) {
      console.error("Error in /api/tts:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const reqUrl = request.url ?? "";
    if (reqUrl.startsWith("/ws/live-transcribe")) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", async (clientWs: WebSocket, req) => {
    const parsedUrl = new URL(req.url ?? "/ws/live-transcribe", "http://localhost");
    const lang = parsedUrl.searchParams.get("lang") === "vi" ? "vi" : "en";
    const direction: TranslationDirection = lang === "vi" ? "vi-to-en" : "en-to-vi";

    let sentenceBuffer = "";
    let pauseTimer: ReturnType<typeof setTimeout> | null = null;
    let translationQueue = Promise.resolve();
    const recentContext: ContextTurn[] = [];
    let isClosed = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const enqueueTranslation = (chunkText: string) => {
      const clean = chunkText.trim();
      if (!clean) return;
      const itemId = `seg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      translationQueue = translationQueue
        .then(async () => {
          if (isClosed) return;
          sendJson({ type: "translating", id: itemId, sourceText: clean });
          const res = await translateText(clean, direction, recentContext);
          if (isClosed) return;
          if (!res.isUnclear && res.translatedText) {
            recentContext.push({ source: clean, translated: res.translatedText });
            if (recentContext.length > 4) recentContext.shift();
          }
          sendJson({
            type: "translation",
            id: itemId,
            sourceText: clean,
            translatedText: res.translatedText,
            isUnclear: res.isUnclear,
            uncertaintyNote: res.uncertaintyNote,
          });
        })
        .catch((err) => {
          console.error("Live translation error:", err);
          sendJson({
            type: "error",
            message: "Tạm thời không dịch được câu vừa rồi. Đang tiếp tục nghe...",
          });
        });
    };

    const flushBuffer = () => {
      if (pauseTimer) {
        clearTimeout(pauseTimer);
        pauseTimer = null;
      }
      const remaining = sentenceBuffer.trim();
      if (remaining.length > 0) {
        sentenceBuffer = "";
        enqueueTranslation(remaining);
      }
    };

    const processTranscriptDelta = (delta: string) => {
      const text = delta.trim();
      if (!text) return;

      sentenceBuffer = sentenceBuffer ? `${sentenceBuffer} ${text}`.replace(/\s+/g, " ") : text;
      sendJson({ type: "transcript", text: sentenceBuffer });

      // Split complete sentences ending with . ! ?
      const sentenceRegex = /([^.!?]+[.!?]+)/g;
      let match: RegExpExecArray | null;
      let lastEndIndex = 0;

      while ((match = sentenceRegex.exec(sentenceBuffer)) !== null) {
        const sentence = match[1].trim();
        lastEndIndex = sentenceRegex.lastIndex;
        if (sentence.length > 0) {
          enqueueTranslation(sentence);
        }
      }

      if (lastEndIndex > 0) {
        sentenceBuffer = sentenceBuffer.slice(lastEndIndex).trim();
      }

      if (pauseTimer) {
        clearTimeout(pauseTimer);
      }

      if (sentenceBuffer.length > 0) {
        const wordCount = sentenceBuffer.split(/\s+/).filter(Boolean).length;
        if (wordCount >= 18) {
          flushBuffer();
        } else {
          pauseTimer = setTimeout(() => {
            if (sentenceBuffer.split(/\s+/).filter(Boolean).length >= 2) {
              flushBuffer();
            }
          }, 1250);
        }
      }
    };

    let liveSession: Awaited<ReturnType<typeof createLiveTranscriptionSession>> | null = null;

    try {
      liveSession = await createLiveTranscriptionSession({
        language: lang,
        onInterim: (interim) => {
          sendJson({ type: "interim", text: interim });
        },
        onTranscript: (transcript) => {
          processTranscriptDelta(transcript);
        },
        onError: (err) => {
          console.error("Gemini Live session error:", err);
          sendJson({
            type: "fallback_required",
            message: "Đang chuyển sang chế độ nhận diện theo đoạn để đảm bảo ổn định.",
          });
        },
        onClose: () => {
          if (!isClosed) {
            flushBuffer();
          }
        },
      });

      sendJson({ type: "ready" });
    } catch (err) {
      console.error("Failed to open Gemini Live session:", err);
      sendJson({
        type: "fallback_required",
        message: "Chế độ luồng trực tiếp chưa khả dụng, tự động dùng nhận diện từng đoạn.",
      });
    }

    clientWs.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; audio?: string };
        if (msg.type === "flush") {
          flushBuffer();
          return;
        }
        if (msg.audio && liveSession) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        }
      } catch (err) {
        console.error("WS client message error:", err);
      }
    });

    clientWs.on("close", () => {
      isClosed = true;
      if (pauseTimer) clearTimeout(pauseTimer);
      try {
        liveSession?.close();
      } catch {
        // ignore close errors
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`VietTalk server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
