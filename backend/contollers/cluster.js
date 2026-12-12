const Cluster = require("../models/Cluster");

const MAX_LABEL_LENGTH = 100;
const MAX_ASSIGN = 200;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getUserId = (req) => req.user.id;

const badRequest = (message) => {
  const err = new Error(message);
  err.status = 400;
  return err;
};

const parseLabel = (label) => {
  if (label === undefined || label === null) return null;

  if (typeof label !== "string") throw badRequest("label must be a string");

  const trimmed = label.trim();

  if (trimmed.length > MAX_LABEL_LENGTH) {
    throw badRequest(`label can be at most ${MAX_LABEL_LENGTH} characters`);
  }

  return trimmed || null;
};

const parseNoteIds = (noteIds) => {
  if (!Array.isArray(noteIds) || noteIds.length === 0) {
    throw badRequest("note_ids must be a non-empty array");
  }

  if (noteIds.length > MAX_ASSIGN) {
    throw badRequest(`At most ${MAX_ASSIGN} notes can be assigned at once`);
  }

  for (const id of noteIds) {
    if (typeof id !== "string" || !UUID_REGEX.test(id)) {
      throw badRequest("note_ids must contain valid note ids");
    }
  }

  return [...new Set(noteIds)];
};

const handleError = (err, res, next) => {
  if (err.status === 400) {
    return res.status(400).json({ error: err.message });
  }

  if (err.code === "22P02") {
    return res.status(404).json({ error: "Cluster not found" });
  }

  return next(err);
};

exports.getUserClusters = async (req, res, next) => {
  try {
    const clusters = await Cluster.getUserClusters(getUserId(req));

    return res.json({ clusters });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.getUnclusteredNotes = async (req, res, next) => {
  try {
    const notes = await Cluster.getUnclusteredNotes(getUserId(req));

    return res.json({ notes });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.getCluster = async (req, res, next) => {
  try {
    const cluster = await Cluster.getCluster(req.params.id, getUserId(req));

    if (!cluster) return res.status(404).json({ error: "Cluster not found" });

    return res.json({ cluster });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.createCluster = async (req, res, next) => {
  try {
    const userId = getUserId(req);
    const label = parseLabel(req.body.label);

    const noteIds =
      req.body.note_ids === undefined ? [] : parseNoteIds(req.body.note_ids);

    const created = await Cluster.createCluster(userId, label);

    if (noteIds.length > 0) {
      await Cluster.assignNotes(created.id, userId, noteIds);
    }

    const cluster = await Cluster.getCluster(created.id, userId);

    return res.status(201).json({ cluster });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.updateClusterLabel = async (req, res, next) => {
  try {
    if (req.body.label === undefined) {
      return res.status(400).json({ error: "label is required" });
    }

    const label = parseLabel(req.body.label);

    const updated = await Cluster.updateClusterLabel(
      req.params.id,
      getUserId(req),
      label
    );

    if (!updated) return res.status(404).json({ error: "Cluster not found" });

    return res.json({ cluster: updated });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.assignNotes = async (req, res, next) => {
  try {
    const userId = getUserId(req);
    const noteIds = parseNoteIds(req.body.note_ids);

    const existing = await Cluster.getCluster(req.params.id, userId);

    if (!existing) return res.status(404).json({ error: "Cluster not found" });

    const assigned = await Cluster.assignNotes(existing.id, userId, noteIds);

    const cluster = await Cluster.getCluster(existing.id, userId);

    return res.json({
      cluster,
      assigned_count: assigned.length,
      skipped_count: noteIds.length - assigned.length,
    });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.deleteCluster = async (req, res, next) => {
  try {
    const deleted = await Cluster.deleteCluster(req.params.id, getUserId(req));

    if (!deleted) return res.status(404).json({ error: "Cluster not found" });

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.deleteEmptyClusters = async (req, res, next) => {
  try {
    const deleted = await Cluster.deleteEmptyClusters(getUserId(req));

    return res.json({ deleted_count: deleted.length });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.resetUserClusters = async (req, res, next) => {
  try {
    await Cluster.resetUserClusters(getUserId(req));

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};