import { FormEvent, ReactNode, useEffect, useState } from "react";
import { EncryptedContent } from "../types/theme";
import { fetchJson } from "../api/fetchJson";
import { decryptContent, NovelDecryptionError } from "../utils/decrypt";
import {
  getStoredPassword,
  PASSWORD_CLEARED_EVENT,
  storePassword,
} from "../security/passwordSession";

const BASE_URL = import.meta.env.BASE_URL;
const ACCESS_SENTINEL = "novel-reader-access-v1";

type PasswordGateProps = {
  children: ReactNode;
};

type GateStatus = "checking" | "locked" | "unlocked";

async function verifyPassword(password: string, signal?: AbortSignal) {
  const data = await fetchJson<{
    id?: string;
    contentEnc?: EncryptedContent;
  }>(`${BASE_URL}security/novel-access.json`, signal);

  if (!data.contentEnc) {
    throw new Error("access-verifier-invalid");
  }

  const plaintext = await decryptContent(data.contentEnc, password, signal);
  if (plaintext !== ACCESS_SENTINEL) {
    throw new NovelDecryptionError();
  }
}

export default function PasswordGate({ children }: PasswordGateProps) {
  const [status, setStatus] = useState<GateStatus>("checking");
  const [visible, setVisible] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const storedPassword = getStoredPassword();

    async function restoreSession() {
      if (!storedPassword) {
        setStatus("locked");
        return;
      }

      try {
        await verifyPassword(storedPassword, controller.signal);
        if (!cancelled) setStatus("unlocked");
      } catch {
        if (!cancelled) setStatus("locked");
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    function handlePasswordCleared() {
      setVisible(false);
      setPasswordInput("");
      setErrorMessage("");
      setStatus("locked");
    }

    window.addEventListener(PASSWORD_CLEARED_EVENT, handlePasswordCleared);
    return () => {
      window.removeEventListener(PASSWORD_CLEARED_EVENT, handlePasswordCleared);
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!passwordInput) {
      setErrorMessage("請輸入閱讀密碼。");
      return;
    }

    setVisible(false);
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      await verifyPassword(passwordInput);
      storePassword(passwordInput);
      setPasswordInput("");
      setStatus("unlocked");
    } catch (error) {
      if (error instanceof NovelDecryptionError) {
        setErrorMessage("密碼不正確，請重新輸入。");
      } else {
        setErrorMessage("無法驗證密碼，請檢查網路後重試。");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (status === "checking") {
    return (
      <main className="password-gate password-gate--checking">
        <p>正在確認閱讀權限……</p>
      </main>
    );
  }

  if (status === "unlocked") {
    return children;
  }

  return (
    <main className="password-gate">
      <section className="password-gate__panel" aria-labelledby="password-gate-title">
        <img className="gate-crest" src={BASE_URL + "img/private/crest.webp"} alt="" />
        <p className="gate-brand">Nyarchive</p>
        <h1 id="password-gate-title">貓貓書庫</h1>
        <div className="gate-divider" aria-hidden="true">◆</div>
        <form className="password-gate__form" onSubmit={handleSubmit}>
          <label htmlFor="site-password">閱讀密碼</label>
          <div className="gate-field">
            <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="16" cy="8" r="5"/><path d="M12 12 3 21m2-2 3 3m0-6 3 3"/>
            </svg>
            <input id="site-password" type={visible ? "text" : "password"}
              value={passwordInput} onChange={e => setPasswordInput(e.target.value)}
              autoComplete="current-password" autoFocus disabled={isSubmitting}
              aria-invalid={!!errorMessage} aria-describedby={errorMessage ? "site-password-error" : undefined} />
            <button type="button" disabled={isSubmitting} aria-label={visible ? "隱藏密碼" : "顯示密碼"}
              onClick={() => setVisible(v => !v)}>
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/>
                {visible && <path d="M3 3 21 21"/>}
              </svg>
            </button>
          </div>
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "驗證中……" : "進入書庫 →"}
          </button>
          {errorMessage ? (
            <p id="site-password-error" className="password-gate__error" role="alert">
              {errorMessage}
            </p>
          ) : null}
        </form>

        <p className="password-gate__notice">
          密碼僅保留於目前的分頁
        </p>
      </section>
    </main>
  );
}
