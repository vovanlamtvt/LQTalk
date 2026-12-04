import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMsg = "Đã xảy ra lỗi không mong muốn trong quá trình xử lý dữ liệu.";
    if (error.message.includes("Missing or insufficient permissions")) {
      displayMsg =
        "Bạn không có quyền thực hiện thao tác dữ liệu này hoặc phiên đăng nhập cần được làm mới.";
    } else if (error.message.includes("Quota exceeded")) {
      displayMsg = "Hạn mức lưu trữ Firestore miễn phí trong ngày đã tạm hết.";
    }
    return { hasError: true, message: displayMsg };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-2">
              Đã xảy ra sự cố tạm thời
            </h2>
            <p className="text-sm text-slate-600 mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
