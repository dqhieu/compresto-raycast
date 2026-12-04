import { Action, ActionPanel, Form, Icon, open, popToRoot, showToast, Toast } from "@raycast/api";
import { existsSync } from "fs";
import { homedir } from "os";
import { useEffect, useState } from "react";
import { buildDeeplink, DeeplinkParams } from "./utils/deeplink";
import { isComprestoInstalled } from "./utils/checkInstall";
import { FileKind, getFileKind, getSelectedPaths, pluralize, SelectedFile } from "./utils/files";
import {
  CompressOptions,
  DOCUMENT_QUALITY_OPTIONS,
  IMAGE_FORMAT_OPTIONS,
  loadOptions,
  QUALITY_OPTIONS,
  saveOptions,
  VIDEO_FORMAT_OPTIONS,
} from "./utils/options";

type State =
  | { status: "loading" }
  | { status: "notInstalled" }
  | { status: "nothingToCompress"; message: string }
  | { status: "ready"; files: SelectedFile[]; skippedCount: number; options: CompressOptions };

type FormValues = {
  quality?: string;
  videoFormat?: string;
  removeAudio?: boolean;
  imageFormat?: string;
  pdfQuality?: string;
  epubQuality?: string;
  includeSubfolders?: boolean;
  outputFolder?: string[];
};

const KIND_LABELS: { kind: FileKind; singular: string; plural?: string }[] = [
  { kind: "video", singular: "video" },
  { kind: "image", singular: "image" },
  { kind: "gif", singular: "GIF" },
  { kind: "pdf", singular: "PDF" },
  { kind: "epub", singular: "EPUB" },
  { kind: "folder", singular: "folder" },
];

const describeSelection = (files: SelectedFile[], skippedCount: number): string => {
  const parts = KIND_LABELS.map(({ kind, singular, plural }) => {
    const count = files.filter((file) => file.kind === kind).length;
    return count > 0 ? pluralize(count, singular, plural) : undefined;
  }).filter((part): part is string => part !== undefined);

  const summary = `Selected ${parts.join(", ")}.`;
  if (skippedCount === 0) return summary;
  return `${summary} ${pluralize(skippedCount, "file")} that Compresto can't compress will be skipped.`;
};

// The app only writes to custom output folders inside the home folder.
const isInsideHomeFolder = (folder: string): boolean => {
  const home = homedir();
  return folder === home || folder.startsWith(`${home}/`);
};

const NothingToCompress = ({ message }: { message: string }) => (
  <Form
    actions={
      <ActionPanel>
        <Action title="Close" icon={Icon.XMarkCircle} onAction={popToRoot} />
      </ActionPanel>
    }
  >
    <Form.Description title="Nothing to Compress" text={message} />
  </Form>
);

const NotInstalled = () => (
  <Form
    actions={
      <ActionPanel>
        <Action.OpenInBrowser title="Install Compresto" url="https://compresto.app" />
      </ActionPanel>
    }
  >
    <Form.Description text="Compresto is not installed. Install it from compresto.app to use this extension." />
  </Form>
);

