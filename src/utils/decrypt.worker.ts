import { decryptContent } from "./decryptCore";
import { NovelDecryptionError } from "./decryptionErrors";
import { EncryptedContent } from "../types/theme";

self.onmessage = async (event: MessageEvent<{ content: EncryptedContent; password: string }>) => {
  try {
    const text = await decryptContent(event.data.content, event.data.password);
    self.postMessage({ ok: true, text });
  } catch (error) {
    self.postMessage({ ok: false, invalidContent: error instanceof NovelDecryptionError });
  }
};
