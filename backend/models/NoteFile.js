const pool = require("../pool");

const MAX_FILES = 5;
exports.MAX_FILES = MAX_FILES;

const FILE_FIELDS = `
  id,
  note_id,
  url,
  public_id,
  file_name,
  mime_type,
  size_bytes,
  created_at
`;

const ownsNote = async (noteId, userId) => {
  const result = await pool.query(
    `SELECT 1 FROM notes WHERE id = $1 AND user_id = $2`,
    [noteId, userId]
  );

  return result.rowCount > 0;
};

exports.countNoteFiles = async (noteId) => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count FROM note_files WHERE note_id = $1`,
    [noteId]
  );

  return result.rows[0].count;
};

exports.getNoteFiles = async (noteId, userId) => {
  const result = await pool.query(
    `
    SELECT f.id, f.note_id, f.url, f.public_id, f.file_name, f.mime_type, f.size_bytes, f.created_at
    FROM note_files f
    JOIN notes n ON n.id = f.note_id
    WHERE f.note_id = $1 AND n.user_id = $2
    ORDER BY f.created_at
    `,
    [noteId, userId]
  );

  return result.rows;
};

exports.getFile = async (fileId, userId) => {
  const result = await pool.query(
    `
    SELECT f.*
    FROM note_files f
    JOIN notes n ON n.id = f.note_id
    WHERE f.id = $1 AND n.user_id = $2
    `,
    [fileId, userId]
  );

  return result.rows[0];
};

exports.addFiles = async (noteId, userId, files) => {
  if (!(await ownsNote(noteId, userId))) return undefined;

  const existing = await exports.countNoteFiles(noteId);

  if (existing + files.length > MAX_FILES) {
    throw new Error(`A note can have at most ${MAX_FILES} files`);
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const saved = [];

    for (const file of files) {
      const result = await client.query(
        `
        INSERT INTO note_files (
          note_id,
          url,
          public_id,
          file_name,
          mime_type,
          size_bytes
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING ${FILE_FIELDS}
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

      saved.push(result.rows[0]);
    }

    await client.query("COMMIT");

    return saved;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

exports.removeFile = async (fileId, userId) => {
  const result = await pool.query(
    `
    DELETE FROM note_files f
    USING notes n
    WHERE f.id = $1
      AND n.id = f.note_id
      AND n.user_id = $2
    RETURNING f.*
    `,
    [fileId, userId]
  );

  return result.rows[0];
};