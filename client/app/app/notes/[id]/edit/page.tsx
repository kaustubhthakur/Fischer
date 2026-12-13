"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Alert } from "@/components/auth/Alert";
import { NoteForm } from "@/components/notes/NoteForm";
import { useAuth } from "@/context/AuthProvider";
import { useNote } from "@/hooks/useNote";

export default function EditNotePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { note, loading, error } = useNote(id);

  if (loading) {
    return <p className="p-8 text-center text-sm text-gray-500">Loading note...</p>;
  }

  if (error || !note) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8">
        <Alert>{error ?? "Note not found"}</Alert>
      </main>
    );
  }

  if (note.user_id !== user?.id) {
    return (
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
        <Alert>Only the owner can edit this note.</Alert>
        <Link href={`/notes/${note.id}`} className="text-sm text-indigo-600 hover:underline">
          Back to note
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Edit note</h1>
      <NoteForm note={note} />
    </main>
  );
}