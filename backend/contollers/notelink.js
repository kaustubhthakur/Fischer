const NoteLink = require("../models/NoteLink");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getUserId = (req) => req.user.id;

const normalizeId = (value) =>
  typeof value === "string" && UUID_REGEX.test(value)
    ? value.toLowerCase()
    : null;

const handleError = (err, res, next) => {
  if (err.code === "22P02") {
    return res.status(404).json({ error: "Not found" });
  }
6
  if (err instanceof Error && !err.code && !err.http_code) {
    return res.status(400).json({ error: err.message });
  }

  return next(err);
};

const resolveNote = async (req, res) => {
  const userId = getUserId(req);
  const noteId = normalizeId(req.params.id);

  if (!noteId || !(await NoteLink.ownsNote(noteId, userId))) {
    res.status(404).json({ error: "Note not found" });
    return null;
  }

  return { noteId, userId };
};

const parseDate = (value, name) => {
  if (value === undefined || value === "") return null;

  const time = Date.parse(value);

  if (Number.isNaN(time)) throw new Error(`${name} must be a valid date`);

  return new Date(time).toISOString();
};

const toElements = ({ nodes, edges, clusters }) => {
  const degree = new Map();

  for (const edge of edges) {
    degree.set(edge.source, (degree.get(edge.source) || 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) || 0) + 1);
  }

  return {
    clusters,
    elements: {
      nodes: nodes.map((node) => ({
        data: {
          id: node.id,
          label: node.title,
          keyword: node.keyword,
          cluster_id: node.cluster_id,
          created_at: node.created_at,
          degree: degree.get(node.id) || 0,
        },
      })),
      edges: edges.map((edge) => ({
        data: {
          id: `${edge.type}:${edge.source}:${edge.target}`,
          ...edge,
        },
      })),
    },
  };
};

const linkNotes = async (res, noteId, targetId, userId) => {
  if (!targetId) {
    return res.status(400).json({ error: "A valid target note id is required" });
  }

  if (targetId === noteId) {
    return res.status(400).json({ error: "A note cannot link to itself" });
  }

  const link = await NoteLink.addLink(noteId, targetId, userId);

  if (!link) return res.status(404).json({ error: "Target note not found" });

  return res.status(201).json({ link });
};

exports.getLinks = async (req, res, next) => {
  try {
    const context = await resolveNote(req, res);
    if (!context) return;

    const links = await NoteLink.getLinks(context.noteId, context.userId);

    return res.json(links);
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.addLink = async (req, res, next) => {
  try {
    const context = await resolveNote(req, res);
    if (!context) return;

    return await linkNotes(
      res,
      context.noteId,
      normalizeId(req.body.target_note_id),
      context.userId
    );
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.removeLink = async (req, res, next) => {
  try {
    const context = await resolveNote(req, res);
    if (!context) return;

    const targetId = normalizeId(req.params.targetId);

    if (!targetId) return res.status(404).json({ error: "Link not found" });

    const removed = await NoteLink.removeLink(
      context.noteId,
      targetId,
      context.userId
    );

    if (!removed) return res.status(404).json({ error: "Link not found" });

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.getSuggestions = async (req, res, next) => {
  try {
    const context = await resolveNote(req, res);
    if (!context) return;

    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 5, 1),
      20
    );

    const parsedScore = parseFloat(req.query.min_score);
    const minScore = Number.isFinite(parsedScore)
      ? Math.max(parsedScore, 0)
      : 0.01;

    const suggestions = await NoteLink.getSuggestions(
      context.noteId,
      context.userId,
      limit,
      minScore
    );

    return res.json({ suggestions });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.acceptSuggestion = async (req, res, next) => {
  try {
    const context = await resolveNote(req, res);
    if (!context) return;

    return await linkNotes(
      res,
      context.noteId,
      normalizeId(req.params.targetId),
      context.userId
    );
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.rejectSuggestion = async (req, res, next) => {
  try {
    const context = await resolveNote(req, res);
    if (!context) return;

    const targetId = normalizeId(req.params.targetId);

    if (!targetId || targetId === context.noteId) {
      return res.status(404).json({ error: "Target note not found" });
    }

    const rejected = await NoteLink.rejectSuggestion(
      context.noteId,
      targetId,
      context.userId
    );

    if (!rejected) {
      return res.status(404).json({ error: "Target note not found" });
    }

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.getGraph = async (req, res, next) => {
  try {
    let clusterId = null;

    if (req.query.cluster_id !== undefined) {
      clusterId = normalizeId(req.query.cluster_id);

      if (!clusterId) {
        return res.status(400).json({ error: "cluster_id must be a valid id" });
      }
    }

    const from = parseDate(req.query.from, "from");
    const to = parseDate(req.query.to, "to");
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 500, 1),
      1000
    );

    const graph = await NoteLink.getGraph(getUserId(req), {
      clusterId,
      from,
      to,
      limit,
    });

    return res.json(toElements(graph));
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.getNeighborhood = async (req, res, next) => {
  try {
    const noteId = normalizeId(req.params.id);

    if (!noteId) return res.status(404).json({ error: "Note not found" });

    const depth = Math.min(
      Math.max(parseInt(req.query.depth, 10) || 1, 1),
      2
    );

    const graph = await NoteLink.getNeighborhood(
      noteId,
      getUserId(req),
      depth
    );

    if (!graph) return res.status(404).json({ error: "Note not found" });

    return res.json(toElements(graph));
  } catch (err) {
    return handleError(err, res, next);
  }
};