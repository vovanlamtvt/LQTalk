import type {
  EnglishAccent,
  LanguageCode,
  SpeechSpeed,
  VietnameseRegion,
  VoiceGender,
} from "../types";

export interface SpeechTranslateResponse {
  isUnclear: boolean;
  sourceText: string;
  translatedText: string;
  uncertaintyNote: string;
}

export interface TextTranslateResponse {
  translatedText: string;
  isUnclear: boolean;
  uncertaintyNote: string;
}

export interface TtsAudioResponse {
  audioBase64: string;
  mimeType: string;
}

export interface ContextTurnPayload {
  source: string;
  translated: string;
}

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // ignore JSON parse failure
  }
  return `Lỗi máy chủ (${res.status}). Vui lòng thử lại.`;
}

export async function speechTranslateApi(params: {
  audioBase64: string;
  mimeType: string;
  direction: "vi-to-en" | "en-to-vi";
  context?: ContextTurnPayload[];
}): Promise<SpeechTranslateResponse> {
  if (!navigator.onLine) {
    throw new Error("Không có kết nối Internet. Vui lòng kiểm tra mạng và thử lại.");
  }
  const res = await fetch("/api/speech-translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }
  return (await res.json()) as SpeechTranslateResponse;
}

export async function translateTextApi(params: {
  text: string;
  direction: "vi-to-en" | "en-to-vi";
  context?: ContextTurnPayload[];
}): Promise<TextTranslateResponse> {
  if (!navigator.onLine) {
    throw new Error("Không có kết nối Internet. Vui lòng kiểm tra mạng và thử lại.");
  }
  const res = await fetch("/api/translate-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }
  return (await res.json()) as TextTranslateResponse;
}

export async function synthesizeSpeechApi(params: {
  text: string;
  language: LanguageCode;
  voiceGender: VoiceGender;
  englishAccent: EnglishAccent;
  vietnameseRegion: VietnameseRegion;
}): Promise<TtsAudioResponse> {
  if (!navigator.onLine) {
    throw new Error("Không có kết nối Internet để tạo giọng nói.");
  }
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }
  return (await res.json()) as TtsAudioResponse;
}

export function speedToPlaybackRate(speed: SpeechSpeed): number {
  switch (speed) {
    case "slow":
      return 0.8;
    case "fast":
      return 1.22;
    case "normal":
    default:
      return 1.0;
  }
}
