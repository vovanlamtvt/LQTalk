import { GoogleGenAI, Modality, ThinkingLevel, Type } from "@google/genai";

function createAiClient() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function createTtsClient() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export const ai = createAiClient();
export const ttsAi = createTtsClient();

async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isNonRetryable =
      msg.includes("400") ||
      msg.includes("403") ||
      msg.includes("404") ||
      msg.includes("429") ||
      msg.includes("RESOURCE_EXHAUSTED") ||
      msg.includes("API_KEY_INVALID");
    if (retries > 0 && !isNonRetryable) {
      await new Promise((r) => setTimeout(r, 350));
      return withRetry(fn, retries - 1);
    }
    throw err;
  }
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const statusProp =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status: unknown }).status)
      : undefined;
  return statusProp === 429 || msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED");
}

export type TranslationDirection = "vi-to-en" | "en-to-vi";
export type VoiceGender = "female" | "male";
export type EnglishAccent = "en-US" | "en-GB";
export type VietnameseRegion = "north" | "south";

export interface ContextTurn {
  source: string;
  translated: string;
}

const VIETTALK_INTERPRETER_PROMPT = `Bạn là một phiên dịch viên chuyên nghiệp, thành thạo tiếng Việt và tiếng Anh, chuyên hỗ trợ giao tiếp trực tiếp giữa người Việt Nam và người nước ngoài.

Nhiệm vụ của bạn là chuyển tải chính xác ý nghĩa người nói muốn diễn đạt.

Khi dịch tiếng Việt sang tiếng Anh:
- Dùng tiếng Anh tự nhiên trong giao tiếp thực tế.
- Ưu tiên câu ngắn, dễ hiểu.
- Không dịch từng từ một cách máy móc.
- Giữ nguyên ý định, thái độ và sắc thái lịch sự.
- Giữ nguyên tên riêng, địa danh, số liệu và thông tin quan trọng.
- Không tự thêm thông tin.

Khi dịch tiếng Anh sang tiếng Việt:
- Dịch đầy đủ nội dung.
- Giữ nguyên ngữ cảnh.
- Không tự ý tóm tắt.
- Không bỏ sót thông tin quan trọng.
- Sử dụng tiếng Việt tự nhiên, dễ hiểu.
- Giữ nguyên tên riêng, địa danh, số liệu.

Nếu nội dung đầu vào không rõ ràng, rời rạc vô nghĩa hoặc bị nhiễu nặng:
- Không tự đoán nội dung.
- Đặt isUnclear = true và giải thích ngắn gọn trong uncertaintyNote (ví dụ: "Chưa nghe rõ nội dung. Vui lòng nói lại.").

Nếu câu nói có nhiều cách hiểu:
- Ưu tiên nghĩa phù hợp với ngữ cảnh giao tiếp.
- Có thể đưa ra ghi chú ngắn trong uncertaintyNote bằng tiếng Việt nếu phần nghĩa chưa hoàn toàn chắc chắn.

Không tự trả lời thay người dùng.
Không tự tạo ra nội dung mà người nói không đề cập.
Luôn trả về đúng định dạng JSON được yêu cầu.`;

function isTranscriptUnclear(rawText: string): boolean {
  const cleaned = rawText.trim();
  if (!cleaned) return true;
  const upper = cleaned.toUpperCase();
  if (
    upper === "[UNCLEAR]" ||
    upper === "[INAUDIBLE]" ||
    upper === "[SILENCE]" ||
    upper === "[NOISE]" ||
    upper.includes("[UNCLEAR]")
  ) {
    return true;
  }
  const alnumOnly = cleaned.replace(/[\p{P}\p{S}\s]+/gu, "");
  return alnumOnly.length < 1;
}

