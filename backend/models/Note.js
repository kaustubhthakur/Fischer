const pool = require("../pool");
const { MAX_FILES } = require("./noteFile.model");

const MAX_LINKS = 10;

const NOTE_QUERY = `
  SELECT
    n.id,
    n.user_id,
    n.title,
    n.keyword,
    n.description,
    n.links,
    n.cluster_id,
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

const cleanLinks = (links) => {
  if (links == null) return null;

  const cleaned = [];

  for (const raw of links) {
    const value = String(raw).trim();
    if (!value) continue;

    let url;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`Invalid link: ${value}`);
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error(`Only http(s) links are allowed: ${value}`);
    }

    if (!cleaned.includes(url.href)) cleaned.push(url.href);
  }

  if (cleaned.length > MAX_LINKS) {
    throw new Error(`A note can have at most ${MAX_LINKS} links`);
  }

  return cleaned;
};

const requireText = (value, name) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${name} is required`);
  }

  return value.trim();
};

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

exports.MAX_LINKS = MAX_LINKS;

exports.createNote = async ({
  user_id,
  title,
  keyword,
  description = "",
  links = [],
  files = [],
}) => {
  title = requireText(title, "title");
  keyword = requireText(keyword, "keyword");
  links = cleanLinks(links);

  if (files.length > MAX_FILES) {
    throw new Error(`A note can have at most ${MAX_FILES} files`);
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `
      INSERT INTO notes (user_id, title, keyword, description, links)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
      `,
      [user_id, title, keyword, description, links]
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

exports.updateNote = async (
  id,
  userId,
  { title, keyword, description, links }
) => {
  if (title !== undefined) title = requireText(title, "title");
  if (keyword !== undefined) keyword = requireText(keyword, "keyword");

  const result = await pool.query(
    `
    UPDATE notes
    SET
      title = COALESCE($1, title),
      keyword = COALESCE($2, keyword),
      description = COALESCE($3, description),
      links = COALESCE($4::text[], links),
      updated_at = now()
    WHERE id = $5 AND user_id = $6
    RETURNING id
    `,
    [
      title ?? null,
      keyword ?? null,
      description ?? null,
      cleanLinks(links),
      id,
      userId,
    ]
  );

  if (!result.rows[0]) return undefined;

  return exports.getNote(id, userId);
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