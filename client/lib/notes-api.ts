import { api } from "./api";
import type { Note, NoteFile, NoteInput, NoteLinks } from "@/types/note";

const query = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }

  const text = search.toString();

  return text ? `?${text}` : "";
};

const buildFiles = (files: File[]) => {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  return form;
};

export const notesApi = {
  list: (params: { q?: string; limit?: number; offset?: number }) =>
    api<Note[]>(`/notes${query(params)}`),

  get: (id: string) => api<Note>(`/notes/${id}`),

  create: (input: NoteInput, files: File[]) => {
    const form = buildFiles(files);
    form.append("title", input.title);
    form.append("keyword", input.keyword);
    form.append("description", input.description);
    form.append("links", JSON.stringify(input.links));

    return api<Note>("/notes", { method: "POST", body: form });
  },

  update: (id: string, input: NoteInput) =>
    api<Note>(`/notes/${id}`, { method: "PATCH", body: input }),

  remove: (id: string) => api<null>(`/notes/${id}`, { method: "DELETE" }),

  links: (id: string) => api<NoteLinks>(`/notes/${id}/links`),

  addFiles: (id: string, files: File[]) =>
    api<NoteFile[]>(`/notes/${id}/files`, {
      method: "POST",
      body: buildFiles(files),
    }),

  removeFile: (fileId: string) =>
    api<null>(`/notes/files/${fileId}`, { method: "DELETE" }),
};