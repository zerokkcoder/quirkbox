export const maxImageBytes = 10 * 1024 * 1024;
export const acceptedImageTypes = ["image/png", "image/jpeg", "image/webp"] as const;

export type ImageProblem = "tooLarge" | "unsupported" | "empty";

export function validateImage(file: File | null | undefined): ImageProblem | null {
  if (!file || file.size === 0) return "empty";
  if (file.size > maxImageBytes) return "tooLarge";
  if (!acceptedImageTypes.includes(file.type as (typeof acceptedImageTypes)[number])) {
    return "unsupported";
  }
  return null;
}

export function downloadText(text: string, filename: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a tick to start the download before revoking the URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
