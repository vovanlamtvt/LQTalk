import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  mapFirebaseAuthErrorToVietnamese,
  OperationType,
  testFirestoreConnection,
} from "../firebase";
import type { AuthUserSummary, ConversationEntry, VoiceSettings } from "../types";
import { DEFAULT_VOICE_SETTINGS } from "../types";

function sanitizeVoiceSettings(raw: Partial<VoiceSettings> | undefined): VoiceSettings {
  return {
    inputLang: raw?.inputLang === "en" ? "en" : "vi",
    outputLang: raw?.outputLang === "vi" ? "vi" : "en",
    voiceGender: raw?.voiceGender === "male" ? "male" : "female",
    englishAccent: raw?.englishAccent === "en-GB" ? "en-GB" : "en-US",
    vietnameseRegion: raw?.vietnameseRegion === "south" ? "south" : "north",
    speechSpeed:
      raw?.speechSpeed === "slow" || raw?.speechSpeed === "fast" ? raw.speechSpeed : "normal",
    autoSpeak: typeof raw?.autoSpeak === "boolean" ? raw.autoSpeak : true,
    autoScroll: typeof raw?.autoScroll === "boolean" ? raw.autoScroll : true,
    textOnlyMode: typeof raw?.textOnlyMode === "boolean" ? raw.textOnlyMode : false,
    fontSize:
      raw?.fontSize === "sm" ||
      raw?.fontSize === "lg" ||
      raw?.fontSize === "xl"
        ? raw.fontSize
        : "md",
  };
}

