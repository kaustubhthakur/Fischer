import Link from "next/link";
import type { Note } from "@/types/note";

export function NoteCard({ note }: { note: Note }) {
  const linkCount = note.links?.length ?? 0;

  return (
    <Link
      href={`/notes/${note.id}`}
      className="block rounded-xl border border-gray-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="line-clamp-1 font-medium">{note.title}</h2>
        <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700">
          {note.keyword}
        </span>
      </div>

      {note.description && (
        <p className="mt-2 line-clamp-3 text-sm text-gray-600">
          {note.description}
        </p>
      )}

      <div className="mt-3 flex gap-3 text-xs text-gray-500">
        <span>{new Date(note.created_at).toLocaleDateString()}</span>
        {note.files.length > 0 && <span>{note.files.length} file(s)</span>}
        {linkCount > 0 && <span>{linkCount} link(s)</span>}
      </div>
    </Link>
  );
}