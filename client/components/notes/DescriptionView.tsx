import Link from "next/link";
import type { ReactNode } from "react";
import type { LinkedNote } from "@/types/note";

const WIKI = /\[\[([^\[\]\n]{1,200}?)\]\]/g;

interface Props {
  text: string;
  outgoing: LinkedNote[];
}

export function DescriptionView({ text, outgoing }: Props) {
  const byTitle = new Map(
    outgoing.map((link) => [link.title.trim().toLowerCase(), link.note_id])
  );

  const parts: ReactNode[] = [];
  let last = 0;

  for (const match of text.matchAll(WIKI)) {
    const index = match.index ?? 0;

    if (index > last) parts.push(text.slice(last, index));

    const [rawTitle, alias] = match[1].split("|");
    const label = (alias ?? rawTitle).trim();
    const noteId = byTitle.get(rawTitle.trim().toLowerCase());

    parts.push(
      noteId ? (
        <Link
          key={index}
          href={`/notes/${noteId}`}
          className="font-medium text-indigo-600 hover:underline"
        >
          {label}
        </Link>
      ) : (
        <span key={index} className="text-gray-400" title="No note with this title">
          {label}
        </span>
      )
    );

    last = index + match[0].length;
  }

  if (last < text.length) parts.push(text.slice(last));

  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
      {parts}
    </p>
  );
}