const IMAGE_TYPES = {
  "image/gif": [".gif"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

export const MAX_PLAYER_IMAGE_SIZE = 5 * 1024 * 1024;
export const MAX_PLAYER_IMAGE_URL_LENGTH = 2048;

export function normalizePlayerImageUrl(value) {
  if (typeof value !== "string") return "";
  const candidate = value.trim();
  if (!candidate || candidate.length > MAX_PLAYER_IMAGE_URL_LENGTH) return "";

  try {
    const url = new URL(candidate);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}

export function getPlayerImageFileError(file) {
  if (!file || typeof file !== "object" || !Number.isFinite(file.size) || file.size <= 0) {
    return "Selecione um arquivo de imagem válido.";
  }
  if (file.size > MAX_PLAYER_IMAGE_SIZE) {
    return "A imagem deve ter no máximo 5 MB.";
  }

  const type = typeof file.type === "string" ? file.type.toLowerCase() : "";
  const extension = `.${file.name?.split(".").pop()?.toLowerCase() || ""}`;
  if (!IMAGE_TYPES[type]?.includes(extension)) {
    return "Use uma imagem PNG, JPEG, GIF ou WebP válida.";
  }
  return "";
}
