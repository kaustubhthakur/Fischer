const Note = require("../models/Note");
const NoteEdge = require("../models/NoteEdge");

const getUserId = (req) => req.user.id;

const parseSimilarityOptions = (source = {}) => {
  const limit = Math.min(Math.max(parseInt(source.limit, 10) || 5, 1), 20);

  const parsedScore = parseFloat(source.min_score);
  const minScore = Number.isFinite(parsedScore) ? Math.max(parsedScore, 0) : 0.01;

  return { limit, minScore };
};

const handleError = (err, res, next) => {
  if (err.code === "22P02") {
    return res.status(404).json({ error: "Note not found" });
  }

  if (err instanceof Error && !err.code && !err.http_code) {
    return res.status(400).json({ error: err.message });
  }

  return next(err);
};

exports.getUserEdges = async (req, res, next) => {
  try {
    const edges = await NoteEdge.getUserEdges(getUserId(req));

    return res.json({ edges });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.resetUserEdges = async (req, res, next) => {
  try {
    await NoteEdge.resetUserEdges(getUserId(req));

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.getNoteEdges = async (req, res, next) => {
  try {
    const userId = getUserId(req);

    const note = await Note.getNote(req.params.id, userId);

    if (!note) return res.status(404).json({ error: "Note not found" });

    const edges = await NoteEdge.getNoteEdges(note.id, userId);

    return res.json({ edges });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.findSimilarNotes = async (req, res, next) => {
  try {
    const userId = getUserId(req);

    const note = await Note.getNote(req.params.id, userId);

    if (!note) return res.status(404).json({ error: "Note not found" });

    const { limit, minScore } = parseSimilarityOptions(req.query);

    const similar = await NoteEdge.findSimilarNotes(
      note.id,
      userId,
      limit,
      minScore
    );

    return res.json({ similar });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.rebuildNoteEdges = async (req, res, next) => {
  try {
    const userId = getUserId(req);

    const note = await Note.getNote(req.params.id, userId);

    if (!note) return res.status(404).json({ error: "Note not found" });

    const { limit, minScore } = parseSimilarityOptions(req.body);

    const similar = await NoteEdge.findSimilarNotes(
      note.id,
      userId,
      limit,
      minScore
    );

    await NoteEdge.deleteNoteEdges(note.id, userId);

    const edges = await NoteEdge.upsertEdges(userId, note.id, similar);

    return res.json({ edges });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.deleteNoteEdges = async (req, res, next) => {
  try {
    const userId = getUserId(req);

    const note = await Note.getNote(req.params.id, userId);

    if (!note) return res.status(404).json({ error: "Note not found" });

    await NoteEdge.deleteNoteEdges(note.id, userId);

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};