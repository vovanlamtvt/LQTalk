import {
  ArrowRight,
  Captions,
  History,
  Languages,
  MessagesSquare,
  Mic,
  Settings,
  Volume2,
} from "lucide-react";
import type { ActiveView, AuthUserSummary } from "../types";

interface HomeViewProps {
  user: AuthUserSummary;
  historyCount: number;
  onNavigate: (view: ActiveView) => void;
}

export function HomeView({ user, historyCount, onNavigate }: HomeViewProps) {
  const firstName = user.displayName.split(" ").pop() || user.displayName;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* Intro Hero */}
      <section className="space-y-2">
        <p className="text-sm font-medium text-blue-700">
          Xin chào, {firstName}
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
          Trợ lý giao tiếp tiếng Anh – Việt bằng giọng nói
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
          Phá bỏ rào cản ngôn ngữ – Tự tin giao tiếp mọi lúc. Chọn một chế độ bên dưới để bắt đầu phiên dịch trực tiếp.
        </p>
      </section>

      {/* 4 Primary Feature Cards */}
      <section aria-label="Bốn chức năng giao tiếp chính" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Việt -> Anh */}
        <button
          type="button"
          onClick={() => onNavigate("vi-to-en")}
          className="group text-left bg-white border border-slate-200 rounded-2xl p-6 hover:border-blue-400 hover:shadow-sm transition-all flex flex-col justify-between min-h-[164px] cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Mic className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-blue-700 tracking-wide">
              Việt Nam → Anh Quốc
            </span>
          </div>
          <div className="mt-4">
            <h2 className="text-lg font-bold text-slate-900 group-hover:text-blue-700 transition-colors flex items-center justify-between">
              <span>Tôi nói tiếng Việt</span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-transform group-hover:translate-x-0.5" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Tôi nói tiếng Việt. Ứng dụng dịch và nói tiếng Anh để người đối diện nghe.
            </p>
          </div>
        </button>

        {/* Card 2: Anh -> Việt */}
        <button
          type="button"
          onClick={() => onNavigate("en-to-vi")}
          className="group text-left bg-white border border-slate-200 rounded-2xl p-6 hover:border-emerald-500 hover:shadow-sm transition-all flex flex-col justify-between min-h-[164px] cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Volume2 className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-emerald-700 tracking-wide">
              Anh Quốc → Việt Nam
            </span>
          </div>
          <div className="mt-4">
            <h2 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition-colors flex items-center justify-between">
              <span>Người khác nói tiếng Anh</span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 transition-transform group-hover:translate-x-0.5" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Nghe người nước ngoài nói tiếng Anh, hiển thị và đọc lại bằng tiếng Việt.
            </p>
          </div>
        </button>

        {/* Card 3: Dịch trực tiếp */}
        <button
          type="button"
          onClick={() => onNavigate("live")}
          className="group text-left bg-white border border-slate-200 rounded-2xl p-6 hover:border-blue-400 hover:shadow-sm transition-all flex flex-col justify-between min-h-[164px] cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
              <Captions className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-blue-700 tracking-wide">
              Dịch trực tiếp
            </span>
          </div>
          <div className="mt-4">
            <h2 className="text-lg font-bold text-slate-900 group-hover:text-blue-700 transition-colors flex items-center justify-between">
              <span>Phụ đề trực tiếp Anh → Việt</span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-transform group-hover:translate-x-0.5" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Nghe tiếng Anh liên tục và hiển thị bản dịch tiếng Việt từng câu trên màn hình.
            </p>
          </div>
        </button>

        {/* Card 4: Hội thoại song ngữ */}
        <button
          type="button"
          onClick={() => onNavigate("bilingual")}
          className="group text-left bg-white border border-slate-200 rounded-2xl p-6 hover:border-emerald-500 hover:shadow-sm transition-all flex flex-col justify-between min-h-[164px] cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <MessagesSquare className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-emerald-700 tracking-wide">
              Hội thoại song ngữ
            </span>
          </div>
          <div className="mt-4">
            <h2 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition-colors flex items-center justify-between">
              <span>Giao tiếp hai chiều</span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 transition-transform group-hover:translate-x-0.5" />
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Hai người luân phiên nói tiếng Việt và tiếng Anh trên cùng một màn hình hội thoại.
            </p>
          </div>
        </button>
      </section>

      {/* Secondary Utilities */}
      <section aria-label="Công cụ bổ sung" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate("text")}
          className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-slate-300 transition-colors flex items-center gap-3.5 text-left min-h-[68px] cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Languages className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Dịch văn bản</h3>
            <p className="text-xs text-slate-500 truncate">Anh – Việt hai chiều, chỉnh sửa &amp; nghe</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("history")}
          className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-slate-300 transition-colors flex items-center gap-3.5 text-left min-h-[68px] cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Lịch sử hội thoại</h3>
            <p className="text-xs text-slate-500 tabular-nums truncate">
              {historyCount} bản dịch đã lưu
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-slate-300 transition-colors flex items-center gap-3.5 text-left min-h-[68px] cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Cài đặt giọng nói</h3>
            <p className="text-xs text-slate-500 truncate">Giọng nam/nữ, Anh-Mỹ/Anh-Anh, tốc độ</p>
          </div>
        </button>
      </section>

      <p className="text-xs text-slate-500 leading-relaxed">
        Lưu ý: Nhận diện giọng nói và tổng hợp tiếng nói AI cần kết nối Internet ổn định và có thể phát sinh chi phí sử dụng API theo gói tài nguyên của bạn.
      </p>
    </div>
  );
}
