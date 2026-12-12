const Note = require("../models/Note");
const NoteFile = require("../models/NoteFile");
const { uploadNoteFiles, destroyNoteFiles } = require("../middleware/noteUpload");

const getUserId = (req) => req.user.id;

const handleError = (err, res, next) => {
  if (err.name === "MulterError") {
    return res.status(400).json({ error: err.message });
  }

  if (err.status === 400) {
    return res.status(400).json({ error: err.message });
  }

  if (err.code === "22P02") {
    return res.status(404).json({ error: "Not found" });
  }

  if (err instanceof Error && !err.code && !err.http_code) {
    return res.status(400).json({ error: err.message });
  }

  return next(err);
};

exports.getNoteFiles = async (req, res, next) => {
  try {
    const note = await Note.getNote(req.params.id, getUserId(req));

    if (!note) return res.status(404).json({ error: "Note not found" });

    return res.json({ files: note.files });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.getFile = async (req, res, next) => {
  try {
    const file = await NoteFile.getFile(req.params.fileId, getUserId(req));

    if (!file) return res.status(404).json({ error: "File not found" });

    return res.json({ file });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.addFiles = async (req, res, next) => {
  const userId = getUserId(req);
  let uploaded = [];

  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "At least one file is required" });
    }

    const note = await Note.getNote(req.params.id, userId);

    if (!note) return res.status(404).json({ error: "Note not found" });

    if (note.files.length + req.files.length > NoteFile.MAX_FILES) {
      return res.status(400).json({
        error: `A note can have at most ${NoteFile.MAX_FILES} files`,
      });
    }

    uploaded = await uploadNoteFiles(req.files, `fischer/notes/${userId}`);

    const saved = await NoteFile.addFiles(req.params.id, userId, uploaded);

    if (!saved) {
      await destroyNoteFiles(uploaded);
      return res.status(404).json({ error: "Note not found" });
    }

    return res.status(201).json({ files: saved });
  } catch (err) {
    await destroyNoteFiles(uploaded);
    return handleError(err, res, next);
  }
};

exports.removeFile = async (req, res, next) => {
  try {
    const file = await NoteFile.removeFile(req.params.fileId, getUserId(req));

    if (!file) return res.status(404).json({ error: "File not found" });

    await destroyNoteFiles([file]);

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};