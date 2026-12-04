export type LanguageCode = "vi" | "en";
export type VoiceGender = "female" | "male";
export type EnglishAccent = "en-US" | "en-GB";
export type VietnameseRegion = "north" | "south";
export type SpeechSpeed = "slow" | "normal" | "fast";
export type FontSizeOption = "sm" | "md" | "lg" | "xl";

export type TranslationMode = "vi-to-en" | "en-to-vi" | "live" | "bilingual" | "text";
export type ActiveView = "home" | "vi-to-en" | "en-to-vi" | "live" | "bilingual" | "text" | "history" | "settings";

export type AudioPipelineStatus =
  | "idle"
  | "listening"
  | "processing"
  | "translating"
  | "speaking"
  | "error";

export interface VoiceSettings {
  inputLang: LanguageCode;
  outputLang: LanguageCode;
  voiceGender: VoiceGender;
  englishAccent: EnglishAccent;
  vietnameseRegion: VietnameseRegion;
  speechSpeed: SpeechSpeed;
  autoSpeak: boolean;
  autoScroll: boolean;
  textOnlyMode: boolean;
  fontSize: FontSizeOption;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  inputLang: "vi",
  outputLang: "en",
  voiceGender: "female",
  englishAccent: "en-US",
  vietnameseRegion: "north",
  speechSpeed: "normal",
  autoSpeak: true,
  autoScroll: true,
  textOnlyMode: false,
  fontSize: "md",
};

export interface ConversationEntry {
  id: string;
  ownerId: string;
  mode: TranslationMode;
  speaker: "user" | "partner";
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  sourceText: string;
  translatedText: string;
  uncertaintyNote?: string;
  createdAtMs: number;
}

export interface AuthUserSummary {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  emailVerified: boolean;
}
