import { useCallback, useEffect, useRef, useState } from "react";

export interface RecordedClip {
  audioBase64: string;
  mimeType: string;
  durationMs: number;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Không thể đọc dữ liệu âm thanh vừa thu."));
    reader.readAsDataURL(blob);
  });
}

export function mapMicErrorToVietnamese(error: unknown): string {
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name: unknown }).name)
      : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Microphone chưa được cấp quyền. Vui lòng cho phép trình duyệt sử dụng micro trong phần cài đặt trang web.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "Không tìm thấy microphone trên thiết bị. Vui lòng kiểm tra tai nghe hoặc micro.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Microphone đang được ứng dụng khác sử dụng. Vui lòng đóng ứng dụng đó và thử lại.";
  }
  return "Không thể truy cập microphone. Vui lòng kiểm tra quyền micro và thử lại.";
}

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopMeterAndStream = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setVolumeLevel(0);
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startRecording = useCallback(async (): Promise<boolean> => {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("Trình duyệt này không hỗ trợ thu âm microphone.");
      return false;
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

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      // Live RMS audio meter for waveform
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!audioCtxRef.current) return;
          analyser.getByteTimeDomainData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const normalized = (dataArray[i] - 128) / 128;
            sum += normalized * normalized;
          }
          const rms = Math.sqrt(sum / dataArray.length);
          setVolumeLevel(Math.min(1, rms * 4.2));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

      startTimeRef.current = Date.now();
      recorder.start(200);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      return true;
    } catch (err) {
      stopMeterAndStream();
      setMicError(mapMicErrorToVietnamese(err));
      return false;
    }
  }, [stopMeterAndStream]);

  const stopRecording = useCallback((): Promise<RecordedClip | null> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === "inactive") {
        stopMeterAndStream();
        setIsRecording(false);
        resolve(null);
        return;
      }

      const finalMime = recorder.mimeType || "audio/webm";
      const durationMs = Date.now() - startTimeRef.current;

      recorder.onstop = async () => {
        stopMeterAndStream();
        setIsRecording(false);
        mediaRecorderRef.current = null;

        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        if (blob.size < 400 || durationMs < 250) {
          resolve(null);
          return;
        }
        try {
          const audioBase64 = await blobToBase64(blob);
          resolve({
            audioBase64,
            mimeType: finalMime,
            durationMs,
          });
        } catch {
          resolve(null);
        }
      };

      recorder.stop();
    });
  }, [stopMeterAndStream]);

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = null;
      recorder.stop();
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    stopMeterAndStream();
    setIsRecording(false);
  }, [stopMeterAndStream]);

  useEffect(() => {
    return () => {
      cancelRecording();
    };
  }, [cancelRecording]);

  return {
    isRecording,
    volumeLevel,
    micError,
    setMicError,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
