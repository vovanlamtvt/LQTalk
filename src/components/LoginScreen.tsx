import { useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, Loader2, ShieldCheck } from "lucide-react";
import { GoogleGIcon, VietTalkLogo } from "./VietTalkLogo";

interface LoginScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  authError: string | null;
  needsSetupHelp: boolean;
}

export function LoginScreen({
  onSignIn,
  isSigningIn,
  authError,
  needsSetupHelp,
}: LoginScreenProps) {
  const [showSetupGuide, setShowSetupGuide] = useState(needsSetupHelp);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-7 sm:p-9 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <div className="mb-5">
              <VietTalkLogo size={68} />
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              VIETTALK
            </h1>
            <p className="mt-1.5 text-sm font-semibold tracking-wide text-blue-700">
              TRỢ LÝ GIAO TIẾP TIẾNG ANH
            </p>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xs">
              &ldquo;Phá bỏ rào cản ngôn ngữ – Tự tin giao tiếp mọi lúc.&rdquo;
            </p>
          </div>

          <div className="mt-8 space-y-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="w-full min-h-[52px] px-5 py-3 bg-white border border-slate-300 rounded-2xl flex items-center justify-center gap-3 text-slate-800 font-semibold text-sm sm:text-base shadow-xs hover:bg-slate-50 hover:border-slate-400 active:scale-[0.99] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
                  <span>Đang xác thực tài khoản Google...</span>
                </>
              ) : (
                <>
                  <GoogleGIcon size={22} />
                  <span>ĐĂNG NHẬP BẰNG GOOGLE</span>
                </>
              )}
            </button>

            {authError && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <div className="leading-relaxed">{authError}</div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Xác thực an toàn qua Google &amp; Firebase Authentication</span>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowSetupGuide((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-medium text-slate-500 hover:text-slate-800 py-1.5 cursor-pointer"
            >
              <span>Hướng dẫn cấu hình Firebase Google Sign-In</span>
              {showSetupGuide ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showSetupGuide && (
              <ol className="mt-3 space-y-1.5 text-xs text-slate-600 list-decimal list-inside leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <li>Tạo Firebase Project trong Firebase Console.</li>
                <li>Đăng ký ứng dụng Web trong mục Project Settings.</li>
                <li>Bật dịch vụ Authentication.</li>
                <li>Trong Sign-in providers, bật nhà cung cấp Google.</li>
                <li>
                  Thêm tên miền đang chạy vào{" "}
                  <span className="font-mono text-slate-800">Authorized domains</span>.
                </li>
                <li>Lấy thông tin cấu hình Firebase Web SDK.</li>
                <li>Cập nhật tệp cấu hình hoặc biến môi trường dự án.</li>
                <li>Kết nối Firebase SDK và khởi động lại ứng dụng.</li>
                <li>Nhấn &ldquo;Đăng nhập bằng Google&rdquo; để kiểm tra thực tế.</li>
              </ol>
            )}
          </div>
        </div>
      </div>

      <footer className="text-center text-xs text-slate-500 mt-6">
        VietTalk · Phiên dịch giọng nói Anh – Việt thông minh
      </footer>
    </div>
  );
}