export function useAuthAndSync() {
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsFirebaseSetupHelp, setNeedsFirebaseSetupHelp] = useState(!isFirebaseConfigured);

  const [settings, setSettings] = useState<VoiceSettings>(DEFAULT_VOICE_SETTINGS);
  const [history, setHistory] = useState<ConversationEntry[]>([]);
  const [profileReady, setProfileReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  useEffect(() => {
    let unsubscribeHistory: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubscribeHistory) {
        unsubscribeHistory();
        unsubscribeHistory = null;
      }

      if (!firebaseUser) {
        setUser(null);
        setHistory([]);
        setProfileReady(false);
        setAuthLoading(false);
        return;
      }

      const summary: AuthUserSummary = {
        uid: firebaseUser.uid,
        displayName: (firebaseUser.displayName || "Người dùng VietTalk").slice(0, 120),
        email: (firebaseUser.email || "").slice(0, 254),
        photoURL: (firebaseUser.photoURL || "").slice(0, 1024),
        emailVerified: firebaseUser.emailVerified,
      };

      setUser(summary);
      setAuthError(null);
      setAuthLoading(false);

      const userPath = `users/${firebaseUser.uid}`;
      const userRef = doc(db, "users", firebaseUser.uid);

      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: summary.uid,
            displayName: summary.displayName,
            email: summary.email,
            photoURL: summary.photoURL,
            settings: DEFAULT_VOICE_SETTINGS,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setSettings(DEFAULT_VOICE_SETTINGS);
        } else {
          const data = snap.data() as {
            displayName?: string;
            email?: string;
            photoURL?: string;
            settings?: Partial<VoiceSettings>;
          };
          const cleanSettings = sanitizeVoiceSettings(data.settings);
          setSettings(cleanSettings);

          if (
            data.displayName !== summary.displayName ||
            data.email !== summary.email ||
            data.photoURL !== summary.photoURL
          ) {
            await updateDoc(userRef, {
              displayName: summary.displayName,
              email: summary.email,
              photoURL: summary.photoURL,
              updatedAt: serverTimestamp(),
            });
          }
        }
        setProfileReady(true);
        setSyncError(null);
      } catch (err) {
        setSyncError("Không thể đồng bộ hồ sơ người dùng từ đám mây.");
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }

      const convPath = `users/${firebaseUser.uid}/conversations`;
      const q = query(
        collection(db, "users", firebaseUser.uid, "conversations"),
        where("ownerId", "==", firebaseUser.uid)
      );

      unsubscribeHistory = onSnapshot(
        q,
        (snapshot) => {
          const items: ConversationEntry[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data() as {
              id?: string;
              ownerId?: string;
              mode?: ConversationEntry["mode"];
              speaker?: ConversationEntry["speaker"];
              sourceLang?: ConversationEntry["sourceLang"];
              targetLang?: ConversationEntry["targetLang"];
              sourceText?: string;
              translatedText?: string;
              uncertaintyNote?: string;
              createdAt?: Timestamp | null;
            };
            items.push({
              id: d.id || docSnap.id,
              ownerId: d.ownerId || firebaseUser.uid,
              mode: d.mode || "vi-to-en",
              speaker: d.speaker || "user",
              sourceLang: d.sourceLang || "vi",
              targetLang: d.targetLang || "en",
              sourceText: d.sourceText || "",
              translatedText: d.translatedText || "",
              uncertaintyNote: d.uncertaintyNote,
              createdAtMs:
                d.createdAt && typeof d.createdAt.toMillis === "function"
                  ? d.createdAt.toMillis()
                  : Date.now(),
            });
          });
          items.sort((a, b) => b.createdAtMs - a.createdAtMs);
          setHistory(items);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, convPath);
        }
      );
    });

    return () => {
      if (unsubscribeHistory) unsubscribeHistory();
      unsubscribeAuth();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setAuthError("Ứng dụng chưa được cấu hình Firebase.");
      setNeedsFirebaseSetupHelp(true);
      return;
    }
    setAuthError(null);
    setNeedsFirebaseSetupHelp(false);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const mapped = mapFirebaseAuthErrorToVietnamese(err);
      setAuthError(mapped.message);
      setNeedsFirebaseSetupHelp(mapped.needsSetupHelp);
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const updateSettings = useCallback(
    async (partial: Partial<VoiceSettings>) => {
      const next = sanitizeVoiceSettings({ ...settings, ...partial });
      setSettings(next);

      if (!user || !profileReady) return;
      const userPath = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, "users", user.uid), {
          settings: next,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
    },
    [profileReady, settings, user]
  );

  const saveHistoryEntry = useCallback(
    async (input: {
      mode: ConversationEntry["mode"];
      speaker: ConversationEntry["speaker"];
      sourceLang: ConversationEntry["sourceLang"];
      targetLang: ConversationEntry["targetLang"];
      sourceText: string;
      translatedText: string;
      uncertaintyNote?: string;
    }) => {
      if (!user || !profileReady) return;

      const sourceText = input.sourceText.trim().slice(0, 4000);
      const translatedText = input.translatedText.trim().slice(0, 4000);
      if (!sourceText || !translatedText) return;

      const entryId = `vt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const entryPath = `users/${user.uid}/conversations/${entryId}`;

      const payload: Record<string, unknown> = {
        id: entryId,
        ownerId: user.uid,
        mode: input.mode,
        speaker: input.speaker,
        sourceLang: input.sourceLang,
        targetLang: input.targetLang,
        sourceText,
        translatedText,
        createdAt: serverTimestamp(),
      };

      if (input.uncertaintyNote && input.uncertaintyNote.trim().length > 0) {
        payload.uncertaintyNote = input.uncertaintyNote.trim().slice(0, 500);
      }

      try {
        await setDoc(doc(db, "users", user.uid, "conversations", entryId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, entryPath);
      }
    },
    [profileReady, user]
  );

  const deleteHistoryEntry = useCallback(
    async (entryId: string) => {
      if (!user) return;
      const entryPath = `users/${user.uid}/conversations/${entryId}`;
      try {
        await deleteDoc(doc(db, "users", user.uid, "conversations", entryId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, entryPath);
      }
    },
    [user]
  );

  const clearAllHistory = useCallback(async () => {
    if (!user || history.length === 0) return;
    const convPath = `users/${user.uid}/conversations`;
    try {
      const chunkSize = 400;
      for (let i = 0; i < history.length; i += chunkSize) {
        const batch = writeBatch(db);
        const slice = history.slice(i, i + chunkSize);
        for (const item of slice) {
          batch.delete(doc(db, "users", user.uid, "conversations", item.id));
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, convPath);
    }
  }, [history, user]);

  return {
    user,
    authLoading,
    isSigningIn,
    authError,
    needsFirebaseSetupHelp,
    settings,
    history,
    syncError,
    signInWithGoogle,
    signOutUser,
    updateSettings,
    saveHistoryEntry,
    deleteHistoryEntry,
    clearAllHistory,
  };
}
