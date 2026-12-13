const noteModel = require("../models/note.model");
const noteFileModel = require("../models/noteFile.model");
const noteEdgeModel = require("../models/noteEdge.model");
const clusterModel = require("../models/cluster.model");
const NoteLink = require("../models/NoteLink");
const { uploadBuffer, deleteAsset } = require("../utils/cloudinaryUpload");

const API_URL = process.env.API_URL;
const EDGE_LIMIT = 5;


const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err.code === "22P02") {
      return res.status(404).json({ error: "Not found" });
    }

    if (err.constructor === Error) {
      return res.status(400).json({ error: err.message });
    }

    console.error(`${req.method} ${req.originalUrl} failed:`, err);
    res.status(500).json({ error: "Something went wrong" });
  }
};

const paging = (query) => ({
  limit: Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100),
  offset: Math.max(parseInt(query.offset, 10) || 0, 0),
});

const parseLinks = (value) => {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
     
    }

    return value.trim() ? value.split("\n") : [];
  }

  return [];
};

const present = (note) => {
  if (!note) return note;
  if (note.access && note.access !== "owner") return note;

  const { share_token, ...rest } = note;

  return {
    ...rest,
    share_url: share_token ? `${API_URL}/s/${share_token}` : null,
  };
};

const uploadFiles = async (files = []) => {
  const settled = await Promise.allSettled(files.map((f) => uploadBuffer(f)));
  const uploaded = settled.filter((s) => s.status === "fulfilled").map((s) => s.value);
  const failed = settled.find((s) => s.status === "rejected");

  if (failed) {
    await cleanup(uploaded);
    throw failed.reason;
  }

  return uploaded;
};

const cleanup = async (files = []) => {
  await Promise.allSettled(files.map((f) => deleteAsset(f.public_id)));
};


const reindex = async (noteId, ownerId) => {
  try {
    const similar = await noteEdgeModel.findSimilarNotes(noteId, ownerId, EDGE_LIMIT);
    await noteEdgeModel.deleteNoteEdges(noteId, ownerId);
    await noteEdgeModel.upsertEdges(ownerId, noteId, similar);
  } catch (err) {
    console.error(`Reindex failed for note ${noteId}:`, err);
  }
};


exports.createNote = handle(async (req, res) => {
  const { title, keyword, description } = req.body;
  const uploaded = await uploadFiles(req.files);

  try {
    const note = await noteModel.createNote({
      user_id: req.user.id,
      title,
      keyword,
      description,
      links: parseLinks(req.body.links) ?? [],
      files: uploaded,
    });

    await NoteLink.syncNote(note, req.user.id);

    reindex(note.id, req.user.id);
    res.status(201).json(present(note));
  } catch (err) {
    await cleanup(uploaded); 
    throw err;
  }
});

exports.listNotes = handle(async (req, res) => {
  const { limit, offset } = paging(req.query);
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

  const notes = q
    ? await noteModel.searchNotes(req.user.id, q, limit, offset)
    : await noteModel.getUserNotes(req.user.id, limit, offset);

  res.json(notes.map(present));
});

exports.getNote = handle(async (req, res) => {
  const note = await noteModel.getAccessibleNote(req.params.id, req.user.id);
  if (!note) return res.status(404).json({ error: "Note not found" });

  res.json(present(note));
});

exports.updateNote = handle(async (req, res) => {
  const { title, keyword, description } = req.body;

  const note = await noteModel.updateNote(req.params.id, req.user.id, {
    title,
    keyword,
    description,
    links: parseLinks(req.body.links),
  });

  if (!note) return res.status(404).json({ error: "Note not found" });

  const ownerId =
    note.access === "owner" ? req.user.id : await noteModel.getOwnerId(note.id);

  if (title !== undefined || description !== undefined) {
    await NoteLink.syncNote(note, ownerId);
  }

  reindex(note.id, ownerId);
  res.json(present(note));
});

exports.deleteNote = handle(async (req, res) => {
  const files = await noteModel.deleteNote(req.params.id, req.user.id);
  if (!files) return res.status(404).json({ error: "Note not found" });

  await cleanup(files);
  noteEdgeModel.deleteNoteEdges(req.params.id, req.user.id).catch(() => {});
  clusterModel.deleteEmptyClusters(req.user.id).catch(() => {});

  res.status(204).end();
});

exports.getRelated = handle(async (req, res) => {
  const note = await noteModel.getNote(req.params.id, req.user.id);
  if (!note) return res.status(404).json({ error: "Note not found" });

  res.json(await noteEdgeModel.getNoteEdges(req.params.id, req.user.id));
});


exports.getFiles = handle(async (req, res) => {
  res.json(await noteFileModel.getNoteFiles(req.params.id, req.user.id));
});

exports.addFiles = handle(async (req, res) => {
  if (!req.files?.length) {
    return res.status(400).json({ error: "No files uploaded" });
  }

  const uploaded = await uploadFiles(req.files);

  try {
    const saved = await noteFileModel.addFiles(req.params.id, req.user.id, uploaded);

    if (!saved) {
      await cleanup(uploaded);
      return res.status(404).json({ error: "Note not found" });
    }

    res.status(201).json(saved);
  } catch (err) {
    await cleanup(uploaded); // e.g. file limit exceeded
    throw err;
  }
});

exports.removeFile = handle(async (req, res) => {
  const file = await noteFileModel.removeFile(req.params.fileId, req.user.id);
  if (!file) return res.status(404).json({ error: "File not found" });

  await cleanup([file]);
  res.status(204).end();
});