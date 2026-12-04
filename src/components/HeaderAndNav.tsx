import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  History,
  Home,
  Languages,
  LogOut,
  MessagesSquare,
  Mic,
  Settings,
  Subtitles,
  User,
} from "lucide-react";
import type { ActiveView, AuthUserSummary } from "../types";
import { VietTalkLogo } from "./VietTalkLogo";

interface HeaderAndNavProps {
  user: AuthUserSummary;
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onRequestLogout: () => void;
  isOnline: boolean;
}

const DESKTOP_NAV_ITEMS: Array<{ view: ActiveView; label: string }> = [
  { view: "home", label: "Trang chủ" },
  { view: "vi-to-en", label: "Dịch giọng nói" },
  { view: "live", label: "Dịch trực tiếp" },
  { view: "bilingual", label: "Hội thoại" },
  { view: "text", label: "Dịch văn bản" },
];

const MOBILE_TAB_ITEMS: Array<{
  view: ActiveView;
  label: string;
  icon: typeof Home;
}> = [
  { view: "home", label: "Trang chủ", icon: Home },
  { view: "vi-to-en", label: "Giọng nói", icon: Mic },
  { view: "live", label: "Trực tiếp", icon: Subtitles },
  { view: "bilingual", label: "Hội thoại", icon: MessagesSquare },
];

export function HeaderAndNav({
  user,
  activeView,
  onNavigate,
  onRequestLogout,
  isOnline,
}: HeaderAndNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const isVoiceTabActive = activeView === "vi-to-en" || activeView === "en-to-vi";

  return (
    <>
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark (or mobile Back + brand) */}
          <div className="flex items-center gap-2.5 shrink-0">
            {activeView !== "home" && (
              <button
                type="button"
                onClick={() => onNavigate("home")}
                aria-label="Quay lại trang chủ"
                className="md:hidden min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
            >
              <VietTalkLogo size={30} />
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                VietTalk
              </span>
            </button>
          </div>

          {/* Zone 2: Clean single-line desktop navigation links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Điều hướng chính">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const active =
                item.view === "vi-to-en"
                  ? isVoiceTabActive
                  : activeView === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => onNavigate(item.view)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? "text-blue-700 border-blue-700"
                      : "text-slate-600 border-transparent hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: User account avatar & dropdown */}
          <div className="relative shrink-0 flex items-center gap-3" ref={menuRef}>
            {!isOnline && (
              <span className="text-xs font-medium text-red-700 whitespace-nowrap">
                Mất kết nối mạng
              </span>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Mở menu tài khoản"
              className="flex items-center gap-2.5 min-h-[44px] pl-1.5 pr-2 py-1 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {user.photoURL && !avatarFailed ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-700 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {(user.displayName || "V").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="hidden sm:block text-left max-w-[150px]">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {user.displayName}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
              </div>
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-lg py-2 z-50">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
                  {user.photoURL && !avatarFailed ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-700 text-white flex items-center justify-center text-sm font-bold shrink-0">
                      {(user.displayName || "V").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                  </div>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate("settings");
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3 min-h-[44px] cursor-pointer"
                  >
                    <User className="w-4 h-4 text-slate-500" />
                    <span>Thông tin tài khoản</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate("settings");
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3 min-h-[44px] cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-500" />
                    <span>Cài đặt ứng dụng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate("history");
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3 min-h-[44px] cursor-pointer"
                  >
                    <History className="w-4 h-4 text-slate-500" />
                    <span>Lịch sử hội thoại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate("text");
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3 min-h-[44px] md:hidden cursor-pointer"
                  >
                    <Languages className="w-4 h-4 text-slate-500" />
                    <span>Dịch văn bản Anh – Việt</span>
                  </button>
                </div>

                <div className="border-t border-slate-100 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestLogout();
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50 flex items-center gap-3 min-h-[44px] cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Thanh điều hướng nhanh"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          {MOBILE_TAB_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.view === "vi-to-en"
                ? isVoiceTabActive
                : activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors cursor-pointer ${
                  active ? "text-blue-700" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium mt-0.5 tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
