import { LocalStorage } from "@raycast/api";

export type CompressOptions = {
  quality: string;
  videoFormat: string;
  removeAudio: boolean;
  imageFormat: string;
  pdfQuality: string;
  epubQuality: string;
  includeSubfolders: boolean;
  outputFolder: string;
};

export const QUALITY_OPTIONS = [
  { title: "Highest", value: "highest" },
  { title: "High", value: "high" },
  { title: "Good", value: "good" },
  { title: "Medium", value: "medium" },
  { title: "Acceptable", value: "acceptable" },
];

export const VIDEO_FORMAT_OPTIONS = [
  { title: "Same as input", value: "same" },
  { title: "MP4", value: "mp4" },
  { title: "MOV", value: "mov" },
  { title: "WebM", value: "webm" },
  { title: "GIF", value: "gif" },
  { title: "MP3 (audio only)", value: "mp3" },
];

export const IMAGE_FORMAT_OPTIONS = [
  { title: "Same as input", value: "same" },
  { title: "JPG", value: "jpg" },
  { title: "PNG", value: "png" },
  { title: "WebP", value: "webp" },
  { title: "AVIF", value: "avif" },
];

// PDF and EPUB share the same quality levels in the app.
export const DOCUMENT_QUALITY_OPTIONS = [
  { title: "Best", value: "best" },
  { title: "High", value: "high" },
  { title: "Balance", value: "balance" },
  { title: "Low", value: "low" },
];

export const DEFAULT_OPTIONS: CompressOptions = {
  quality: "high",
  videoFormat: "same",
  removeAudio: false,
  imageFormat: "same",
  pdfQuality: "balance",
  epubQuality: "balance",
  includeSubfolders: false,
  outputFolder: "",
};

const OPTIONS_KEY = "compressOptions";

const isKnownValue = (options: { value: string }[], value: unknown): value is string =>
  typeof value === "string" && options.some((option) => option.value === value);

export const loadOptions = async (): Promise<CompressOptions> => {
  const stored = await LocalStorage.getItem<string>(OPTIONS_KEY);
  let saved: Partial<Record<keyof CompressOptions, unknown>> = {};
  if (stored) {
    try {
      saved = JSON.parse(stored);
    } catch {
      saved = {};
    }
  } else {
    // Choices saved by version 1 of the extension, before options were stored together.
    saved = {
      quality: await LocalStorage.getItem<string>("savedQuality"),
      videoFormat: await LocalStorage.getItem<string>("savedVideoFormat"),
      imageFormat: await LocalStorage.getItem<string>("savedImageFormat"),
    };
  }

  return {
    quality: isKnownValue(QUALITY_OPTIONS, saved.quality) ? saved.quality : DEFAULT_OPTIONS.quality,
    videoFormat: isKnownValue(VIDEO_FORMAT_OPTIONS, saved.videoFormat)
      ? saved.videoFormat
      : DEFAULT_OPTIONS.videoFormat,
    removeAudio: typeof saved.removeAudio === "boolean" ? saved.removeAudio : DEFAULT_OPTIONS.removeAudio,
    imageFormat: isKnownValue(IMAGE_FORMAT_OPTIONS, saved.imageFormat)
      ? saved.imageFormat
      : DEFAULT_OPTIONS.imageFormat,
    pdfQuality: isKnownValue(DOCUMENT_QUALITY_OPTIONS, saved.pdfQuality)
      ? saved.pdfQuality
      : DEFAULT_OPTIONS.pdfQuality,
    epubQuality: isKnownValue(DOCUMENT_QUALITY_OPTIONS, saved.epubQuality)
      ? saved.epubQuality
      : DEFAULT_OPTIONS.epubQuality,
    includeSubfolders:
      typeof saved.includeSubfolders === "boolean" ? saved.includeSubfolders : DEFAULT_OPTIONS.includeSubfolders,
    outputFolder: typeof saved.outputFolder === "string" ? saved.outputFolder : DEFAULT_OPTIONS.outputFolder,
  };
};

export const saveOptions = async (options: CompressOptions): Promise<void> => {
  await LocalStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
};
