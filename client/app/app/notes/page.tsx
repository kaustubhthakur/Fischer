"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/auth/Alert";
import { NoteCard } from "@/components/notes/NoteCard";
import { useDebounce } from "@/hooks/useDebounce";
import { useNotes } from "@/hooks/useNotes";

export default function NotesPage() {
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim(), 300);
  const { notes, loading, loadingMore, error, hasMore, loadMore } = useNotes(query);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Your notes</h1>
        <Link
          href="/notes/new"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          New note
        </Link>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search your notes"
        className="mt-5 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
      />

      <div className="mt-6 space-y-4">
        {error && <Alert>{error}</Alert>}

        {loading ? (
          <p className="text-sm text-gray-500">Loading notes...</p>
        ) : notes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500">
            {query
              ? `No notes match "${query}".`
              : "No notes yet. Create your first one."}
          </p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {notes.map((note) => (
                <NoteCard key={note.id} note={note} />
              ))}
            </div>

            {hasMore && (
              <button
                onClick={loadMore}
                disabled={loadingMore}
                className="mx-auto block rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100 disabled:opacity-60"
              >
                {loadingMore ? "Loading..." : "Load more"}
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}