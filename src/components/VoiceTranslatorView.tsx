import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Loader2,
  Mic,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { useAudioPlayer } from "../hooks/useAudioPlayer";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import { speechTranslateApi } from "../services/api";
import type {
  AudioPipelineStatus,
  ConversationEntry,
  FontSizeOption,
  VoiceSettings,
} from "../types";
import { AudioWaveform } from "./AudioWaveform";

interface VoiceTranslatorViewProps {
  mode: "vi-to-en" | "en-to-vi";
  onSwitchMode: (mode: "vi-to-en" | "en-to-vi") => void;
  settings: VoiceSettings;
  onUpdateSettings: (partial: Partial<VoiceSettings>) => void;
  onSaveHistory: (entry: {
    mode: ConversationEntry["mode"];
    speaker: ConversationEntry["speaker"];
    sourceLang: "vi" | "en";
    targetLang: "vi" | "en";
    sourceText: string;
    translatedText: string;
    uncertaintyNote?: string;
  }) => Promise<void>;
  isOnline: boolean;
}

const FONT_SIZE_CLASSES: Record<FontSizeOption, string> = {
  sm: "text-base sm:text-lg",
  md: "text-lg sm:text-xl",
  lg: "text-xl sm:text-2xl",
  xl: "text-2xl sm:text-3xl",
};