export default function Command() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const load = async () => {
      const [isInstalled, paths, options] = await Promise.all([
        isComprestoInstalled(),
        getSelectedPaths(),
        loadOptions(),
      ]);

      if (!isInstalled) {
        setState({ status: "notInstalled" });
        return;
      }
      if (paths.length === 0) {
        setState({
          status: "nothingToCompress",
          message: "Select files or folders in Finder, then run Compress Files again.",
        });
        return;
      }

      const selected = paths.map((filePath) => ({ path: filePath, kind: getFileKind(filePath) }));
      const files = selected.filter((file) => file.kind !== "unsupported");
      if (files.length === 0) {
        setState({
          status: "nothingToCompress",
          message: "Compresto can't compress the selected files. It supports videos, images, GIFs, PDFs and EPUBs.",
        });
        return;
      }

      setState({ status: "ready", files, skippedCount: selected.length - files.length, options });
    };

    load();
  }, []);

  if (state.status === "loading") return <Form isLoading />;
  if (state.status === "notInstalled") return <NotInstalled />;
  if (state.status === "nothingToCompress") return <NothingToCompress message={state.message} />;

  const { files, skippedCount, options } = state;
  const has = (kind: FileKind) => files.some((file) => file.kind === kind || file.kind === "folder");
  const hasFolder = files.some((file) => file.kind === "folder");
  const showsQuality = has("video") || has("image") || has("gif");
  const savedOutputFolder = options.outputFolder && existsSync(options.outputFolder) ? [options.outputFolder] : [];

  const handleSubmit = async (values: FormValues) => {
    const outputFolder = values.outputFolder?.[0] ?? "";
    if (outputFolder && !isInsideHomeFolder(outputFolder)) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Choose a folder inside your home folder",
        message: "Compresto can only save to folders inside your home folder.",
      });
      return;
    }

    const params: DeeplinkParams = {
      quality: showsQuality ? values.quality : undefined,
      videoFormat: has("video") ? values.videoFormat : undefined,
      removeAudio: has("video") ? String(values.removeAudio ?? false) : undefined,
      imageFormat: has("image") ? values.imageFormat : undefined,
      pdfQuality: has("pdf") ? values.pdfQuality : undefined,
      epubQuality: has("epub") ? values.epubQuality : undefined,
      subfolderProcessing: hasFolder ? (values.includeSubfolders ? "all" : "none") : undefined,
      outputFolder: outputFolder || undefined,
    };

    try {
      await open(
        buildDeeplink(
          "open",
          files.map((file) => file.path),
          params,
        ),
      );
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Could not open Compresto",
        message: error instanceof Error ? error.message : String(error),
      });
      return;
    }

    await saveOptions({
      quality: values.quality ?? options.quality,
      videoFormat: values.videoFormat ?? options.videoFormat,
      removeAudio: values.removeAudio ?? options.removeAudio,
      imageFormat: values.imageFormat ?? options.imageFormat,
      pdfQuality: values.pdfQuality ?? options.pdfQuality,
      epubQuality: values.epubQuality ?? options.epubQuality,
      includeSubfolders: values.includeSubfolders ?? options.includeSubfolders,
      outputFolder,
    });

    await showToast({
      style: Toast.Style.Success,
      title: "Sent to Compresto",
      message: `Compressing ${pluralize(files.length, "item")}`,
    });
    await popToRoot();
  };

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Compress Files" icon={Icon.ArrowDownCircle} onSubmit={handleSubmit} />
        </ActionPanel>
      }
    >
      <Form.Description text={describeSelection(files, skippedCount)} />

      {showsQuality && (
        <Form.Dropdown
          id="quality"
          title="Quality"
          info="Used for videos, images and GIFs"
          defaultValue={options.quality}
        >
          {QUALITY_OPTIONS.map((option) => (
            <Form.Dropdown.Item key={option.value} value={option.value} title={option.title} />
          ))}
        </Form.Dropdown>
      )}

      {has("video") && (
        <>
          <Form.Dropdown id="videoFormat" title="Video Format" defaultValue={options.videoFormat}>
            {VIDEO_FORMAT_OPTIONS.map((option) => (
              <Form.Dropdown.Item key={option.value} value={option.value} title={option.title} />
            ))}
          </Form.Dropdown>
          <Form.Checkbox id="removeAudio" label="Remove audio" defaultValue={options.removeAudio} />
        </>
      )}

      {has("image") && (
        <Form.Dropdown id="imageFormat" title="Image Format" defaultValue={options.imageFormat}>
          {IMAGE_FORMAT_OPTIONS.map((option) => (
            <Form.Dropdown.Item key={option.value} value={option.value} title={option.title} />
          ))}
        </Form.Dropdown>
      )}

      {has("pdf") && (
        <Form.Dropdown id="pdfQuality" title="PDF Quality" defaultValue={options.pdfQuality}>
          {DOCUMENT_QUALITY_OPTIONS.map((option) => (
            <Form.Dropdown.Item key={option.value} value={option.value} title={option.title} />
          ))}
        </Form.Dropdown>
      )}

      {has("epub") && (
        <Form.Dropdown id="epubQuality" title="EPUB Quality" defaultValue={options.epubQuality}>
          {DOCUMENT_QUALITY_OPTIONS.map((option) => (
            <Form.Dropdown.Item key={option.value} value={option.value} title={option.title} />
          ))}
        </Form.Dropdown>
      )}

      {hasFolder && (
        <Form.Checkbox
          id="includeSubfolders"
          label="Include files in subfolders"
          defaultValue={options.includeSubfolders}
        />
      )}

      <Form.Separator />
      <Form.FilePicker
        id="outputFolder"
        title="Output Folder"
        info="Leave empty to save next to the original files. The folder must be inside your home folder."
        allowMultipleSelection={false}
        canChooseDirectories
        canChooseFiles={false}
        defaultValue={savedOutputFolder}
      />
    </Form>
  );
}
