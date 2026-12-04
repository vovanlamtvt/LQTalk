import { useMemo, useState } from "react";
import { Check, Copy, Search, Square, Trash2, Volume2 } from "lucide-react";
import { useAudioPlayer } from "../hooks/useAudioPlayer";
import type { ConversationEntry, TranslationMode, VoiceSettings } from "../types";

interface HistoryViewProps {
  history: ConversationEntry[];
  settings: VoiceSettings;
  onDeleteEntry: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
}

const MODE_LABELS: Record<TranslationMode, string> = {
  "vi-to-en": "Việt → Anh",
  "en-to-vi": "Anh → Việt",
  live: "Dịch trực tiếp",
  bilingual: "Hội thoại",
  text: "Văn bản",
};

export function HistoryView({
  history,
  settings,
  onDeleteEntry,
  onClearAll,
}: HistoryViewProps) {
  const [filterMode, setFilterMode] = useState<"all" | TranslationMode>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const { isSpeaking, speakNow, stopAudio } = useAudioPlayer();

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return history.filter((item) => {
      if (filterMode !== "all" && item.mode !== filterMode) return false;
      if (!q) return true;
      return (
        item.sourceText.toLowerCase().includes(q) ||
        item.translatedText.toLowerCase().includes(q)
      );
    });
  }, [filterMode, history, searchTerm]);

  const handleCopy = async (item: ConversationEntry) => {
    await navigator.clipboard.writeText(`${item.sourceText}\n${item.translatedText}`);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const formatDateTime = (ms: number) => {
    return new Date(ms).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Lịch sử hội thoại
          </h1>
          <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
            Đã lưu {history.length} bản dịch trên tài khoản Google của bạn (không lưu file ghi âm)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSpeaking && (
            <button
              type="button"
              onClick={stopAudio}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Dừng phát</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            disabled={history.length === 0}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Xóa tất cả</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm kiếm nội dung tiếng Việt hoặc tiếng Anh..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          {(
            [
              { key: "all", label: "Tất cả" },
              { key: "vi-to-en", label: "Việt → Anh" },
              { key: "en-to-vi", label: "Anh → Việt" },
              { key: "live", label: "Trực tiếp" },
              { key: "bilingual", label: "Hội thoại" },
              { key: "text", label: "Văn bản" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterMode(tab.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === tab.key
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* History List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {history.length === 0
                ? "Chưa có lịch sử hội thoại nào được lưu."
                : "Không tìm thấy kết quả phù hợp."}
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-blue-700">
                    {MODE_LABELS[item.mode]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {item.speaker === "user" ? "Người dùng" : "Người đối diện"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-mono">
                    {formatDateTime(item.createdAtMs)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void speakNow({
                        text: item.translatedText,
                        language: item.targetLang,
                        settings,
                      })
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Nghe lại</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === item.id ? "Đã chép" : "Chép"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void onDeleteEntry(item.id)}
                    aria-label="Xóa mục lịch sử"
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 hover:bg-red-50 hover:text-red-700 text-slate-500 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-sm text-slate-600">
                  <span className="font-semibold text-slate-500 mr-1.5">
                    {item.sourceLang === "vi" ? "Tiếng Việt:" : "English:"}
                  </span>
                  {item.sourceText}
                </p>
                <p className="text-base font-bold text-slate-900">
                  <span className="font-semibold text-emerald-700 mr-1.5 text-sm">
                    {item.targetLang === "en" ? "English:" : "Tiếng Việt:"}
                  </span>
                  {item.translatedText}
                </p>
              </div>
            </article>
          ))
        )}
      </div>

      {confirmClearAll && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Xóa toàn bộ lịch sử hội thoại?
            </h2>
            <p className="text-sm text-slate-600">
              Thao tác này sẽ xóa vĩnh viễn tất cả bản dịch đã lưu trên tài khoản của bạn và không thể hoàn tác.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClearAll(false);
                  void onClearAll();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white cursor-pointer"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
