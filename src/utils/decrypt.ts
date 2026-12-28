import { EncryptedContent } from "../types/theme";
import { NovelDecryptionError } from "./decryptionErrors";

export { NovelDecryptionError } from "./decryptionErrors";

export function decryptContent(content: EncryptedContent, password: string, signal?: AbortSignal): Promise<string> {
  if (!password) return Promise.reject(new NovelDecryptionError());
  if (signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));

  return new Promise((resolve, reject) => {
    // Run scrypt continuously off the UI thread, without hundreds of timer waits.
    const worker = new Worker(new URL("./decrypt.worker.ts", import.meta.url), { type: "module" });
    const finish = (error?: Error, text?: string) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      worker.terminate();
      if (error) reject(error);
      else resolve(text ?? "");
    };
    const abort = () => finish(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(() => finish(new Error("解密逾時，請重試。")), 20000);
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = (event: MessageEvent<{ ok: boolean; text?: string; invalidContent?: boolean }>) => {
      if (event.data.ok) finish(undefined, event.data.text);
      else finish(event.data.invalidContent ? new NovelDecryptionError() : new Error("解密失敗，請重試。"));
    };
    worker.onerror = () => finish(new Error("無法啟動正文解密，請重新整理後重試。"));
    try {
      worker.postMessage({ content, password });
    } catch {
      finish(new Error("無法啟動正文解密，請重試。"));
    }
  });
}
