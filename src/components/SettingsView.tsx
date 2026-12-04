import { useState } from "react";
import { Loader2, LogOut, Trash2, Volume2 } from "lucide-react";
import { useAudioPlayer } from "../hooks/useAudioPlayer";
import type { AuthUserSummary, VoiceSettings } from "../types";

interface SettingsViewProps {
  user: AuthUserSummary;
  settings: VoiceSettings;
  onUpdateSettings: (partial: Partial<VoiceSettings>) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onRequestLogout: () => void;
  historyCount: number;
}

export function SettingsView({
  user,
  settings,
  onUpdateSettings,
  onClearHistory,
  onRequestLogout,
  historyCount,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const { isSpeaking, isLoadingAudio, ttsError, speakNow, stopAudio } = useAudioPlayer();

  const handleTestVoice = (lang: "en" | "vi") => {
    const sampleText =
      lang === "en"
        ? "Hello! I am VietTalk, your bilingual voice assistant."
        : "Xin chào! Tôi là VietTalk, trợ lý giao tiếp song ngữ của bạn.";
    void speakNow({ text: sampleText, language: lang, settings });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
          Cài đặt giọng nói &amp; tài khoản
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Mọi thay đổi được lưu và đồng bộ ngay với tài khoản Google của bạn.
        </p>
      </div>

      {/* Google Account Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-blue-700 text-white flex items-center justify-center font-bold text-lg shrink-0">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 truncate">
              {user.displayName}
            </h2>
            <p className="text-sm text-slate-600 truncate">{user.email}</p>
            <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
              UID: {user.uid}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRequestLogout}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Đăng xuất</span>
        </button>
      </section>

      {/* Voice & Language Settings */}
      <section className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {/* 1 & 2: Ngôn ngữ đầu vào / đầu ra */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-900">
              1. Ngôn ngữ đầu vào mặc định
            </label>
            <select
              value={settings.inputLang}
              onChange={(e) => {
                const inputLang = e.target.value === "en" ? "en" : "vi";
                void onUpdateSettings({
                  inputLang,
                  outputLang: inputLang === "vi" ? "en" : "vi",
                });
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800"
            >
              <option value="vi">Tiếng Việt</option>
              <option value="en">Tiếng Anh</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-900">
              2. Ngôn ngữ đầu ra mặc định
            </label>
            <select
              value={settings.outputLang}
              onChange={(e) => {
                const outputLang = e.target.value === "vi" ? "vi" : "en";
                void onUpdateSettings({
                  outputLang,
                  inputLang: outputLang === "vi" ? "en" : "vi",
                });
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800"
            >
              <option value="en">Tiếng Anh</option>
              <option value="vi">Tiếng Việt</option>
            </select>
          </div>
        </div>

        {/* 3. Chọn giọng nam/nữ */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">3. Giọng đọc nam / nữ</h3>
            <p className="text-xs text-slate-500">Áp dụng cho cả tiếng Anh và tiếng Việt</p>
          </div>
          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => void onUpdateSettings({ voiceGender: "female" })}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                settings.voiceGender === "female"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Giọng Nữ
            </button>
            <button
              type="button"
              onClick={() => void onUpdateSettings({ voiceGender: "male" })}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                settings.voiceGender === "male"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Giọng Nam
            </button>
          </div>
        </div>

        {/* 4. Chọn giọng Anh-Mỹ / Anh-Anh */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              4. Giọng tiếng Anh (Anh-Mỹ / Anh-Anh)
            </h3>
            <p className="text-xs text-slate-500">Ngữ âm khi ứng dụng phát câu tiếng Anh</p>
          </div>
          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => void onUpdateSettings({ englishAccent: "en-US" })}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                settings.englishAccent === "en-US"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Anh – Mỹ
            </button>
            <button
              type="button"
              onClick={() => void onUpdateSettings({ englishAccent: "en-GB" })}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                settings.englishAccent === "en-GB"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Anh – Anh
            </button>
          </div>
        </div>

        {/* 5. Chọn giọng tiếng Việt */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              5. Phong cách giọng tiếng Việt
            </h3>
            <p className="text-xs text-slate-500">Ưu tiên vùng miền khi đọc bản dịch tiếng Việt</p>
          </div>
          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => void onUpdateSettings({ vietnameseRegion: "north" })}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                settings.vietnameseRegion === "north"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Miền Bắc
            </button>
            <button
              type="button"
              onClick={() => void onUpdateSettings({ vietnameseRegion: "south" })}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                settings.vietnameseRegion === "south"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Miền Nam
            </button>
          </div>
        </div>

        {/* 6. Tốc độ đọc */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">6. Tốc độ đọc</h3>
            <p className="text-xs text-slate-500">Mặc định ở mức bình thường để dễ nghe</p>
          </div>
          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
            {(
              [
                { value: "slow", label: "Chậm" },
                { value: "normal", label: "Bình thường" },
                { value: "fast", label: "Nhanh" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => void onUpdateSettings({ speechSpeed: opt.value })}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  settings.speechSpeed === opt.value
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Nghe thử giọng đọc */}
        <div className="p-5 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-slate-600">
            Nghe thử giọng đọc AI với cấu hình hiện tại
            {ttsError && <p className="text-red-600 mt-1">{ttsError}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleTestVoice("en")}
              disabled={isLoadingAudio}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isLoadingAudio ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-blue-700" />
              )}
              <span>Thử tiếng Anh</span>
            </button>
            <button
              type="button"
              onClick={() => handleTestVoice("vi")}
              disabled={isLoadingAudio}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>Thử tiếng Việt</span>
            </button>
            {isSpeaking && (
              <button
                type="button"
                onClick={stopAudio}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Dừng
              </button>
            )}
          </div>
        </div>

        {/* 7, 8, 9: Toggles */}
        <div className="p-5 space-y-4">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                7. Tự động phát âm thanh sau khi dịch
              </span>
              <span className="text-xs text-slate-500">
                Áp dụng trong chế độ dịch giọng nói và hội thoại song ngữ
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.autoSpeak}
              onChange={(e) => void onUpdateSettings({ autoSpeak: e.target.checked })}
              className="w-5 h-5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                8. Tự động cuộn bản dịch
              </span>
              <span className="text-xs text-slate-500">
                Tự cuộn đến câu mới nhất trong dịch trực tiếp và hội thoại
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.autoScroll}
              onChange={(e) => void onUpdateSettings({ autoScroll: e.target.checked })}
              className="w-5 h-5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                9. Chế độ chỉ hiển thị văn bản
              </span>
              <span className="text-xs text-slate-500">
                Tắt toàn bộ phát âm thanh tự động (hữu ích trong cuộc họp yên tĩnh)
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.textOnlyMode}
              onChange={(e) => void onUpdateSettings({ textOnlyMode: e.target.checked })}
              className="w-5 h-5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
          </label>
        </div>

        {/* 10. Kích thước chữ */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">10. Kích thước chữ bản dịch</h3>
            <p className="text-xs text-slate-500">Phóng to chữ giúp đọc nhanh từ xa</p>
          </div>
          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
            {(
              [
                { value: "sm", label: "Nhỏ" },
                { value: "md", label: "Vừa" },
                { value: "lg", label: "Lớn" },
                { value: "xl", label: "Rất lớn" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => void onUpdateSettings({ fontSize: opt.value })}
                className={`px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  settings.fontSize === opt.value
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 11. Xóa lịch sử */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              11. Xóa lịch sử hội thoại
            </h3>
            <p className="text-xs text-slate-500 tabular-nums">
              Hiện có {historyCount} mục đã lưu trên đám mây
            </p>
          </div>
          <button
            type="button"
            disabled={historyCount === 0}
            onClick={() => setConfirmClear(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-2 disabled:opacity-40 self-start sm:self-auto cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Xóa toàn bộ lịch sử</span>
          </button>
        </div>
      </section>

      {confirmClear && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Xác nhận xóa lịch sử?
            </h2>
            <p className="text-sm text-slate-600">
              Tất cả {historyCount} bản dịch trong lịch sử hội thoại sẽ bị xóa vĩnh viễn.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  void onClearHistory();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white cursor-pointer"
              >
                Xóa lịch sử
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
