// Mirrors backend/app/config.py MAX_UPLOAD_SIZE and ALLOWED_MIME_TYPES
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const AUDIO_MIME_TYPES = ["audio/wav", "audio/mpeg", "audio/mp3", "audio/x-wav"] as const;
export const DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "text/plain",
  "text/html",
  "application/json",
] as const;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateEvidenceFile(
  file: File,
  kind: "audio" | "document"
): FileValidationResult {
  if (file.size <= 0) {
    return { valid: false, error: "Selected file is empty." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: `File exceeds the ${formatBytes(MAX_UPLOAD_BYTES)} backend upload limit (${formatBytes(file.size)}).`,
    };
  }

  const allowedTypes: readonly string[] =
    kind === "audio" ? AUDIO_MIME_TYPES : DOCUMENT_MIME_TYPES;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const allowedExt =
    kind === "audio"
      ? ["wav", "mp3", "mpeg"]
      : ["pdf", "jpg", "jpeg", "png", "txt", "html", "json"];

  const mimeAllowed = file.type ? allowedTypes.includes(file.type) : false;
  const extAllowed = allowedExt.includes(ext);

  if (!mimeAllowed && !extAllowed) {
    return {
      valid: false,
      error:
        kind === "audio"
          ? "Unsupported audio format. Accepted formats: WAV or MP3."
          : "Unsupported document format. Accepted formats: PDF, PNG, JPEG, TXT, HTML, or JSON.",
    };
  }

  return { valid: true };
}
