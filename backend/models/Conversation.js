const pool = require("../pool");

// chat is only allowed between accepted connections (friends).
// one user_connections row per pair, so the pair is checked in both directions
exports.areConnected = async (userId, otherUserId) => {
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
    [userId, otherUserId]
  );

  return result.rowCount > 0;
};

// "is this user one of the two people in the conversation?"
exports.isParticipant = async (conversationId, userId) => {
  const result = await pool.query(
    `
    SELECT 1
    FROM conversations
    WHERE id = $1 AND (user_a = $2 OR user_b = $2)
    `,
    [conversationId, userId]
  );

  return result.rowCount > 0;
};

// finds the 1-to-1 chat between two users, or creates it (same row for A-B and B-A)
exports.getOrCreateConversation = async (userId, otherUserId) => {
  if (userId === otherUserId) {
    throw new Error("Cannot start a chat with yourself");
  }

  if (!(await exports.areConnected(userId, otherUserId))) {
    throw new Error("You can only chat with your connections");
  }

  const created = await pool.query(
    `
    INSERT INTO conversations (user_a, user_b)
    VALUES (LEAST($1::uuid, $2::uuid), GREATEST($1::uuid, $2::uuid))
    ON CONFLICT (user_a, user_b) DO NOTHING
    RETURNING id, created_at
    `,
    [userId, otherUserId]
  );

  if (created.rows[0]) return created.rows[0];

  const existing = await pool.query(
    `
    SELECT id, created_at
    FROM conversations
    WHERE user_a = LEAST($1::uuid, $2::uuid)
      AND user_b = GREATEST($1::uuid, $2::uuid)
    `,
    [userId, otherUserId]
  );

  return existing.rows[0];
};

// chat list: the other person, last message preview, unread count (capped at 100)
exports.getUserConversations = async (userId) => {
  const result = await pool.query(
    `
    SELECT
      c.id,
      c.last_message_at,
      json_build_object(
        'id', u.id,
        'username', u.username,
        'name', u.name,
        'profile_picture', u.avatar
      ) AS other_user,
      lm.id AS last_message_id,
      CASE WHEN lm.deleted_at IS NULL THEN lm.body END AS last_message,
      lm.sender_id AS last_sender_id,
      unread.count AS unread_count,
      EXISTS (
        SELECT 1
        FROM user_connections uc
        WHERE uc.status = 'accepted'
          AND (
            (uc.user_id = c.user_a AND uc.connected_user_id = c.user_b)
            OR (uc.user_id = c.user_b AND uc.connected_user_id = c.user_a)
          )
      ) AS is_connected
    FROM conversations c
    JOIN users u
      ON u.id = CASE WHEN c.user_a = $1 THEN c.user_b ELSE c.user_a END
    LEFT JOIN LATERAL (
      SELECT id, left(body, 200) AS body, sender_id, deleted_at
      FROM messages
      WHERE conversation_id = c.id
      ORDER BY id DESC
      LIMIT 1
    ) lm ON TRUE
    LEFT JOIN LATERAL (
      SELECT COUNT(*)::int AS count
      FROM (
        SELECT 1
        FROM messages
        WHERE conversation_id = c.id
          AND sender_id <> $1
          AND id > CASE WHEN c.user_a = $1 THEN c.last_read_a ELSE c.last_read_b END
        LIMIT 100
      ) capped
    ) unread ON TRUE
    WHERE c.user_a = $1 OR c.user_b = $1
    ORDER BY c.last_message_at DESC NULLS LAST, c.created_at DESC
    `,
    [userId]
  );

  return result.rows;
};

exports.markRead = async (conversationId, userId, messageId) => {
  const result = await pool.query(
    `
    UPDATE conversations
    SET
      last_read_a = CASE WHEN user_a = $2 THEN GREATEST(last_read_a, $3) ELSE last_read_a END,
      last_read_b = CASE WHEN user_b = $2 THEN GREATEST(last_read_b, $3) ELSE last_read_b END
    WHERE id = $1 AND (user_a = $2 OR user_b = $2)
    RETURNING id
    `,
    [conversationId, userId, messageId]
  );

  return result.rows[0];
};