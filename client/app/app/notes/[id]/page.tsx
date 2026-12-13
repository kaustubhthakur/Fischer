"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Alert } from "@/components/auth/Alert";
import { DescriptionView } from "@/components/notes/DescriptionView";
import { FileManager } from "@/components/notes/FileManager";
import { LinkedNotes } from "@/components/notes/LinkedNotes";
import { useAuth } from "@/context/AuthProvider";
import { useNote } from "@/hooks/useNote";
import { notesApi } from "@/lib/notes-api";
import type { NoteLinks } from "@/types/note";

export default function NoteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { note, setNote, loading, error } = useNote(id);

  const [links, setLinks] = useState<NoteLinks>({ outgoing: [], backlinks: [] });
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    notesApi
      .links(id)
      .then((result) => active && setLinks(result))
      .catch(() => active && setLinks({ outgoing: [], backlinks: [] }));

    return () => {
      active = false;
    };
  }, [id]);

  const remove = async () => {
    setDeleting(true);
    setActionError(null);

    try {
      await notesApi.remove(id);
      router.replace("/notes");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete the note");
      setDeleting(false);
      setConfirming(false);
    }
  };

  if (loading) {
    return <p className="p-8 text-center text-sm text-gray-500">Loading note...</p>;
  }

  if (error || !note) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8 space-y-4">
        <Alert>{error ?? "Note not found"}</Alert>
        <Link href="/notes" className="text-sm text-indigo-600 hover:underline">
          Back to notes
        </Link>
      </main>
    );
  }

  const isOwner = note.user_id === user?.id;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <Link href="/notes" className="text-sm text-gray-500 hover:text-gray-800">
        ← All notes
      </Link>

      <header className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl font-semibold">{note.title}</h1>

          {isOwner && (
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href={`/notes/${note.id}/edit`}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100"
              >
                Edit
              </Link>

              {confirming ? (
                <>
                  <button
                    onClick={remove}
                    disabled={deleting}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {deleting ? "Deleting..." : "Confirm delete"}
                  </button>
                  <button
                    onClick={() => setConfirming(false)}
                    disabled={deleting}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setConfirming(true)}
                  className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">
            {note.keyword}
          </span>
          <span>Created {new Date(note.created_at).toLocaleDateString()}</span>
          <span>Updated {new Date(note.updated_at).toLocaleDateString()}</span>
          {!isOwner && note.access && <span>Shared with you ({note.access})</span>}
        </div>
      </header>

      {actionError && <Alert>{actionError}</Alert>}

      {note.description ? (
        <DescriptionView text={note.description} outgoing={links.outgoing} />
      ) : (
        <p className="text-sm text-gray-400">No description.</p>
      )}

      {note.links && note.links.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-gray-700">Web links</h2>
          <ul className="space-y-1 text-sm">
            {note.links.map((url) => (
              <li key={url}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-indigo-600 hover:underline"
                >
                  {url}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FileManager
        noteId={note.id}
        files={note.files}
        canEdit={isOwner}
        onChange={(files) => setNote({ ...note, files })}
      />

      <LinkedNotes outgoing={links.outgoing} backlinks={links.backlinks} />
    </main>
  );
}