export async function transcribeAudio(
  audioBase64: string,
  mimeType: string,
  language: "vi" | "en"
): Promise<{ text: string; isUnclear: boolean }> {
  const safeMime = mimeType.split(";")[0].trim() || "audio/webm";
  const langLabel = language === "vi" ? "Vietnamese" : "English";
  const promptText = `Transcribe the spoken ${langLabel} speech accurately verbatim. Preserve proper names, places, technical terms, and numbers exactly. Do NOT translate, do NOT answer questions, and do NOT invent words. If the audio is silent, contains only background noise, or is too unclear to recognize words reliably, output exactly: [UNCLEAR]`;

  let response;
  try {
    response = await withRetry(() =>
      ttsAi.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: audioBase64,
              },
            },
            {
              text: promptText,
            },
          ],
        },
      })
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("404") || msg.includes("NOT_FOUND") || isQuotaError(err)) {
      response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.1-flash-lite",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: safeMime,
                  data: audioBase64,
                },
              },
              {
                text: promptText,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          },
        })
      );
    } else {
      throw err;
    }
  }

  const rawText = (response.text ?? "").trim();
  if (isTranscriptUnclear(rawText)) {
    return { text: "", isUnclear: true };
  }

  return { text: rawText, isUnclear: false };
}

export async function translateText(
  text: string,
  direction: TranslationDirection,
  context: ContextTurn[] = []
): Promise<{
  translatedText: string;
  isUnclear: boolean;
  uncertaintyNote: string;
}> {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      translatedText: "",
      isUnclear: true,
      uncertaintyNote: "Chưa nghe rõ nội dung. Vui lòng nói lại.",
    };
  }

  const directionInstruction =
    direction === "vi-to-en"
      ? "Dịch câu tiếng Việt sau sang tiếng Anh giao tiếp tự nhiên, chuẩn xác:"
      : "Dịch câu tiếng Anh sau sang tiếng Việt tự nhiên, đầy đủ ý nghĩa:";

  const contextBlock =
    context.length > 0
      ? `\nNgữ cảnh hội thoại gần nhất (chỉ để tham khảo ngữ cảnh, KHÔNG dịch lại phần này):\n${context
          .slice(-3)
          .map((c, idx) => `${idx + 1}. "${c.source}" -> "${c.translated}"`)
          .join("\n")}\n`
      : "";

  const runTranslation = (model: string, thinkingLevel: ThinkingLevel) =>
    withRetry(() =>
      ai.models.generateContent({
        model,
        contents: `${contextBlock}\n${directionInstruction}\n"""${trimmed}"""`,
        config: {
          systemInstruction: VIETTALK_INTERPRETER_PROMPT,
          thinkingConfig: { thinkingLevel },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedText: {
                type: Type.STRING,
                description: "Bản dịch tự nhiên và chính xác của nội dung đầu vào.",
              },
              isUnclear: {
                type: Type.BOOLEAN,
                description: "true nếu câu đầu vào quá rời rạc, nhiễu hoặc không thể dịch chắc chắn.",
              },
              uncertaintyNote: {
                type: Type.STRING,
                description: "Cảnh báo ngắn bằng tiếng Việt nếu có phần chưa chắc chắn, ngược lại để chuỗi rỗng.",
              },
            },
            required: ["translatedText", "isUnclear", "uncertaintyNote"],
          },
        },
      })
    );

  let response;
  try {
    response = await runTranslation("gemini-4-hydrogen", ThinkingLevel.LOW);
  } catch (err) {
    if (isQuotaError(err)) {
      response = await runTranslation("gemini-3.1-flash-lite", ThinkingLevel.MINIMAL);
    } else {
      throw err;
    }
  }

  const jsonStr = (response.text ?? "{}").trim();
  try {
    const parsed = JSON.parse(jsonStr) as {
      translatedText?: string;
      isUnclear?: boolean;
      uncertaintyNote?: string;
    };
    return {
      translatedText: (parsed.translatedText ?? "").trim(),
      isUnclear: Boolean(parsed.isUnclear),
      uncertaintyNote: (parsed.uncertaintyNote ?? "").trim(),
    };
  } catch {
    return {
      translatedText: jsonStr,
      isUnclear: false,
      uncertaintyNote: "",
    };
  }
}

