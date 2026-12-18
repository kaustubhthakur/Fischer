"use client";

import { useCallback, useEffect, useState } from "react";
import { notesApi } from "@/lib/notes-api";
import type { Note } from "@/types/note";

const PAGE_SIZE = 20;

const messageOf = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong";

export function useNotes(query: string) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);

    notesApi
      .list({ q: query, limit: PAGE_SIZE, offset: 0 })
      .then((result) => {
        if (!active) return;
        setNotes(result);
        setHasMore(result.length === PAGE_SIZE);
      })
      .catch((err) => active && setError(messageOf(err)))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [query]);

  const loadMore = useCallback(async () => {
    if (loadingMore) return;

    setLoadingMore(true);
    setError(null);

    try {
      const result = await notesApi.list({
        q: query,
        limit: PAGE_SIZE,
        offset: notes.length,
      });

      setNotes((prev) => {
        const seen = new Set(prev.map((note) => note.id));
        return [...prev, ...result.filter((note) => !seen.has(note.id))];
      });
      setHasMore(result.length === PAGE_SIZE);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoadingMore(false);
    }
  }, [query, notes.length, loadingMore]);

  return { notes, loading, loadingMore, error, hasMore, loadMore };
}