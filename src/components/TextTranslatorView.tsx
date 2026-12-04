import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Edit3,
  Loader2,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { useAudioPlayer } from "../hooks/useAudioPlayer";
import { translateTextApi } from "../services/api";
import type { ConversationEntry, LanguageCode, VoiceSettings } from "../types";

interface TextTranslatorViewProps {
  settings: VoiceSettings;
  onSaveHistory: (entry: {
    mode: ConversationEntry["mode"];
    speaker: ConversationEntry["speaker"];
    sourceLang: LanguageCode;
    targetLang: LanguageCode;
    sourceText: string;
    translatedText: string;
    uncertaintyNote?: string;
  }) => Promise<void>;
  isOnline: boolean;
}

export function TextTranslatorView({
  settings,
  onSaveHistory,
  isOnline,
}: TextTranslatorViewProps) {
  const [direction, setDirection] = useState<"vi-to-en" | "en-to-vi">("vi-to-en");
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [uncertaintyNote, setUncertaintyNote] = useState<string | null>(null);
  const [isEditingOutput, setIsEditingOutput] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { isSpeaking, isLoadingAudio, ttsError, speakNow, stopAudio } = useAudioPlayer();

  const sourceLang: LanguageCode = direction === "vi-to-en" ? "vi" : "en";
  const targetLang: LanguageCode = direction === "vi-to-en" ? "en" : "vi";

  const handleSwapDirection = () => {
    stopAudio();
    const nextDirection = direction === "vi-to-en" ? "en-to-vi" : "vi-to-en";
    setDirection(nextDirection);
    if (translatedText.trim()) {
      setSourceText(translatedText);
      setTranslatedText(sourceText);
    }
    setUncertaintyNote(null);
    setErrorMsg(null);
  };

  const handleTranslate = async () => {
    setErrorMsg(null);
    setUncertaintyNote(null);

    const trimmed = sourceText.trim();
    if (!trimmed) {
      setErrorMsg("Vui lòng nhập nội dung cần dịch.");
      return;
    }
    if (!isOnline) {
      setErrorMsg("Cần kết nối Internet để thực hiện dịch văn bản.");
      return;
    }

    setIsTranslating(true);
    try {
      const res = await translateTextApi({
        text: trimmed,
        direction,
      });

      setTranslatedText(res.translatedText);
      setUncertaintyNote(res.uncertaintyNote || null);
      setIsEditingOutput(false);

      if (res.translatedText) {
        void onSaveHistory({
          mode: "text",
          speaker: "user",
          sourceLang,
          targetLang,
          sourceText: trimmed,
          translatedText: res.translatedText,
          uncertaintyNote: res.uncertaintyNote || undefined,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Không thể dịch văn bản lúc này."
      );
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSpeak = () => {
    if (!translatedText.trim()) return;
    void speakNow({
      text: translatedText,
      language: targetLang,
      settings,
    });
  };

  const handleClear = () => {
    stopAudio();
    setSourceText("");
    setTranslatedText("");
    setUncertaintyNote(null);
    setErrorMsg(null);
    setIsEditingOutput(false);
  };

  const handleCopy = async () => {
    if (!translatedText.trim()) return;
    await navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
            DỊCH VĂN BẢN ANH – VIỆT
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Dịch văn bản tự nhiên, hỗ trợ chỉnh sửa và phát âm thanh hai chiều
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-blue-700">
            {direction === "vi-to-en" ? "Tiếng Việt" : "Tiếng Anh"}
          </span>
          <button
            type="button"
            onClick={handleSwapDirection}
            aria-label="Đổi chiều dịch văn bản"
            className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Đổi chiều</span>
          </button>
          <span className="text-xs font-bold text-emerald-700">
            {direction === "vi-to-en" ? "Tiếng Anh" : "Tiếng Việt"}
          </span>
        </div>
      </div>

      {(errorMsg || ttsError || uncertaintyNote) && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-sm text-amber-900"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            {errorMsg && <p>{errorMsg}</p>}
            {uncertaintyNote && <p>{uncertaintyNote}</p>}
            {ttsError && <p>{ttsError}</p>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Source Text Input */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <label htmlFor="source-textarea" className="text-xs font-bold text-slate-500">
              {direction === "vi-to-en" ? "Văn bản Tiếng Việt" : "Văn bản Tiếng Anh"}
            </label>
            <span className="text-xs text-slate-400 tabular-nums font-mono">
              {sourceText.length}/4000
            </span>
          </div>

          <textarea
            id="source-textarea"
            rows={6}
            maxLength={4000}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder={
              direction === "vi-to-en"
                ? "Nhập nội dung tiếng Việt muốn dịch sang tiếng Anh..."
                : "Nhập nội dung tiếng Anh muốn dịch sang tiếng Việt..."
            }
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleClear}
              disabled={!sourceText && !translatedText}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Xóa nội dung</span>
            </button>

            <button
              type="button"
              onClick={() => void handleTranslate()}
              disabled={isTranslating || !sourceText.trim()}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isTranslating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang dịch...</span>
                </>
              ) : (
                <span>Dịch ngay</span>
              )}
            </button>
          </div>
        </div>

        {/* Translated Output */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700">
              {direction === "vi-to-en" ? "Bản dịch Tiếng Anh" : "Bản dịch Tiếng Việt"}
            </span>

            {translatedText && (
              <button
                type="button"
                onClick={() => setIsEditingOutput((prev) => !prev)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isEditingOutput ? "Xong" : "Chỉnh sửa bản dịch"}</span>
              </button>
            )}
          </div>

          {isEditingOutput ? (
            <textarea
              rows={6}
              value={translatedText}
              onChange={(e) => setTranslatedText(e.target.value)}
              className="w-full resize-none rounded-xl border border-blue-300 bg-white p-3.5 text-base font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          ) : (
            <div className="min-h-[164px] rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              {translatedText ? (
                <p className="text-base sm:text-lg font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap">
                  {translatedText}
                </p>
              ) : (
                <p className="text-sm text-slate-400">
                  Bản dịch sẽ hiển thị ở đây. Bạn có thể nghe phát âm, sao chép hoặc chỉnh sửa trực tiếp.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!translatedText}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Đã chép" : "Sao chép"}</span>
            </button>

            {isSpeaking || isLoadingAudio ? (
              <button
                type="button"
                onClick={stopAudio}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Dừng phát</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSpeak}
                disabled={!translatedText}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                {translatedText ? <Volume2 className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
                <span>Phát âm thanh</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
