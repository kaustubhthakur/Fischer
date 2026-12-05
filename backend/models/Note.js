const pool = require("../pool");

const MAX_FILES = 5;
exports.MAX_FILES = MAX_FILES;

const NOTE_QUERY = `
  SELECT
    n.id,
    n.user_id,
    n.title,
    n.description,
    n.created_at,
    n.updated_at,
    COALESCE(
      json_agg(
        json_build_object(
          'id', f.id,
          'url', f.url,
          'public_id', f.public_id,
          'file_name', f.file_name,
          'mime_type', f.mime_type,
          'size_bytes', f.size_bytes
        )
        ORDER BY f.created_at
      ) FILTER (WHERE f.id IS NOT NULL),
      '[]'
    ) AS files
  FROM notes n
  LEFT JOIN note_files f ON f.note_id = n.id
`;

const insertFile = (client, noteId, file) =>
  client.query(
    `
    INSERT INTO note_files (
      note_id, url, public_id, file_name, mime_type, size_bytes
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [
      noteId,
      file.url,
      file.public_id,
      file.file_name || null,
      file.mime_type || null,
      file.size_bytes || null,
    ]
  );

exports.createNote = async ({
  user_id,
  title,
  description = "",
  files = [],
}) => {
  if (files.length > MAX_FILES) {
    throw new Error(`A note can have at most ${MAX_FILES} files`);
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `
      INSERT INTO notes (user_id, title, description)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [user_id, title, description]
    );

    const noteId = result.rows[0].id;

    for (const file of files) {
      await insertFile(client, noteId, file);
    }

    await client.query("COMMIT");

    return exports.getNote(noteId, user_id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

exports.getNote = async (id, userId) => {
  const result = await pool.query(
    `
    ${NOTE_QUERY}
    WHERE n.id = $1 AND n.user_id = $2
    GROUP BY n.id
    `,
    [id, userId]
  );

  return result.rows[0];
};

exports.getUserNotes = async (userId, limit = 20, offset = 0) => {
  const result = await pool.query(
    `
    ${NOTE_QUERY}
    WHERE n.user_id = $1
    GROUP BY n.id
    ORDER BY n.created_at DESC
    LIMIT $2 OFFSET $3
    `,
    [userId, limit, offset]
  );

  return result.rows;
};

exports.searchNotes = async (userId, query, limit = 20, offset = 0) => {
  const result = await pool.query(
    `
    ${NOTE_QUERY}
    WHERE n.user_id = $1
      AND n.search_vector @@ websearch_to_tsquery('english', $2)
    GROUP BY n.id
    ORDER BY ts_rank(n.search_vector, websearch_to_tsquery('english', $2)) DESC
    LIMIT $3 OFFSET $4
    `,
    [userId, query, limit, offset]
  );

  return result.rows;
};

exports.updateNote = async (id, userId, { title, description }) => {
  const result = await pool.query(
    `
    UPDATE notes
    SET
      title = COALESCE($1, title),
      description = COALESCE($2, description),
      updated_at = now()
    WHERE id = $3 AND user_id = $4
    RETURNING id
    `,
    [title, description, id, userId]
  );

  if (!result.rows[0]) return undefined;

  return exports.getNote(id, userId);
};

exports.addNoteFiles = async (id, userId, files) => {
  const note = await exports.getNote(id, userId);
  if (!note) return undefined;

  if (note.files.length + files.length > MAX_FILES) {
    throw new Error(`A note can have at most ${MAX_FILES} files`);
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    for (const file of files) {
      await insertFile(client, id, file);
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return exports.getNote(id, userId);
};

exports.removeNoteFile = async (noteId, fileId, userId) => {
  const result = await pool.query(
    `
    DELETE FROM note_files f
    USING notes n
    WHERE f.id = $1
      AND f.note_id = $2
      AND n.id = f.note_id
      AND n.user_id = $3
    RETURNING f.*
    `,
    [fileId, noteId, userId]
  );

  return result.rows[0];
};

exports.deleteNote = async (id, userId) => {
  const note = await exports.getNote(id, userId);
  if (!note) return undefined;

  await pool.query(
    `DELETE FROM notes WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );

  return note.files;
};