export async function speechTranslateSinglePass(params: {
  audioBase64: string;
  mimeType: string;
  direction: TranslationDirection;
  context?: ContextTurn[];
}): Promise<{
  sourceText: string;
  translatedText: string;
  isUnclear: boolean;
  uncertaintyNote: string;
}> {
  const { audioBase64, mimeType, direction, context = [] } = params;
  const safeMime = mimeType.split(";")[0].trim() || "audio/wav";

  const sourceLangLabel = direction === "vi-to-en" ? "tiếng Việt" : "tiếng Anh (English)";
  const targetLangLabel = direction === "vi-to-en" ? "tiếng Anh (English)" : "tiếng Việt";

  const contextBlock =
    context.length > 0
      ? `\nNgữ cảnh hội thoại gần nhất (chỉ tham khảo ngữ cảnh, KHÔNG lặp lại):\n${context
          .slice(-3)
          .map((c, idx) => `${idx + 1}. "${c.source}" -> "${c.translated}"`)
          .join("\n")}\n`
      : "";

  const instruction = `${contextBlock}
Hãy nghe đoạn âm thanh ${sourceLangLabel} đính kèm và thực hiện đúng 2 việc:
1. Chép lại chính xác nguyên văn lời nói vào "sourceText" (giữ nguyên tên riêng, địa danh, số liệu).
2. Dịch tự nhiên, đúng ngữ cảnh giao tiếp sang ${targetLangLabel} vào "translatedText".

QUY TẮC BẮT BUỘC KHI KHÔNG NGHE RÕ:
- Nếu âm thanh im lặng, chỉ có tạp âm, hoặc không thể nghe rõ lời nói: KHÔNG tự đoán hay bịa nội dung. Đặt isUnclear = true, sourceText = "", translatedText = "", uncertaintyNote = "Chưa nghe rõ nội dung. Vui lòng nói lại.".
- Nếu nghe được phần lớn nhưng có từ hơi mơ hồ: vẫn ghi nhận và dịch sát nghĩa nhất, kèm ghi chú ngắn bằng tiếng Việt trong "uncertaintyNote".
- Không tự trả lời thay người nói.`;

  const runSinglePass = (model: string, thinkingLevel: ThinkingLevel) =>
    withRetry(() =>
      ai.models.generateContent({
        model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: audioBase64,
              },
            },
            {
              text: instruction,
            },
          ],
        },
        config: {
          systemInstruction: VIETTALK_INTERPRETER_PROMPT,
          thinkingConfig: { thinkingLevel },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sourceText: {
                type: Type.STRING,
                description: "Lời nói gốc nghe được từ âm thanh.",
              },
              translatedText: {
                type: Type.STRING,
                description: "Bản dịch tự nhiên sang ngôn ngữ đích.",
              },
              isUnclear: {
                type: Type.BOOLEAN,
                description: "true nếu im lặng, nhiễu hoặc không nghe rõ.",
              },
              uncertaintyNote: {
                type: Type.STRING,
                description: "Thông báo bằng tiếng Việt nếu chưa nghe rõ hoặc có phần chưa chắc chắn.",
              },
            },
            required: ["sourceText", "translatedText", "isUnclear", "uncertaintyNote"],
          },
        },
      })
    );

  let response;
  try {
    response = await runSinglePass("gemini-4-hydrogen", ThinkingLevel.LOW);
  } catch (err) {
    if (!isQuotaError(err)) {
      throw err;
    }
    try {
      response = await runSinglePass("gemini-3.1-flash-lite", ThinkingLevel.MINIMAL);
    } catch {
      const sourceLang = direction === "vi-to-en" ? "vi" : "en";
      const transcribed = await transcribeAudio(audioBase64, mimeType, sourceLang);
      if (transcribed.isUnclear || !transcribed.text) {
        return {
          sourceText: "",
          translatedText: "",
          isUnclear: true,
          uncertaintyNote: "Chưa nghe rõ nội dung. Vui lòng nói lại.",
        };
      }
      const translated = await translateText(transcribed.text, direction, context);
      return {
        sourceText: transcribed.text,
        translatedText: translated.translatedText,
        isUnclear: translated.isUnclear,
        uncertaintyNote: translated.uncertaintyNote,
      };
    }
  }

  const jsonStr = (response.text ?? "{}").trim();
  try {
    const parsed = JSON.parse(jsonStr) as {
      sourceText?: string;
      translatedText?: string;
      isUnclear?: boolean;
      uncertaintyNote?: string;
    };
    const sourceText = (parsed.sourceText ?? "").trim();
    const translatedText = (parsed.translatedText ?? "").trim();
    const unclear = Boolean(parsed.isUnclear) || isTranscriptUnclear(sourceText) || !translatedText;

    if (unclear && !translatedText) {
      return {
        sourceText: "",
        translatedText: "",
        isUnclear: true,
        uncertaintyNote:
          (parsed.uncertaintyNote ?? "").trim() ||
          "Chưa nghe rõ nội dung. Vui lòng nói lại.",
      };
    }

    return {
      sourceText,
      translatedText,
      isUnclear: Boolean(parsed.isUnclear),
      uncertaintyNote: (parsed.uncertaintyNote ?? "").trim(),
    };
  } catch {
    return {
      sourceText: "",
      translatedText: "",
      isUnclear: true,
      uncertaintyNote: "Chưa nghe rõ nội dung. Vui lòng nói lại.",
    };
  }
}

