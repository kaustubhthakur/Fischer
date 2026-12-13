export interface NoteFile {
  id: string;
  url: string;
  public_id: string;
  file_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
}

export interface Note {
  id: string;
  user_id: string;
  title: string;
  keyword: string;
  description: string;
  links: string[] | null;
  cluster_id: string | null;
  created_at: string;
  updated_at: string;
  files: NoteFile[];
  access?: "owner" | "view" | "edit";
}

export interface NoteInput {
  title: string;
  keyword: string;
  description: string;
  links: string[];
}

export interface LinkedNote {
  id: string;
  origin: "wiki" | "manual";
  created_at: string;
  note_id: string;
  title: string;
}

export interface NoteLinks {
  outgoing: LinkedNote[];
  backlinks: LinkedNote[];
}