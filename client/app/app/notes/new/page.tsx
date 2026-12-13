import { NoteForm } from "@/components/notes/NoteForm";

export default function NewNotePage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">New note</h1>
      <NoteForm />
    </main>
  );
}