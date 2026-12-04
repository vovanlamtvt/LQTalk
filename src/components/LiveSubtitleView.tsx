import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useAudioPlayer } from "../hooks/useAudioPlayer";
import { mapMicErrorToVietnamese } from "../hooks/useVoiceRecorder";
import { speechTranslateApi } from "../services/api";
import type { ConversationEntry, FontSizeOption, VoiceSettings } from "../types";

interface LiveSubtitleItem {
  id: string;
  english: string;
  vietnamese: string;
  isUnclear?: boolean;
  uncertaintyNote?: string;
}

interface LiveSubtitleViewProps {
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

const FONT_SCALE_ORDER: FontSizeOption[] = ["sm", "md", "lg", "xl"];
const VIETNAMESE_TEXT_CLASS: Record<FontSizeOption, string> = {
  sm: "text-base sm:text-lg",
  md: "text-lg sm:text-xl",
  lg: "text-xl sm:text-2xl",
  xl: "text-2xl sm:text-3xl",
};

function downsampleToInt16Base64(input: Float32Array, inputSampleRate: number): string {
  const targetRate = 16000;
  let samples: Float32Array;

  if (inputSampleRate === targetRate) {
    samples = input;
  } else {
    const ratio = inputSampleRate / targetRate;
    const newLength = Math.max(1, Math.round(input.length / ratio));
    samples = new Float32Array(newLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < samples.length) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
        accum += input[i];
        count++;
      }
      samples[offsetResult] = count > 0 ? accum / count : 0;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }
  }

  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

