import { useCallback, useEffect, useRef, useState } from "react";
import { speedToPlaybackRate, synthesizeSpeechApi } from "../services/api";
import type { LanguageCode, VoiceSettings } from "../types";

interface SpeakRequest {
  text: string;
  language: LanguageCode;
  settings: VoiceSettings;
  onStart?: () => void;
  onEnd?: () => void;
}

function base64ToWavUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
  return URL.createObjectURL(blob);
}

export function useAudioPlayer() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const isSpeakingRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const queueRef = useRef<SpeakRequest[]>([]);
  const isProcessingQueueRef = useRef(false);
  const cancelTokenRef = useRef(0);

  const cleanupCurrentAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setIsLoadingAudio(false);
  }, []);

  const stopAudio = useCallback(() => {
    cancelTokenRef.current += 1;
    queueRef.current = [];
    isProcessingQueueRef.current = false;
    cleanupCurrentAudio();
  }, [cleanupCurrentAudio]);

  const playSingleRequest = useCallback(
    async (req: SpeakRequest, token: number): Promise<void> => {
      const cleanText = req.text.trim();
      if (!cleanText) return;

      setTtsError(null);
      setIsLoadingAudio(true);

      try {
        const res = await synthesizeSpeechApi({
          text: cleanText,
          language: req.language,
          voiceGender: req.settings.voiceGender,
          englishAccent: req.settings.englishAccent,
          vietnameseRegion: req.settings.vietnameseRegion,
        });

        if (cancelTokenRef.current !== token) return;

        const objectUrl = base64ToWavUrl(res.audioBase64, res.mimeType);
        currentUrlRef.current = objectUrl;

        await new Promise<void>((resolve) => {
          if (cancelTokenRef.current !== token) {
            resolve();
            return;
          }

          const audio = new Audio(objectUrl);
          audio.playbackRate = speedToPlaybackRate(req.settings.speechSpeed);
          audio.preservesPitch = true;
          audioRef.current = audio;

          const finish = () => {
            cleanupCurrentAudio();
            req.onEnd?.();
            resolve();
          };

          audio.onended = finish;
          audio.onerror = () => {
            setTtsError("Không thể phát âm thanh trên thiết bị này.");
            finish();
          };

          isSpeakingRef.current = true;
          setIsLoadingAudio(false);
          setIsSpeaking(true);
          req.onStart?.();

          audio.play().catch(() => {
            setTtsError("Trình duyệt chặn tự động phát âm thanh. Nhấn Nghe lại để phát.");
            finish();
          });
        });
      } catch (err) {
        if (cancelTokenRef.current === token) {
          setTtsError(
            err instanceof Error ? err.message : "Không thể tổng hợp giọng nói lúc này."
          );
          cleanupCurrentAudio();
          req.onEnd?.();
        }
      }
    },
    [cleanupCurrentAudio]
  );

  const speakNow = useCallback(
    async (req: SpeakRequest) => {
      stopAudio();
      const token = cancelTokenRef.current;
      await playSingleRequest(req, token);
    },
    [playSingleRequest, stopAudio]
  );

  const enqueueSpeech = useCallback(
    (req: SpeakRequest) => {
      queueRef.current.push(req);
      if (isProcessingQueueRef.current) return;

      const token = cancelTokenRef.current;
      isProcessingQueueRef.current = true;

      const drain = async () => {
        while (queueRef.current.length > 0 && cancelTokenRef.current === token) {
          const next = queueRef.current.shift();
          if (next) {
            await playSingleRequest(next, token);
          }
        }
        if (cancelTokenRef.current === token) {
          isProcessingQueueRef.current = false;
        }
      };

      void drain();
    },
    [playSingleRequest]
  );

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  return {
    isSpeaking,
    isSpeakingRef,
    isLoadingAudio,
    ttsError,
    setTtsError,
    speakNow,
    enqueueSpeech,
    stopAudio,
  };
}
