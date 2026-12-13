"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { notesApi } from "@/lib/notes-api";
import type { Note } from "@/types/note";

export function useNote(id: string) {
  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);

    notesApi
      .get(id)
      .then((result) => active && setNote(result))
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError && err.status === 404
            ? "Note not found"
            : err instanceof Error
              ? err.message
              : "Something went wrong"
        );
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [id]);

  return { note, setNote, loading, error };
}