export class NovelDecryptionError extends Error {
  constructor() {
    super("小說密碼錯誤或加密內容已損毀");
    this.name = "NovelDecryptionError";
  }
}