export async function synthesizeSpeech(params: {
  text: string;
  language: "vi" | "en";
  voiceGender: VoiceGender;
  englishAccent: EnglishAccent;
  vietnameseRegion: VietnameseRegion;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const { text, language, voiceGender, englishAccent, vietnameseRegion } = params;

  let voiceName = "Kore";
  let style = "Clear, natural conversational speaker";

  if (language === "en") {
    if (voiceGender === "female") {
      voiceName = englishAccent === "en-GB" ? "Zephyr" : "Kore";
    } else {
      voiceName = englishAccent === "en-GB" ? "Charon" : "Fenrir";
    }
    style =
      englishAccent === "en-GB"
        ? `Clear, natural British English ${voiceGender} voice, polite and articulate conversational tone`
        : `Clear, natural American English ${voiceGender} voice, warm and easy-to-understand conversational tone`;
  } else {
    if (voiceGender === "female") {
      voiceName = vietnameseRegion === "south" ? "Zephyr" : "Kore";
    } else {
      voiceName = vietnameseRegion === "south" ? "Puck" : "Charon";
    }
    style =
      vietnameseRegion === "south"
        ? `Giọng tiếng Việt miền Nam (${voiceGender === "female" ? "nữ" : "nam"}), phát âm tự nhiên, ấm áp, rõ ràng`
        : `Giọng tiếng Việt miền Bắc (${voiceGender === "female" ? "nữ" : "nam"}), phát âm chuẩn, tự nhiên, rõ ràng`;
  }

  const response = await withRetry(() =>
    ttsAi.models.generateContent({
      model: "gemini-3.8-flash-lite-tts",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: text.trim(),
              speechMetadata: {
                style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    })
  );

  const base64Audio =
    response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

  if (!base64Audio) {
    throw new Error("Không nhận được dữ liệu âm thanh từ dịch vụ tổng hợp giọng nói.");
  }

  return {
    audioBase64: base64Audio,
    mimeType: "audio/wav",
  };
}

export async function createLiveTranscriptionSession(options: {
  language: "en" | "vi";
  onInterim: (text: string) => void;
  onTranscript: (text: string) => void;
  onError: (err: unknown) => void;
  onClose: () => void;
}) {
  const session = await ttsAi.live.connect({
    model: "gemini-3.5-transcribe-live",
    config: {
      responseModalities: [Modality.TEXT],
      inputAudioTranscription: {
        languageCodes: [options.language],
      },
    },
    callbacks: {
      onmessage: (message) => {
        const content = message.serverContent;
        if (content?.interimInputTranscription?.text) {
          options.onInterim(content.interimInputTranscription.text);
        }
        if (content?.inputTranscription?.text) {
          options.onTranscript(content.inputTranscription.text);
        }
      },
      onerror: (err) => {
        options.onError(err);
      },
      onclose: () => {
        options.onClose();
      },
    },
  });

  return session;
}
