import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

export const isFirebaseConfigured = Boolean(
  firebaseConfig?.apiKey &&
    firebaseConfig?.authDomain &&
    firebaseConfig?.projectId &&
    firebaseConfig.projectId !== "remixed-project-id"
);

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Firestore client is offline. Please check your Firebase configuration.");
      return false;
    }
    return true;
  }
}

export function mapFirebaseAuthErrorToVietnamese(error: unknown): {
  message: string;
  needsSetupHelp: boolean;
} {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return {
      message: "Bạn đã hủy cửa sổ đăng nhập Google. Nhấn nút bên dưới để thử lại.",
      needsSetupHelp: false,
    };
  }
  if (code === "auth/popup-blocked") {
    return {
      message:
        "Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép pop-up và thử lại.",
      needsSetupHelp: false,
    };
  }
  if (code === "auth/network-request-failed") {
    return {
      message:
        "Mất kết nối Internet hoặc mạng quá yếu. Vui lòng kiểm tra Wi-Fi / 4G và thử lại.",
      needsSetupHelp: false,
    };
  }
  if (code === "auth/unauthorized-domain") {
    return {
      message:
        "Tên miền hiện tại chưa được cấp phép trong Firebase Console (Authentication → Settings → Authorized domains).",
      needsSetupHelp: true,
    };
  }
  if (
    code === "auth/operation-not-allowed" ||
    code === "auth/invalid-api-key" ||
    code === "auth/configuration-not-found"
  ) {
    return {
      message:
        "Firebase chưa bật Google Sign-In hoặc thiếu cấu hình dự án. Xem hướng dẫn thiết lập bên dưới.",
      needsSetupHelp: true,
    };
  }
  if (code === "auth/user-token-expired" || code === "auth/requires-recent-login") {
    return {
      message: "Phiên đăng nhập Google đã hết hạn. Vui lòng đăng nhập lại.",
      needsSetupHelp: false,
    };
  }
  if (code === "auth/account-exists-with-different-credential") {
    return {
      message: "Tài khoản đã tồn tại với phương thức đăng nhập khác.",
      needsSetupHelp: false,
    };
  }
  if (rawMessage.includes("offline")) {
    return {
      message: "Không có kết nối Internet. Vui lòng kiểm tra mạng trước khi đăng nhập.",
      needsSetupHelp: false,
    };
  }
  return {
    message: "Không thể đăng nhập bằng Google lúc này. Vui lòng thử lại hoặc kiểm tra cấu hình OAuth.",
    needsSetupHelp: false,
  };
}
