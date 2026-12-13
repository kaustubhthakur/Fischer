"use client";

import { useRef, useState } from "react";
import { Alert } from "@/components/auth/Alert";
import { ACCEPT, MAX_FILES, formatBytes, validateFiles } from "@/lib/files";
import { notesApi } from "@/lib/notes-api";
import type { NoteFile } from "@/types/note";

interface Props {
  noteId: string;
  files: NoteFile[];
  canEdit: boolean;
  onChange: (files: NoteFile[]) => void;
}

export function FileManager({ noteId, files, canEdit, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (list: FileList | null) => {
    if (!list || list.length === 0) return;

    const picked = Array.from(list);
    const problem = validateFiles(files.length, picked);

    if (input.current) input.current.value = "";

    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const saved = await notesApi.addFiles(noteId, picked);
      onChange([...files, ...saved]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (file: NoteFile) => {
    setBusy(true);
    setError(null);

    try {
      await notesApi.removeFile(file.id);
      onChange(files.filter((item) => item.id !== file.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the file");
    } finally {
      setBusy(false);
    }
  };

  if (files.length === 0 && !canEdit) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-gray-700">Attachments</h2>

      {error && <Alert>{error}</Alert>}

      {files.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {files.map((file) => {
            const isImage = file.mime_type?.startsWith("image/");

            return (
              <li
                key={file.id}
                className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-2"
              >
                {isImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={file.url}
                    alt={file.file_name ?? "Attachment"}
                    className="h-12 w-12 rounded object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded bg-gray-100 text-xs font-medium text-gray-500">
                    PDF
                  </div>
                )}

                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1 text-sm hover:underline"
                >
                  <span className="block truncate">
                    {file.file_name ?? "Untitled file"}
                  </span>
                  <span className="text-xs text-gray-400">
                    {formatBytes(file.size_bytes)}
                  </span>
                </a>

                {canEdit && (
                  <button
                    onClick={() => remove(file)}
                    disabled={busy}
                    className="text-sm text-gray-500 hover:text-red-600 disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && files.length < MAX_FILES && (
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          disabled={busy}
          onChange={(e) => add(e.target.files)}
          className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
        />
      )}
    </section>
  );
}