import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { BilingualChatView } from "./components/BilingualChatView";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { HeaderAndNav } from "./components/HeaderAndNav";
import { HistoryView } from "./components/HistoryView";
import { HomeView } from "./components/HomeView";
import { LiveSubtitleView } from "./components/LiveSubtitleView";
import { LoginScreen } from "./components/LoginScreen";
import { SettingsView } from "./components/SettingsView";
import { TextTranslatorView } from "./components/TextTranslatorView";
import { VietTalkLogo } from "./components/VietTalkLogo";
import { VoiceTranslatorView } from "./components/VoiceTranslatorView";
import { useAuthAndSync } from "./hooks/useAuthAndSync";
import type { ActiveView } from "./types";

function VietTalkAppContent() {
  const {
    user,
    authLoading,
    isSigningIn,
    authError,
    needsFirebaseSetupHelp,
    settings,
    history,
    signInWithGoogle,
    signOutUser,
    updateSettings,
    saveHistoryEntry,
    deleteHistoryEntry,
    clearAllHistory,
  } = useAuthAndSync();

  const [activeView, setActiveView] = useState<ActiveView>("home");
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 p-4">
        <VietTalkLogo size={56} />
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
          <span>Đang kiểm tra phiên đăng nhập VietTalk...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSignIn={() => void signInWithGoogle()}
        isSigningIn={isSigningIn}
        authError={authError}
        needsSetupHelp={needsFirebaseSetupHelp}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <HeaderAndNav
        user={user}
        activeView={activeView}
        onNavigate={setActiveView}
        onRequestLogout={() => setLogoutModalOpen(true)}
        isOnline={isOnline}
      />

      <main className="flex-1 pb-24 md:pb-10">
        {activeView === "home" && (
          <HomeView
            user={user}
            historyCount={history.length}
            onNavigate={setActiveView}
          />
        )}

        {(activeView === "vi-to-en" || activeView === "en-to-vi") && (
          <VoiceTranslatorView
            mode={activeView}
            onSwitchMode={setActiveView}
            settings={settings}
            onUpdateSettings={(partial) => void updateSettings(partial)}
            onSaveHistory={saveHistoryEntry}
            isOnline={isOnline}
          />
        )}

        {activeView === "live" && (
          <LiveSubtitleView
            settings={settings}
            onUpdateSettings={(partial) => void updateSettings(partial)}
            onSaveHistory={saveHistoryEntry}
            isOnline={isOnline}
          />
        )}

        {activeView === "bilingual" && (
          <BilingualChatView
            settings={settings}
            onSaveHistory={saveHistoryEntry}
            isOnline={isOnline}
          />
        )}

        {activeView === "text" && (
          <TextTranslatorView
            settings={settings}
            onSaveHistory={saveHistoryEntry}
            isOnline={isOnline}
          />
        )}

        {activeView === "history" && (
          <HistoryView
            history={history}
            settings={settings}
            onDeleteEntry={deleteHistoryEntry}
            onClearAll={clearAllHistory}
          />
        )}

        {activeView === "settings" && (
          <SettingsView
            user={user}
            settings={settings}
            onUpdateSettings={updateSettings}
            onClearHistory={clearAllHistory}
            onRequestLogout={() => setLogoutModalOpen(true)}
            historyCount={history.length}
          />
        )}
      </main>

      {/* Logout Confirmation Dialog */}
      {logoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Đăng xuất khỏi VietTalk?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Bạn có chắc chắn muốn đăng xuất? Lịch sử hội thoại và cài đặt giọng nói của bạn vẫn được lưu an toàn trên tài khoản Google này.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Ở lại
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutModalOpen(false);
                  setActiveView("home");
                  void signOutUser();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white cursor-pointer"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VietTalkAppContent />
    </ErrorBoundary>
  );
}
