import {
  synthesizeSpeech,
  transcribeAudio,
  translateText,
} from "../../server/gemini.ts";
import type {
  ContextTurn,
  EnglishAccent,
  TranslationDirection,
  VietnameseRegion,
  VoiceGender,
} from "../../server/gemini.ts";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusProp =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status: unknown }).status)
      : undefined;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: "Chưa cấu hình GEMINI_API_KEY trong Environment variables của Netlify.",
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
      message: "API key Gemini không hợp lệ hoặc thiếu quyền truy cập. Vui lòng kiểm tra Environment variables.",
    };
  }
  if (statusProp === 429 || raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Hệ thống đang quá tải hoặc vượt hạn mức tạm thời. Vui lòng thử lại sau ít giây.",
    };
  }
  if (statusProp === 404 || raw.includes("404") || raw.includes("NOT_FOUND")) {
    return {
      status: 502,
      message: "Mô hình AI yêu cầu hiện không khả dụng trên phiên bản API này.",
    };
  }
  if (statusProp === 400 || raw.includes("400") || raw.includes("INVALID_ARGUMENT")) {
    return {
      status: 400,
      message: "Định dạng âm thanh hoặc tham số gửi tới AI chưa phù hợp.",
    };
  }
  return {
    status: 500,
    message: "Không thể kết nối tới dịch vụ AI lúc này. Vui lòng kiểm tra mạng và thử lại.",
  };
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const pathname = url.pathname;

  if (req.method === "GET" && pathname.endsWith("/health")) {
    return jsonResponse({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Phương thức không được hỗ trợ." }, 405);
  }

  if (pathname.endsWith("/speech-translate")) {
    try {
      const body = (await req.json()) as {
        audioBase64?: unknown;
        mimeType?: unknown;
        direction?: unknown;
        context?: unknown;
      };

      if (typeof body.audioBase64 !== "string" || body.audioBase64.length === 0) {
        return jsonResponse({ error: "Dữ liệu âm thanh không hợp lệ." }, 400);
      }
      if (body.audioBase64.length > 5.5 * 1024 * 1024) {
        return jsonResponse(
          { error: "Đoạn ghi âm quá dài. Vui lòng nói từng đoạn ngắn hơn." },
          413
        );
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
        return jsonResponse({
          isUnclear: true,
          sourceText: "",
          translatedText: "",
          uncertaintyNote: "Chưa nghe rõ nội dung. Vui lòng nói lại.",
        });
      }

      const translation = await translateText(transcription.text, direction, safeContext);
      if (translation.isUnclear && !translation.translatedText) {
        return jsonResponse({
          isUnclear: true,
          sourceText: transcription.text,
          translatedText: "",
          uncertaintyNote:
            translation.uncertaintyNote || "Chưa nghe rõ nội dung. Vui lòng nói lại.",
        });
      }

      return jsonResponse({
        isUnclear: translation.isUnclear,
        sourceText: transcription.text,
        translatedText: translation.translatedText,
        uncertaintyNote: translation.uncertaintyNote,
      });
    } catch (err) {
      console.error("Netlify /api/speech-translate error:", err);
      const formatted = formatGeminiError(err);
      return jsonResponse({ error: formatted.message }, formatted.status);
    }
  }

  if (pathname.endsWith("/translate-text")) {
    try {
      const body = (await req.json()) as {
        text?: unknown;
        direction?: unknown;
        context?: unknown;
      };

      if (typeof body.text !== "string" || body.text.trim().length === 0) {
        return jsonResponse({ error: "Vui lòng nhập nội dung cần dịch." }, 400);
      }
      if (body.text.length > 4000) {
        return jsonResponse({ error: "Văn bản vượt quá giới hạn 4.000 ký tự." }, 400);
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
      return jsonResponse(result);
    } catch (err) {
      console.error("Netlify /api/translate-text error:", err);
      const formatted = formatGeminiError(err);
      return jsonResponse({ error: formatted.message }, formatted.status);
    }
  }

  if (pathname.endsWith("/tts")) {
    try {
      const body = (await req.json()) as {
        text?: unknown;
        language?: unknown;
        voiceGender?: unknown;
        englishAccent?: unknown;
        vietnameseRegion?: unknown;
      };

      if (typeof body.text !== "string" || body.text.trim().length === 0) {
        return jsonResponse({ error: "Không có nội dung để đọc." }, 400);
      }
      if (body.text.length > 2000) {
        return jsonResponse({ error: "Đoạn văn bản quá dài để phát giọng nói." }, 400);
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

      return jsonResponse(audio);
    } catch (err) {
      console.error("Netlify /api/tts error:", err);
      const formatted = formatGeminiError(err);
      return jsonResponse({ error: formatted.message }, formatted.status);
    }
  }

  return jsonResponse({ error: "Không tìm thấy endpoint API." }, 404);
}