export function LiveSubtitleView({
  settings,
  onUpdateSettings,
  onSaveHistory,
  isOnline,
}: LiveSubtitleViewProps) {
  const [listenState, setListenState] = useState<"idle" | "listening" | "paused">("idle");
  const [readTranslationAloud, setReadTranslationAloud] = useState(false); // Default OFF per spec
  const [items, setItems] = useState<LiveSubtitleItem[]>([]);
  const [interimEnglish, setInterimEnglish] = useState("");
  const [pendingEnglish, setPendingEnglish] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [usingChunkFallback, setUsingChunkFallback] = useState(false);

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fallbackRecorderRef = useRef<MediaRecorder | null>(null);
  const listenStateRef = useRef(listenState);
  const readAloudRef = useRef(readTranslationAloud);
  const settingsRef = useRef(settings);
  const fallbackStartedRef = useRef(false);
  const wsReadyRef = useRef(false);

  listenStateRef.current = listenState;
  readAloudRef.current = readTranslationAloud;
  settingsRef.current = settings;

  const {
    isSpeaking,
    isSpeakingRef,
    enqueueSpeech,
    speakNow,
    stopAudio,
  } = useAudioPlayer();

  useEffect(() => {
    if (settings.autoScroll && feedEndRef.current) {
      feedEndRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [items, interimEnglish, pendingEnglish, settings.autoScroll]);

  const teardownStreaming = useCallback(() => {
    if (fallbackTimerRef.current) {
      clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (fallbackRecorderRef.current && fallbackRecorderRef.current.state !== "inactive") {
      try {
        fallbackRecorderRef.current.stop();
      } catch {
        // ignore
      }
      fallbackRecorderRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "flush" }));
      }
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      teardownStreaming();
      stopAudio();
    };
  }, [stopAudio, teardownStreaming]);

  const handleCompletedSegment = useCallback(
    (seg: LiveSubtitleItem) => {
      setItems((prev) => [...prev, seg]);
      setPendingEnglish("");
      setInterimEnglish("");

      if (!seg.isUnclear && seg.english && seg.vietnamese) {
        void onSaveHistory({
          mode: "live",
          speaker: "partner",
          sourceLang: "en",
          targetLang: "vi",
          sourceText: seg.english,
          translatedText: seg.vietnamese,
          uncertaintyNote: seg.uncertaintyNote,
        });

        if (readAloudRef.current && !settingsRef.current.textOnlyMode) {
          enqueueSpeech({
            text: seg.vietnamese,
            language: "vi",
            settings: settingsRef.current,
          });
        }
      }
    },
    [enqueueSpeech, onSaveHistory]
  );

  const startChunkFallback = useCallback(
    (stream: MediaStream) => {
      if (fallbackStartedRef.current) return;
      fallbackStartedRef.current = true;
      setUsingChunkFallback(true);
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "audio/webm";

      const runCycle = () => {
        if (listenStateRef.current !== "listening" || isSpeakingRef.current) return;
        let chunks: Blob[] = [];
        const recorder = new MediaRecorder(stream, { mimeType });
        fallbackRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = async () => {
          if (chunks.length === 0) return;
          const blob = new Blob(chunks, { type: mimeType });
          chunks = [];
          if (blob.size < 1200) return;

          const reader = new FileReader();
          reader.onloadend = async () => {
            const raw = typeof reader.result === "string" ? reader.result : "";
            const base64 = raw.includes(",") ? raw.split(",")[1] : raw;
            if (!base64) return;
            try {
              const res = await speechTranslateApi({
                audioBase64: base64,
                mimeType,
                direction: "en-to-vi",
              });
              if (!res.isUnclear && res.sourceText && res.translatedText) {
                handleCompletedSegment({
                  id: `fb_${Date.now()}`,
                  english: res.sourceText,
                  vietnamese: res.translatedText,
                  uncertaintyNote: res.uncertaintyNote || undefined,
                });
              }
            } catch {
              // keep listening silently across transient segment error
            }
          };
          reader.readAsDataURL(blob);
        };

        recorder.start();
        setTimeout(() => {
          if (recorder.state === "recording") {
            recorder.stop();
          }
        }, 4200);
      };

      runCycle();
      fallbackTimerRef.current = setInterval(runCycle, 4500);
    },
    [handleCompletedSegment, isSpeakingRef]
  );

  const startLiveListening = async () => {
    setErrorMsg(null);
    if (!isOnline) {
      setErrorMsg("Cần kết nối Internet để nghe và dịch trực tiếp.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Trình duyệt này không hỗ trợ thu âm trực tiếp.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      setListenState("listening");
      listenStateRef.current = "listening";
      setUsingChunkFallback(false);
      fallbackStartedRef.current = false;
      wsReadyRef.current = false;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live-transcribe?lang=en`);
      wsRef.current = ws;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(ctx.destination);

      processor.onaudioprocess = (event) => {
        if (
          listenStateRef.current !== "listening" ||
          isSpeakingRef.current ||
          !wsRef.current ||
          wsRef.current.readyState !== WebSocket.OPEN
        ) {
          return;
        }
        const inputData = event.inputBuffer.getChannelData(0);
        // Quick silence gate to avoid streaming empty background noise
        let peak = 0;
        for (let i = 0; i < inputData.length; i++) {
          const abs = Math.abs(inputData[i]);
          if (abs > peak) peak = abs;
        }
        if (peak < 0.008) return;

        const pcmBase64 = downsampleToInt16Base64(inputData, ctx.sampleRate);
        wsRef.current.send(JSON.stringify({ audio: pcmBase64 }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            id?: string;
            text?: string;
            sourceText?: string;
            translatedText?: string;
            isUnclear?: boolean;
            uncertaintyNote?: string;
            message?: string;
          };

          if (msg.type === "ready") {
            wsReadyRef.current = true;
          } else if (msg.type === "interim") {
            setInterimEnglish(msg.text || "");
          } else if (msg.type === "transcript") {
            setPendingEnglish(msg.text || "");
          } else if (msg.type === "translation") {
            handleCompletedSegment({
              id: msg.id || `live_${Date.now()}`,
              english: msg.sourceText || "",
              vietnamese: msg.translatedText || "",
              isUnclear: msg.isUnclear,
              uncertaintyNote: msg.uncertaintyNote || undefined,
            });
          } else if (msg.type === "fallback_required") {
            if (processorRef.current) {
              processorRef.current.disconnect();
              processorRef.current = null;
            }
            ws.close();
            startChunkFallback(stream);
          } else if (msg.type === "error" && msg.message) {
            setErrorMsg(msg.message);
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      ws.onerror = () => {
        if (listenStateRef.current === "listening" && streamRef.current) {
          startChunkFallback(streamRef.current);
        }
      };

      ws.onclose = () => {
        if (
          listenStateRef.current === "listening" &&
          streamRef.current &&
          !wsReadyRef.current
        ) {
          startChunkFallback(streamRef.current);
        }
      };
    } catch (err) {
      teardownStreaming();
      setListenState("idle");
      setErrorMsg(mapMicErrorToVietnamese(err));
    }
  };

  const handlePause = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "flush" }));
    }
    setListenState("paused");
  };

  const handleResume = () => {
    if (!streamRef.current) {
      void startLiveListening();
      return;
    }
    setListenState("listening");
  };

  const handleStopAll = () => {
    teardownStreaming();
    stopAudio();
    setListenState("idle");
  };

  const handleClear = () => {
    setItems([]);
    setInterimEnglish("");
    setPendingEnglish("");
    setErrorMsg(null);
  };

  const handleCopyAll = async () => {
    if (items.length === 0) return;
    const textBlock = items
      .map((item) => `ENGLISH: ${item.english}\nTIẾNG VIỆT: ${item.vietnamese}`)
      .join("\n\n");
    await navigator.clipboard.writeText(textBlock);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const stepFontSize = (delta: 1 | -1) => {
    const idx = FONT_SCALE_ORDER.indexOf(settings.fontSize);
    const nextIdx = Math.max(0, Math.min(FONT_SCALE_ORDER.length - 1, idx + delta));
    onUpdateSettings({ fontSize: FONT_SCALE_ORDER[nextIdx] });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4">
      {/* Header Panel */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              DỊCH TRỰC TIẾP ANH → VIỆT
            </h1>
            <div className="mt-1 flex items-center gap-2 text-xs font-medium">
              {listenState === "listening" ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                  Đang nghe liên tục{isSpeaking ? " (tạm khóa mic khi phát tiếng Việt)" : "..."}
                </span>
              ) : listenState === "paused" ? (
                <span className="text-amber-700 font-semibold">Đã tạm dừng nghe</span>
              ) : (
                <span className="text-slate-500">Sẵn sàng nhận diện lời nói tiếng Anh</span>
              )}
              {usingChunkFallback && listenState === "listening" && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-500">Chế độ theo đoạn tự động</span>
                </>
              )}
            </div>
          </div>

          {/* Font Zoom + Auto-Scroll + Read Aloud Switch */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => stepFontSize(-1)}
                disabled={settings.fontSize === "sm"}
                aria-label="Thu nhỏ chữ"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-semibold text-slate-700">Cỡ chữ</span>
              <button
                type="button"
                onClick={() => stepFontSize(1)}
                disabled={settings.fontSize === "xl"}
                aria-label="Phóng to chữ"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyAll}
              disabled={items.length === 0}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Đã sao chép" : "Sao chép bản dịch"}</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={items.length === 0 && !interimEnglish && !pendingEnglish}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Xóa nội dung</span>
            </button>
          </div>
        </div>

        {/* Default-OFF Read Vietnamese Aloud Toggle */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-center gap-3 cursor-pointer select-none min-h-[40px]">
            <input
              type="checkbox"
              checked={readTranslationAloud}
              onChange={(e) => {
                const checked = e.target.checked;
                setReadTranslationAloud(checked);
                if (!checked) stopAudio();
              }}
              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-sm font-medium text-slate-800">
              Đọc bản dịch tiếng Việt bằng giọng nói
            </span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={settings.autoScroll}
              onChange={(e) => onUpdateSettings({ autoScroll: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Tự động cuộn xuống câu mới</span>
          </label>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-sm text-amber-900"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Live Translation Subtitle Feed */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 min-h-[340px] max-h-[55vh] overflow-y-auto space-y-5">
        {items.length === 0 && !interimEnglish && !pendingEnglish ? (
          <div className="h-64 flex flex-col items-center justify-center text-center px-4">
            <p className="text-base font-semibold text-slate-700">
              Màn hình phụ đề hội nghị trực tiếp
            </p>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md">
              Nhấn &ldquo;BẮT ĐẦU NGHE&rdquo; khi người nước ngoài nói tiếng Anh. Câu tiếng Anh gốc sẽ hiện phía trên và bản dịch tiếng Việt rõ nét sẽ hiện liên tục bên dưới.
            </p>
          </div>
        ) : (
          <>
            {items.map((item) => (
              <div
                key={item.id}
                className="pb-4 border-b border-slate-100 last:border-b-0 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1">
                    <p className="text-[11px] font-bold tracking-wider text-slate-400">
                      ENGLISH
                    </p>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      {item.english}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void speakNow({
                        text: item.vietnamese,
                        language: "vi",
                        settings,
                      })
                    }
                    aria-label="Nghe câu tiếng Việt này"
                    className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:text-blue-700 hover:bg-blue-50 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] font-bold tracking-wider text-emerald-700">
                    TIẾNG VIỆT
                  </p>
                  <p
                    className={`${VIETNAMESE_TEXT_CLASS[settings.fontSize]} font-bold text-slate-900 leading-snug`}
                  >
                    {item.vietnamese}
                  </p>
                  {item.uncertaintyNote && (
                    <p className="text-xs text-amber-700">{item.uncertaintyNote}</p>
                  )}
                </div>
              </div>
            ))}

            {(pendingEnglish || interimEnglish) && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
                <p className="text-[11px] font-semibold text-blue-700">
                  Đang nhận diện tạm thời...
                </p>
                <p className="text-sm text-slate-600 italic">
                  {[pendingEnglish, interimEnglish].filter(Boolean).join(" ")}
                </p>
              </div>
            )}
          </>
        )}
        <div ref={feedEndRef} />
      </div>

      {/* Bottom Action Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-center gap-3">
        {listenState === "idle" ? (
          <button
            type="button"
            onClick={() => void startLiveListening()}
            className="w-full sm:w-auto min-w-[240px] min-h-[52px] px-6 py-3 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <Mic className="w-5 h-5" />
            <span>BẮT ĐẦU NGHE</span>
          </button>
        ) : (
          <>
            {listenState === "listening" ? (
              <button
                type="button"
                onClick={handlePause}
                className="flex-1 sm:flex-none min-w-[160px] min-h-[52px] px-6 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Pause className="w-5 h-5" />
                <span>TẠM DỪNG</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResume}
                className="flex-1 sm:flex-none min-w-[160px] min-h-[52px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5" />
                <span>TIẾP TỤC</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStopAll}
              className="min-h-[52px] px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>DỪNG NGHE</span>
            </button>
          </>
        )}

        {isSpeaking && (
          <button
            type="button"
            onClick={stopAudio}
            className="min-h-[52px] px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Dừng đọc</span>
          </button>
        )}
      </div>
    </div>
  );
}