export function VoiceTranslatorView({
  mode,
  onSwitchMode,
  settings,
  onUpdateSettings,
  onSaveHistory,
  isOnline,
}: VoiceTranslatorViewProps) {
  const isViToEn = mode === "vi-to-en";
  const sourceLang = isViToEn ? "vi" : "en";
  const targetLang = isViToEn ? "en" : "vi";

  const [status, setStatus] = useState<AudioPipelineStatus>("idle");
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [warningText, setWarningText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    isRecording,
    volumeLevel,
    micError,
    setMicError,
    startRecording,
    stopRecording,
    cancelRecording,
  } = useVoiceRecorder();

  const {
    isSpeaking,
    isLoadingAudio,
    ttsError,
    setTtsError,
    speakNow,
    stopAudio,
  } = useAudioPlayer();

  const effectiveStatus: AudioPipelineStatus = isSpeaking
    ? "speaking"
    : isRecording
    ? "listening"
    : status;

  const statusLabel = (() => {
    if (effectiveStatus === "listening") return "Đang nghe giọng nói...";
    if (effectiveStatus === "processing") return "Đang xử lý & nhận diện giọng nói...";
    if (effectiveStatus === "translating") return "Đang dịch sang ngôn ngữ đích...";
    if (effectiveStatus === "speaking" || isLoadingAudio) return "Đang phát âm thanh...";
    if (effectiveStatus === "error") return "Cần thử lại";
    return "Microphone sẵn sàng";
  })();

  const handleToggleMic = async () => {
    setWarningText(null);
    setTtsError(null);
    setMicError(null);

    if (isSpeaking || isLoadingAudio) {
      stopAudio();
    }

    if (!isRecording) {
      if (!isOnline) {
        setWarningText("Không có kết nối Internet. Vui lòng kiểm tra mạng trước khi thu âm.");
        setStatus("error");
        return;
      }
      const started = await startRecording();
      if (started) {
        setStatus("listening");
      } else {
        setStatus("error");
      }
      return;
    }

    // Stop recording -> transcribe -> translate -> speak
    setStatus("processing");
    const clip = await stopRecording();
    if (!clip) {
      setStatus("error");
      setWarningText("Chưa nghe rõ nội dung. Vui lòng giữ nút hoặc nói rõ ràng hơn.");
      return;
    }

    try {
      setStatus("translating");
      const result = await speechTranslateApi({
        audioBase64: clip.audioBase64,
        mimeType: clip.mimeType,
        direction: mode,
      });

      if (result.isUnclear && !result.translatedText) {
        setStatus("error");
        setWarningText(result.uncertaintyNote || "Chưa nghe rõ nội dung. Vui lòng nói lại.");
        return;
      }

      setSourceText(result.sourceText);
      setTranslatedText(result.translatedText);
      setWarningText(result.uncertaintyNote ? result.uncertaintyNote : null);
      setStatus("idle");

      void onSaveHistory({
        mode,
        speaker: isViToEn ? "user" : "partner",
        sourceLang,
        targetLang,
        sourceText: result.sourceText,
        translatedText: result.translatedText,
        uncertaintyNote: result.uncertaintyNote || undefined,
      });

      if (settings.autoSpeak && !settings.textOnlyMode && result.translatedText) {
        await speakNow({
          text: result.translatedText,
          language: targetLang,
          settings,
        });
      }
    } catch (err) {
      setStatus("error");
      setWarningText(
        err instanceof Error
          ? err.message
          : "Không thể dịch đoạn âm thanh vừa rồi. Vui lòng thử lại."
      );
    }
  };

  const handleReplay = () => {
    if (!translatedText.trim()) return;
    void speakNow({
      text: translatedText,
      language: targetLang,
      settings,
    });
  };

  const handleClear = () => {
    cancelRecording();
    stopAudio();
    setSourceText("");
    setTranslatedText("");
    setWarningText(null);
    setMicError(null);
    setTtsError(null);
    setStatus("idle");
  };

  const handleCopy = async () => {
    if (!translatedText) return;
    await navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleModeSwitch = () => {
    handleClear();
    onSwitchMode(isViToEn ? "en-to-vi" : "vi-to-en");
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      {/* Top Status & Mode Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span className={isViToEn ? "text-blue-700" : "text-emerald-700"}>
              {isViToEn ? "Tiếng Việt → Tiếng Anh" : "Tiếng Anh → Tiếng Việt"}
            </span>
            <span aria-hidden="true">·</span>
            <span>{isOnline ? "Kết nối ổn định" : "Ngoại tuyến"}</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
            {isViToEn
              ? "Tôi nói tiếng Việt – Phát tiếng Anh"
              : "Người đối diện nói tiếng Anh – Đọc tiếng Việt"}
          </h1>
          <p className="text-xs text-slate-600 mt-1">{statusLabel}</p>
        </div>

        <button
          type="button"
          onClick={handleModeSwitch}
          disabled={isRecording || status === "processing" || status === "translating"}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 transition-colors min-h-[44px] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Đổi chiều dịch</span>
        </button>
      </div>

      {/* Inline Quick Voice Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:px-5 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Giọng đọc:</span>
          <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onUpdateSettings({ voiceGender: "female" })}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                settings.voiceGender === "female"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Nữ
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ voiceGender: "male" })}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                settings.voiceGender === "male"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Nam
            </button>
          </div>

          {isViToEn && (
            <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onUpdateSettings({ englishAccent: "en-US" })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  settings.englishAccent === "en-US"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Anh-Mỹ
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ englishAccent: "en-GB" })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  settings.englishAccent === "en-GB"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Anh-Anh
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Tốc độ:</span>
          <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
            {(
              [
                { value: "slow", label: "Chậm" },
                { value: "normal", label: "Vừa" },
                { value: "fast", label: "Nhanh" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ speechSpeed: opt.value })}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  settings.speechSpeed === opt.value
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Warning / Error Alerts */}
      {(micError || ttsError || warningText) && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-sm text-amber-900"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            {micError && <p>{micError}</p>}
            {warningText && <p>{warningText}</p>}
            {ttsError && <p>{ttsError}</p>}
          </div>
        </div>
      )}

      {/* Center Content Area: Source + Translated Output */}
      <div className="grid grid-cols-1 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 min-h-[120px]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">
              {isViToEn ? "Tiếng Việt (Nội dung bạn nói)" : "English (Người đối diện nói)"}
            </span>
          </div>
          {sourceText ? (
            <p className="text-base sm:text-lg text-slate-800 leading-relaxed">{sourceText}</p>
          ) : (
            <p className="text-sm text-slate-400">
              {isRecording
                ? "Đang lắng nghe giọng nói của bạn..."
                : isViToEn
                ? 'Nhấn nút micro bên dưới và nói câu tiếng Việt (ví dụ: "Xin chào, tôi là giáo viên Vật lí ở Việt Nam.").'
                : 'Nhấn nút micro bên dưới khi người nước ngoài nói tiếng Anh (ví dụ: "Where are you from?").'}
            </p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 min-h-[150px]">
          <div className="flex items-center justify-between mb-2">
            <span
              className={`text-xs font-semibold ${
                isViToEn ? "text-blue-700" : "text-emerald-700"
              }`}
            >
              {isViToEn ? "English (Bản dịch phát cho người nước ngoài)" : "Tiếng Việt (Bản dịch dành cho bạn)"}
            </span>

            {translatedText && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 min-h-[36px] px-2 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Đã chép" : "Sao chép"}</span>
              </button>
            )}
          </div>

          {status === "processing" || status === "translating" ? (
            <div className="flex items-center gap-2.5 text-sm text-slate-600 py-4">
              <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
              <span>{statusLabel}</span>
            </div>
          ) : translatedText ? (
            <p
              className={`${FONT_SIZE_CLASSES[settings.fontSize]} font-semibold text-slate-900 leading-relaxed`}
            >
              {translatedText}
            </p>
          ) : (
            <p className="text-sm text-slate-400">
              Bản dịch tự nhiên và âm thanh sẽ hiển thị tại đây ngay sau khi thu âm xong.
            </p>
          )}
        </div>
      </div>

      {/* Bottom Controls & Waveform */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
        <AudioWaveform
          active={isRecording}
          volume={volumeLevel}
          accent={isViToEn ? "blue" : "emerald"}
        />

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={status === "processing" || status === "translating"}
            className={`w-full sm:w-auto min-w-[240px] min-h-[56px] px-6 py-3.5 rounded-2xl font-bold text-sm sm:text-base text-white flex items-center justify-center gap-2.5 shadow-sm transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer ${
              isRecording
                ? "bg-red-600 hover:bg-red-700"
                : isViToEn
                ? "bg-blue-700 hover:bg-blue-800"
                : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {status === "processing" || status === "translating" ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Đang dịch...</span>
              </>
            ) : isRecording ? (
              <>
                <Square className="w-5 h-5 fill-current" />
                <span>Dừng nói &amp; Dịch ngay</span>
              </>
            ) : (
              <>
                <Mic className="w-5 h-5" />
                <span>
                  {isViToEn ? "TÔI NÓI TIẾNG VIỆT" : "NGƯỜI ĐỐI DIỆN NÓI TIẾNG ANH"}
                </span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
            <button
              type="button"
              onClick={stopAudio}
              disabled={!isSpeaking && !isLoadingAudio}
              className="flex-1 sm:flex-none min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Square className="w-4 h-4" />
              <span>Dừng phát</span>
            </button>

            <button
              type="button"
              onClick={handleReplay}
              disabled={!translatedText || isRecording}
              className="flex-1 sm:flex-none min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Nghe lại</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="min-h-[48px] min-w-[48px] px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 flex items-center justify-center gap-1.5 cursor-pointer"
              aria-label="Xóa nội dung"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
