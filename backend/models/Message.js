const pool = require("../pool");

// one message can be 1 lakh+ lines (keep in sync with chat.sql)
const MAX_MESSAGE_LENGTH = 10000000;
// message lists only carry the first part of a long message; the rest is read with getMessageChunk
const PREVIEW_LENGTH = 2000;

exports.MAX_MESSAGE_LENGTH = MAX_MESSAGE_LENGTH;
exports.PREVIEW_LENGTH = PREVIEW_LENGTH;

const clean = (body) => {
  if (typeof body !== "string" || !body.trim()) {
    throw new Error("Message cannot be empty");
  }

  if (body.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`Message can be at most ${MAX_MESSAGE_LENGTH} characters`);
  }

  return body.trim();
};

// inserts only if the sender is one of the two people AND they are still connected,
// and bumps the conversation. After a connection is removed the old messages stay
// readable, but nobody can send new ones.
// returns recipient_id so the caller can push the message to the other person live.
exports.sendMessage = async (conversationId, senderId, body) => {
  body = clean(body);

  const result = await pool.query(
    `
    WITH inserted AS (
      INSERT INTO messages (conversation_id, sender_id, body)
      SELECT c.id, $2::uuid, $3::text
      FROM conversations c
      WHERE c.id = $1::uuid
        AND (c.user_a = $2::uuid OR c.user_b = $2::uuid)
        AND EXISTS (
          SELECT 1
          FROM user_connections uc
          WHERE uc.status = 'accepted'
            AND (
              (uc.user_id = c.user_a AND uc.connected_user_id = c.user_b)
              OR (uc.user_id = c.user_b AND uc.connected_user_id = c.user_a)
            )
        )
      RETURNING
        id,
        conversation_id,
        sender_id,
        left(body, ${PREVIEW_LENGTH}) AS body,
        body_length,
        (body_length > ${PREVIEW_LENGTH}) AS is_truncated,
        created_at,
        edited_at,
        deleted_at
    ),
    bumped AS (
      UPDATE conversations
      SET last_message_at = now()
      WHERE id = $1::uuid AND EXISTS (SELECT 1 FROM inserted)
    )
    SELECT
      i.*,
      CASE WHEN c.user_a = $2::uuid THEN c.user_b ELSE c.user_a END AS recipient_id
    FROM inserted i
    JOIN conversations c ON c.id = i.conversation_id
    `,
    [conversationId, senderId, body]
  );

  return result.rows[0]; // undefined if not in this conversation, or no longer connected
};

// cursor paging (never OFFSET): pass the previous result's next_cursor as `before`
// stays equally fast on page 1 and on message 100,000
exports.getMessages = async (
  conversationId,
  userId,
  { before = null, limit = 50 } = {}
) => {
  limit = Math.min(Math.max(+limit || 50, 1), 100);

  const result = await pool.query(
    `
    SELECT
      m.id,
      m.conversation_id,
      m.sender_id,
      CASE WHEN m.deleted_at IS NULL THEN left(m.body, ${PREVIEW_LENGTH}) END AS body,
      m.body_length,
      (m.body_length > ${PREVIEW_LENGTH}) AS is_truncated,
      m.created_at,
      m.edited_at,
      m.deleted_at
    FROM messages m
    WHERE m.conversation_id = $1
      AND ($3::bigint IS NULL OR m.id < $3::bigint)
      AND EXISTS (
        SELECT 1 FROM conversations
        WHERE id = $1 AND (user_a = $2 OR user_b = $2)
      )
    ORDER BY m.id DESC
    LIMIT $4
    `,
    [conversationId, userId, before, limit]
  );

  const messages = result.rows; // newest first, the client reverses for display

  return {
    messages,
    next_cursor:
      messages.length === limit ? messages[messages.length - 1].id : null,
  };
};

exports.editMessage = async (messageId, userId, body) => {
  body = clean(body);

  const result = await pool.query(
    `
    UPDATE messages
    SET body = $1, edited_at = now()
    WHERE id = $2 AND sender_id = $3 AND deleted_at IS NULL
    RETURNING
      id,
      conversation_id,
      sender_id,
      left(body, ${PREVIEW_LENGTH}) AS body,
      body_length,
      (body_length > ${PREVIEW_LENGTH}) AS is_truncated,
      created_at,
      edited_at
    `,
    [body, messageId, userId]
  );

  return result.rows[0];
};

// soft delete: the row stays (keeps ordering), the text is wiped
exports.deleteMessage = async (messageId, userId) => {
  const result = await pool.query(
    `
    UPDATE messages
    SET body = '[deleted]', deleted_at = now()
    WHERE id = $1 AND sender_id = $2 AND deleted_at IS NULL
    RETURNING id, conversation_id
    `,
    [messageId, userId]
  );

  return result.rows[0];
};

// reads a long message in pieces: start is 0-based, length in characters
exports.getMessageChunk = async (messageId, userId, start = 0, length = 100000) => {
  start = Math.max(+start || 0, 0);
  length = Math.min(Math.max(+length || 100000, 1), 500000);

  const result = await pool.query(
    `
    SELECT
      substr(m.body, $3::int + 1, $4::int) AS text,
      m.body_length AS total_length
    FROM messages m
    WHERE m.id = $1
      AND m.deleted_at IS NULL
      AND EXISTS (
        SELECT 1 FROM conversations
        WHERE id = m.conversation_id AND (user_a = $2 OR user_b = $2)
      )
    `,
    [messageId, userId, start, length]
  );

  const row = result.rows[0];
  if (!row) return undefined;

  const end = start + row.text.length;

  return {
    text: row.text,
    start,
    end,
    total_length: row.total_length,
    next_start: end < row.total_length ? end : null,
  };
};