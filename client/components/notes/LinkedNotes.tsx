import Link from "next/link";
import type { LinkedNote } from "@/types/note";

function Group({ title, items }: { title: string; items: LinkedNote[] }) {
  if (items.length === 0) return null;

  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {title}
      </h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={`/notes/${item.note_id}`}
              className="rounded-full border border-gray-200 bg-white px-3 py-1 text-sm hover:border-indigo-300"
            >
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LinkedNotes({
  outgoing,
  backlinks,
}: {
  outgoing: LinkedNote[];
  backlinks: LinkedNote[];
}) {
  if (outgoing.length === 0 && backlinks.length === 0) return null;

  return (
    <section className="space-y-4">
      <Group title="Links to" items={outgoing} />
      <Group title="Linked from" items={backlinks} />
    </section>
  );
}