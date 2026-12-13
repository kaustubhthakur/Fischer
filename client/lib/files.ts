export const MAX_FILES = 5;
export const MAX_LINKS = 10;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

export const ACCEPT = ALLOWED_TYPES.join(",");

export function validateFiles(existing: number, incoming: File[]): string | null {
  if (existing + incoming.length > MAX_FILES) {
    return `A note can have at most ${MAX_FILES} files`;
  }

  for (const file of incoming) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return `${file.name}: only JPEG, PNG, WebP and PDF files are allowed`;
    }

    if (file.size > MAX_FILE_BYTES) {
      return `${file.name} is larger than 5 MB`;
    }
  }

  return null;
}

export function formatBytes(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const AVATAR_ACCEPT = AVATAR_TYPES.join(",");

export function validateAvatar(file: File): string | null {
  if (!AVATAR_TYPES.includes(file.type)) {
    return "Only JPEG, PNG and WebP images are allowed";
  }

  if (file.size > MAX_FILE_BYTES) {
    return "The image must be smaller than 5 MB";
  }

  return null;
}