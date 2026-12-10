import { useRef, useState } from "react";
import { FileText, Trash2, Upload, X } from "lucide-react";

const ACCEPTED_TYPES = ".pdf,.docx,.txt,.md";

interface FileDropzoneProps {
  files: File[];
  onAddFiles: (incoming: File[]) => void;
  onRemoveFile: (index: number) => void;
  onClearFiles: () => void;
  multiple?: boolean;
  accept?: string;
  helperText?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function FileDropzone({
  files,
  onAddFiles,
  onRemoveFile,
  onClearFiles,
  multiple = true,
  accept = ACCEPTED_TYPES,
  helperText = "Format didukung: PDF, DOCX, TXT (bisa pilih banyak file sekaligus)",
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onAddFiles(Array.from(fileList));
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFilesSelected(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-7 text-center transition ${
          isDragging
            ? "border-zinc-900 bg-zinc-100"
            : "border-zinc-300 bg-zinc-50 hover:border-zinc-400 hover:bg-zinc-100/70"
        }`}
      >
        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700">
          <Upload className="h-4 w-4" />
        </div>
        <p className="text-sm font-medium text-zinc-800">
          Klik untuk pilih file atau drag &amp; drop ke sini
        </p>
        <p className="mt-1 text-xs text-zinc-500">{helperText}</p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            handleFilesSelected(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {files.length > 0 && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-700">
              {files.length} file siap diproses
            </span>
            <button
              type="button"
              onClick={onClearFiles}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus semua
            </button>
          </div>

          <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
            {files.map((file, idx) => (
              <li
                key={`${file.name}-${file.size}-${idx}`}
                className="flex items-center justify-between rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-zinc-500" />
                  <span className="truncate font-medium text-zinc-800">
                    {file.name}
                  </span>
                  <span className="shrink-0 text-zinc-400">
                    ({formatBytes(file.size)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveFile(idx)}
                  aria-label={`Hapus ${file.name}`}
                  className="ml-2 rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
