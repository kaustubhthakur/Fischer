const NoteShare = require("../models/NoteShare");

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

const getUserId = (req) => req.user.id;

const linkPayload = (token) => ({
  share_token: token,
  share_url: `${FRONTEND_URL}/shared/${token}`,
});

const handleError = (err, res, next) => {
  if (err.code === "22P02") {
    return res.status(404).json({ error: "Not found" });
  }

  if (err.message === "User not found") {
    return res.status(404).json({ error: err.message });
  }

  if (err instanceof Error && !err.code && !err.http_code) {
    return res.status(400).json({ error: err.message });
  }

  return next(err);
};

exports.shareWithUser = async (req, res, next) => {
  try {
    const { user_id, username, email, permission } = req.body;

    const share = await NoteShare.shareWithUser(
      req.params.id,
      getUserId(req),
      { user_id, username, email },
      permission
    );

    if (!share) return res.status(404).json({ error: "Note not found" });

    return res.json({ share });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.listShares = async (req, res, next) => {
  try {
    const shares = await NoteShare.listShares(req.params.id, getUserId(req));

    return res.json({ shares });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.searchShareTargets = async (req, res, next) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : "";

    const users = await NoteShare.searchShareTargets(getUserId(req), q);

    return res.json({ users });
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.removeShare = async (req, res, next) => {
  try {
    const removed = await NoteShare.removeShare(
      req.params.id,
      getUserId(req),
      req.params.userId
    );

    if (!removed) return res.status(404).json({ error: "Share not found" });

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.leaveShare = async (req, res, next) => {
  try {
    const left = await NoteShare.leaveShare(req.params.id, getUserId(req));

    if (!left) return res.status(404).json({ error: "Share not found" });

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.enableLink = async (req, res, next) => {
  try {
    const token = await NoteShare.enableLink(req.params.id, getUserId(req));

    if (!token) return res.status(404).json({ error: "Note not found" });

    return res.json(linkPayload(token));
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.regenerateLink = async (req, res, next) => {
  try {
    const token = await NoteShare.regenerateLink(
      req.params.id,
      getUserId(req)
    );

    if (!token) return res.status(404).json({ error: "Note not found" });

    return res.json(linkPayload(token));
  } catch (err) {
    return handleError(err, res, next);
  }
};

exports.disableLink = async (req, res, next) => {
  try {
    const note = await NoteShare.disableLink(req.params.id, getUserId(req));

    if (!note) return res.status(404).json({ error: "Note not found" });

    return res.status(204).send();
  } catch (err) {
    return handleError(err, res, next);
  }
};