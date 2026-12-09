const crypto = require("crypto");
const pool = require("../pool");

const PERMISSIONS = ["view", "edit"];
exports.PERMISSIONS = PERMISSIONS;

// If true, notes can only be shared with accepted connections
const REQUIRE_CONNECTION = process.env.SHARE_REQUIRES_CONNECTION === "true";

const PUBLIC_USER_FIELDS = `
  u.id,
  u.username,
  u.name,
  u.avatar AS profile_picture,
  u.occupation,
  u.organization
`;

const ownsNote = async (noteId, userId) => {
  const result = await pool.query(
    `SELECT 1 FROM notes WHERE id = $1 AND user_id = $2`,
    [noteId, userId]
  );

  return result.rowCount > 0;
};

// user_connections is directional, so check both directions
const areConnected = async (a, b) => {
  const result = await pool.query(
    `
    SELECT 1
    FROM user_connections
    WHERE status = 'accepted'
      AND (
        (user_id = $1 AND connected_user_id = $2)
        OR (user_id = $2 AND connected_user_id = $1)
      )
    LIMIT 1
    `,
    [a, b]
  );

  return result.rowCount > 0;
};

// Resolve the recipient by id, username or email. Returns public fields only.
const findTarget = async ({ user_id, username, email }) => {
  let result;

  if (user_id) {
    result = await pool.query(
      `SELECT ${PUBLIC_USER_FIELDS} FROM users u WHERE u.id = $1`,
      [user_id]
    );
  } else if (username) {
    result = await pool.query(
      `SELECT ${PUBLIC_USER_FIELDS} FROM users u WHERE lower(u.username) = lower($1)`,
      [String(username).trim()]
    );
  } else if (email) {
    result = await pool.query(
      `SELECT ${PUBLIC_USER_FIELDS} FROM users u WHERE lower(u.email) = lower($1)`,
      [String(email).trim()]
    );
  } else {
    throw new Error("user_id, username or email is required");
  }

  return result.rows[0];
};

/* ---------- share with Fischer users ---------- */

// Returns undefined if ownerId doesn't own the note.
// Throws on invalid permission, unknown user, self-share, or (optionally)
// when the target isn't a connection.
exports.shareWithUser = async (noteId, ownerId, target, permission = "view") => {
  if (!PERMISSIONS.includes(permission)) {
    throw new Error(`Permission must be one of: ${PERMISSIONS.join(", ")}`);
  }

  if (!(await ownsNote(noteId, ownerId))) return undefined;

  const user = await findTarget(target);
  if (!user) throw new Error("User not found");
  if (user.id === ownerId) throw new Error("You already own this note");

  if (REQUIRE_CONNECTION && !(await areConnected(ownerId, user.id))) {
    throw new Error("You can only share notes with your connections");
  }

  const result = await pool.query(
    `
    INSERT INTO note_shares (note_id, shared_with_user_id, permission)
    VALUES ($1, $2, $3)
    ON CONFLICT (note_id, shared_with_user_id)
    DO UPDATE SET permission = EXCLUDED.permission
    RETURNING note_id, permission, created_at
    `,
    [noteId, user.id, permission]
  );

  return { ...result.rows[0], user };
};

exports.listShares = async (noteId, ownerId) => {
  const result = await pool.query(
    `
    SELECT
      ${PUBLIC_USER_FIELDS},
      s.permission,
      s.created_at AS shared_at
    FROM note_shares s
    JOIN notes n ON n.id = s.note_id
    JOIN users u ON u.id = s.shared_with_user_id
    WHERE s.note_id = $1 AND n.user_id = $2
    ORDER BY s.created_at
    `,
    [noteId, ownerId]
  );

  return result.rows;
};

// People the owner can pick in the share dialog.
// Empty query -> accepted connections only.
// With a query -> username/name prefix search (connections first),
// restricted to connections if SHARE_REQUIRES_CONNECTION is on.
exports.searchShareTargets = async (userId, query = "") => {
  const q = String(query).trim().replace(/[\\%_]/g, "\\$&");

  const result = await pool.query(
    `
    SELECT
      ${PUBLIC_USER_FIELDS},
      EXISTS (
        SELECT 1 FROM user_connections c
        WHERE c.status = 'accepted'
          AND (
            (c.user_id = $1 AND c.connected_user_id = u.id)
            OR (c.user_id = u.id AND c.connected_user_id = $1)
          )
      ) AS is_connection
    FROM users u
    WHERE u.id <> $1
      AND ($2 = '' OR u.username ILIKE $2 || '%' OR u.name ILIKE $2 || '%')
    ORDER BY is_connection DESC, u.name
    LIMIT 20
    `,
    [userId, q]
  );

  return result.rows.filter(
    (row) => row.is_connection || (q !== "" && !REQUIRE_CONNECTION)
  );
};

// Owner removes someone's access
exports.removeShare = async (noteId, ownerId, sharedWithUserId) => {
  const result = await pool.query(
    `
    DELETE FROM note_shares s
    USING notes n
    WHERE s.note_id = $1
      AND s.shared_with_user_id = $3
      AND n.id = s.note_id
      AND n.user_id = $2
    RETURNING s.shared_with_user_id
    `,
    [noteId, ownerId, sharedWithUserId]
  );

  return result.rows[0];
};

// Recipient removes a note from their own "shared with me" list
exports.leaveShare = async (noteId, userId) => {
  const result = await pool.query(
    `
    DELETE FROM note_shares
    WHERE note_id = $1 AND shared_with_user_id = $2
    RETURNING note_id
    `,
    [noteId, userId]
  );

  return result.rows[0];
};

/* ---------- public link (WhatsApp, Telegram, email, copy link...) ---------- */

const newToken = () => crypto.randomBytes(24).toString("base64url");

// Idempotent: keeps the existing token if the link is already enabled
exports.enableLink = async (noteId, ownerId) => {
  const result = await pool.query(
    `
    UPDATE notes
    SET share_token = COALESCE(share_token, $1)
    WHERE id = $2 AND user_id = $3
    RETURNING share_token
    `,
    [newToken(), noteId, ownerId]
  );

  return result.rows[0]?.share_token;
};

exports.disableLink = async (noteId, ownerId) => {
  const result = await pool.query(
    `
    UPDATE notes
    SET share_token = NULL
    WHERE id = $1 AND user_id = $2
    RETURNING id
    `,
    [noteId, ownerId]
  );

  return result.rows[0];
};

// Issues a fresh token, which invalidates the old link
exports.regenerateLink = async (noteId, ownerId) => {
  const result = await pool.query(
    `
    UPDATE notes
    SET share_token = $1
    WHERE id = $2 AND user_id = $3
    RETURNING share_token
    `,
    [newToken(), noteId, ownerId]
  );

  return result.rows[0]?.share_token;
};