import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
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
import type { ConversationEntry, LanguageCode, VoiceSettings } from "../types";
import { AudioWaveform } from "./AudioWaveform";

interface BilingualTurn {
  id: string;
  speaker: "user" | "partner";
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  sourceText: string;
  translatedText: string;
  uncertaintyNote?: string;
  timestampMs: number;
}

interface BilingualChatViewProps {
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

export function BilingualChatView({
  settings,
  onSaveHistory,
  isOnline,
}: BilingualChatViewProps) {
  const [turns, setTurns] = useState<BilingualTurn[]>([]);
  const [activeSpeaker, setActiveSpeaker] = useState<"user" | "partner" | null>(null);
  const [processingSpeaker, setProcessingSpeaker] = useState<"user" | "partner" | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (settings.autoScroll && listEndRef.current) {
      listEndRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [turns, settings.autoScroll]);

  const handleSpeakerAction = async (speaker: "user" | "partner") => {
    setWarningMsg(null);
    setMicError(null);
    setTtsError(null);

    // Stop any ongoing playback before opening mic (echo prevention)
    if (isSpeaking || isLoadingAudio) {
      stopAudio();
    }

    // If currently recording the same speaker -> stop & translate
    if (isRecording && activeSpeaker === speaker) {
      setProcessingSpeaker(speaker);
      const clip = await stopRecording();
      setActiveSpeaker(null);

      if (!clip) {
        setProcessingSpeaker(null);
        setWarningMsg("Chưa nghe rõ nội dung. Vui lòng nói lại.");
        return;
      }

      const direction = speaker === "user" ? "vi-to-en" : "en-to-vi";
      const sourceLang: LanguageCode = speaker === "user" ? "vi" : "en";
      const targetLang: LanguageCode = speaker === "user" ? "en" : "vi";

      try {
        const contextPayload = turns.slice(-3).map((t) => ({
          source: t.sourceText,
          translated: t.translatedText,
        }));

        const res = await speechTranslateApi({
          audioBase64: clip.audioBase64,
          mimeType: clip.mimeType,
          direction,
          context: contextPayload,
        });

        setProcessingSpeaker(null);

        if (res.isUnclear && !res.translatedText) {
          setWarningMsg(res.uncertaintyNote || "Chưa nghe rõ nội dung. Vui lòng nói lại.");
          return;
        }

        const newTurn: BilingualTurn = {
          id: `bi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          speaker,
          sourceLang,
          targetLang,
          sourceText: res.sourceText,
          translatedText: res.translatedText,
          uncertaintyNote: res.uncertaintyNote || undefined,
          timestampMs: Date.now(),
        };

        setTurns((prev) => [...prev, newTurn]);
        if (res.uncertaintyNote) {
          setWarningMsg(res.uncertaintyNote);
        }

        void onSaveHistory({
          mode: "bilingual",
          speaker,
          sourceLang,
          targetLang,
          sourceText: res.sourceText,
          translatedText: res.translatedText,
          uncertaintyNote: res.uncertaintyNote || undefined,
        });

        // Echo-safe speech output (mic already stopped & closed)
        if (settings.autoSpeak && !settings.textOnlyMode && res.translatedText) {
          await speakNow({
            text: res.translatedText,
            language: targetLang,
            settings,
          });
        }
      } catch (err) {
        setProcessingSpeaker(null);
        setWarningMsg(
          err instanceof Error
            ? err.message
            : "Không thể xử lý hội thoại lúc này. Vui lòng thử lại."
        );
      }
      return;
    }

    // If another speaker was recording, cancel it first
    if (isRecording) {
      cancelRecording();
      setActiveSpeaker(null);
    }

    if (!isOnline) {
      setWarningMsg("Không có kết nối Internet. Vui lòng kiểm tra mạng.");
      return;
    }

    const started = await startRecording();
    if (started) {
      setActiveSpeaker(speaker);
    }
  };

  const handleCopyTurn = async (turn: BilingualTurn) => {
    await navigator.clipboard.writeText(`${turn.sourceText}\n${turn.translatedText}`);
    setCopiedId(turn.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const formatTime = (ms: number) => {
    return new Date(ms).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const micBlockedBySpeech = isSpeaking || isLoadingAudio;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
            HỘI THOẠI SONG NGỮ HAI CHIỀU
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {isRecording
              ? activeSpeaker === "user"
                ? "Đang nghe bạn nói tiếng Việt..."
                : "Đang nghe người đối diện nói tiếng Anh..."
              : processingSpeaker
              ? "Đang dịch lượt hội thoại..."
              : micBlockedBySpeech
              ? "Đang phát giọng dịch (tự động tạm khóa micro chống vọng âm)"
              : "Luân phiên nhấn hai nút bên dưới để giao tiếp trực tiếp"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            cancelRecording();
            stopAudio();
            setTurns([]);
            setWarningMsg(null);
          }}
          disabled={turns.length === 0}
          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-40 shrink-0 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span className="hidden sm:inline">Xóa cuộc trò chuyện</span>
        </button>
      </div>

      {(micError || ttsError || warningMsg) && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-sm text-amber-900"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            {micError && <p>{micError}</p>}
            {warningMsg && <p>{warningMsg}</p>}
            {ttsError && <p>{ttsError}</p>}
          </div>
        </div>
      )}

      {/* Dialogue Stream */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 min-h-[300px] max-h-[50vh] overflow-y-auto space-y-4">
        {turns.length === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center text-center px-4">
            <p className="text-base font-semibold text-slate-700">
              Chưa có lượt hội thoại nào
            </p>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md">
              Bạn nhấn &ldquo;TÔI NÓI TIẾNG VIỆT&rdquo; để nói trước, hoặc đưa điện thoại để người nước ngoài nhấn &ldquo;NGƯỜI ĐỐI DIỆN NÓI TIẾNG ANH&rdquo;.
            </p>
          </div>
        ) : (
          turns.map((turn) => {
            const isUser = turn.speaker === "user";
            return (
              <div
                key={turn.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[90%] sm:max-w-[80%] rounded-2xl p-4 border space-y-2 ${
                    isUser
                      ? "bg-blue-50/70 border-blue-200"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 text-xs text-slate-500">
                    <span
                      className={`font-bold ${
                        isUser ? "text-blue-700" : "text-emerald-700"
                      }`}
                    >
                      {isUser ? "Người dùng (Tiếng Việt)" : "Người đối diện (English)"}
                    </span>
                    <span className="tabular-nums font-mono text-[11px]">
                      {formatTime(turn.timestampMs)}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {turn.sourceText}
                  </p>
                  <p className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {turn.translatedText}
                  </p>

                  {turn.uncertaintyNote && (
                    <p className="text-xs text-amber-700">{turn.uncertaintyNote}</p>
                  )}

                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void speakNow({
                          text: turn.translatedText,
                          language: turn.targetLang,
                          settings,
                        })
                      }
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Phát lại</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyTurn(turn)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === turn.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === turn.id ? "Đã chép" : "Chép"}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Echo-Safe Dual Large Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        {isRecording && (
          <AudioWaveform
            active={isRecording}
            volume={volumeLevel}
            accent={activeSpeaker === "user" ? "blue" : "emerald"}
          />
        )}

        {micBlockedBySpeech && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs sm:text-sm text-blue-900">
            <span className="font-medium">
              Đang phát âm thanh dịch — tạm khóa micro để tránh vọng âm.
            </span>
            <button
              type="button"
              onClick={stopAudio}
              className="px-3 py-1.5 rounded-lg bg-white border border-blue-300 font-semibold text-blue-800 hover:bg-blue-100 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Dừng phát</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={
              Boolean(processingSpeaker) ||
              micBlockedBySpeech ||
              (isRecording && activeSpeaker === "partner")
            }
            onClick={() => void handleSpeakerAction("user")}
            className={`min-h-[60px] px-5 py-3.5 rounded-2xl font-bold text-sm sm:text-base text-white flex items-center justify-center gap-2.5 shadow-sm transition-all active:scale-[0.98] disabled:opacity-45 cursor-pointer ${
              isRecording && activeSpeaker === "user"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-blue-700 hover:bg-blue-800"
            }`}
          >
            {processingSpeaker === "user" ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Đang dịch sang tiếng Anh...</span>
              </>
            ) : isRecording && activeSpeaker === "user" ? (
              <>
                <Square className="w-5 h-5 fill-current" />
                <span>Dừng &amp; Dịch sang Tiếng Anh</span>
              </>
            ) : (
              <>
                <Mic className="w-5 h-5" />
                <span>TÔI NÓI TIẾNG VIỆT</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={
              Boolean(processingSpeaker) ||
              micBlockedBySpeech ||
              (isRecording && activeSpeaker === "user")
            }
            onClick={() => void handleSpeakerAction("partner")}
            className={`min-h-[60px] px-5 py-3.5 rounded-2xl font-bold text-sm sm:text-base text-white flex items-center justify-center gap-2.5 shadow-sm transition-all active:scale-[0.98] disabled:opacity-45 cursor-pointer ${
              isRecording && activeSpeaker === "partner"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {processingSpeaker === "partner" ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Đang dịch sang tiếng Việt...</span>
              </>
            ) : isRecording && activeSpeaker === "partner" ? (
              <>
                <Square className="w-5 h-5 fill-current" />
                <span>Dừng &amp; Dịch sang Tiếng Việt</span>
              </>
            ) : (
              <>
                <Mic className="w-5 h-5" />
                <span>NGƯỜI ĐỐI DIỆN NÓI TIẾNG ANH</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
