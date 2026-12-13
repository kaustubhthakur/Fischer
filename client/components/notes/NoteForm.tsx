"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/auth/Alert";
import { Field } from "@/components/auth/Field";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ACCEPT, MAX_FILES, MAX_LINKS, formatBytes, validateFiles } from "@/lib/files";
import { notesApi } from "@/lib/notes-api";
import type { Note } from "@/types/note";

export function NoteForm({ note }: { note?: Note }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const isEdit = Boolean(note);

  const [title, setTitle] = useState(note?.title ?? "");
  const [keyword, setKeyword] = useState(note?.keyword ?? "");
  const [description, setDescription] = useState(note?.description ?? "");
  const [linksText, setLinksText] = useState((note?.links ?? []).join("\n"));
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pickFiles = (list: FileList | null) => {
    if (!list) return;

    const picked = Array.from(list);
    const problem = validateFiles(files.length, picked);

    if (fileInput.current) fileInput.current.value = "";

    if (problem) {
      setError(problem);
      return;
    }

    setError(null);
    setFiles((prev) => [...prev, ...picked]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const links = linksText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (!title.trim()) return setError("Title is required");
    if (!keyword.trim()) return setError("Keyword is required");
    if (links.length > MAX_LINKS) {
      return setError(`A note can have at most ${MAX_LINKS} links`);
    }

    setBusy(true);
    setError(null);

    const input = {
      title: title.trim(),
      keyword: keyword.trim(),
      description,
      links,
    };

    try {
      const saved = note
        ? await notesApi.update(note.id, input)
        : await notesApi.create(input, files);

      router.push(`/notes/${saved.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the note");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <Alert>{error}</Alert>}

      <Field
        label="Title"
        name="title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
      />

      <Field
        label="Keyword"
        name="keyword"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        hint="The topic that connects this note to others on your map."
        required
      />

      <div className="space-y-1.5">
        <label htmlFor="description" className="text-sm font-medium text-gray-700">
          Description
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={8}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />
        <p className="text-xs text-gray-500">
          Type [[Note title]] to link to another note.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="links" className="text-sm font-medium text-gray-700">
          Web links
        </label>
        <textarea
          id="links"
          value={linksText}
          onChange={(e) => setLinksText(e.target.value)}
          rows={3}
          placeholder="https://example.com"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />
        <p className="text-xs text-gray-500">
          One per line, up to {MAX_LINKS}.
        </p>
      </div>

      {!isEdit && (
        <div className="space-y-2">
          <span className="text-sm font-medium text-gray-700">
            Attachments
          </span>

          <input
            ref={fileInput}
            type="file"
            multiple
            accept={ACCEPT}
            onChange={(e) => pickFiles(e.target.files)}
            className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
          />

          <p className="text-xs text-gray-500">
            Up to {MAX_FILES} files, 5 MB each. JPEG, PNG, WebP or PDF.
          </p>

          {files.length > 0 && (
            <ul className="space-y-1">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-1.5 text-sm"
                >
                  <span className="truncate">
                    {file.name}{" "}
                    <span className="text-gray-400">{formatBytes(file.size)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((prev) => prev.filter((_, i) => i !== index))
                    }
                    className="ml-3 text-gray-500 hover:text-red-600"
                    aria-label={`Remove ${file.name}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <SubmitButton type="submit" loading={busy}>
          {isEdit ? "Save changes" : "Create note"}
        </SubmitButton>
        <button
          type="button"
          onClick={() => router.back()}
          disabled={busy}
          className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm hover:bg-gray-100 disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}