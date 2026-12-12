const pool = require("../pool");
const NoteEdge = require("./NoteEdge");

const MAX_TITLES = 50;
const WIKI_PATTERN = /\[\[([^\[\]\n]{1,200}?)\]\]/g;

const NEIGHBOR_SQL = `
  SELECT DISTINCT
    CASE WHEN x.src = ANY($1::uuid[]) THEN x.tgt ELSE x.src END AS id
  FROM (
    SELECT source_note_id AS src, target_note_id AS tgt
    FROM note_links
    WHERE user_id = $2
      AND (source_note_id = ANY($1::uuid[]) OR target_note_id = ANY($1::uuid[]))
    UNION ALL
    SELECT source_note_id, target_note_id
    FROM note_edges
    WHERE user_id = $2
      AND (source_note_id = ANY($1::uuid[]) OR target_note_id = ANY($1::uuid[]))
  ) x
`;

const EXCLUDED_SQL = `
  SELECT target_note_id AS id FROM note_links
  WHERE source_note_id = $1 AND user_id = $2
  UNION
  SELECT source_note_id FROM note_links
  WHERE target_note_id = $1 AND user_id = $2
  UNION
  SELECT CASE WHEN note_a = $1 THEN note_b ELSE note_a END
  FROM note_link_rejections
  WHERE user_id = $2 AND (note_a = $1 OR note_b = $1)
`;

const extractTitles = (text) => {
  if (typeof text !== "string" || !text) return [];

  const titles = new Set();

  for (const match of text.matchAll(WIKI_PATTERN)) {
    const title = match[1].split("|")[0].trim().toLowerCase();

    if (title) titles.add(title);
    if (titles.size >= MAX_TITLES) break;
  }

  return [...titles];
};

exports.extractTitles = extractTitles;

exports.ownsNote = async (noteId, userId) => {
  const result = await pool.query(
    `SELECT 1 FROM notes WHERE id = $1 AND user_id = $2`,
    [noteId, userId]
  );

  return result.rowCount > 0;
};

exports.syncWikiLinks = async (noteId, userId, text) => {
  const titles = extractTitles(text);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `
      DELETE FROM note_links
      WHERE source_note_id = $1 AND user_id = $2 AND origin = 'wiki'
      `,
      [noteId, userId]
    );

    if (titles.length > 0) {
      await client.query(
        `
        INSERT INTO note_links (user_id, source_note_id, target_note_id, origin)
        SELECT $2::uuid, $1::uuid, t.id, 'wiki'
        FROM (
          SELECT DISTINCT ON (lower(title)) id
          FROM notes
          WHERE user_id = $2::uuid
            AND id <> $1::uuid
            AND lower(title) = ANY($3::text[])
          ORDER BY lower(title), created_at
        ) t
        WHERE EXISTS (
          SELECT 1 FROM notes WHERE id = $1::uuid AND user_id = $2::uuid
        )
        ON CONFLICT (source_note_id, target_note_id) DO NOTHING
        `,
        [noteId, userId, titles]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

exports.refreshIncoming = async (noteId, userId, title) => {
  const escaped = String(title).replace(/[\\%_]/g, "\\$&");

  const result = await pool.query(
    `
    SELECT id, description
    FROM notes
    WHERE user_id = $1
      AND id <> $2
      AND (
        description ILIKE $3
        OR id IN (
          SELECT source_note_id FROM note_links
          WHERE target_note_id = $2 AND origin = 'wiki'
        )
      )
    `,
    [userId, noteId, `%[[${escaped}%`]
  );

  for (const row of result.rows) {
    await exports.syncWikiLinks(row.id, userId, row.description);
  }
};

exports.syncNote = async (note, userId) => {
  try {
    await exports.syncWikiLinks(note.id, userId, note.description);
    await exports.refreshIncoming(note.id, userId, note.title);
  } catch (err) {
    console.error("Link sync failed:", err);
  }
};

exports.getLinks = async (noteId, userId) => {
  const [outgoing, backlinks] = await Promise.all([
    pool.query(
      `
      SELECT l.id, l.origin, l.created_at, n.id AS note_id, n.title
      FROM note_links l
      JOIN notes n ON n.id = l.target_note_id
      WHERE l.source_note_id = $1 AND l.user_id = $2
      ORDER BY l.created_at
      `,
      [noteId, userId]
    ),
    pool.query(
      `
      SELECT l.id, l.origin, l.created_at, n.id AS note_id, n.title
      FROM note_links l
      JOIN notes n ON n.id = l.source_note_id
      WHERE l.target_note_id = $1 AND l.user_id = $2
      ORDER BY l.created_at
      `,
      [noteId, userId]
    ),
  ]);

  return { outgoing: outgoing.rows, backlinks: backlinks.rows };
};

exports.addLink = async (noteId, targetId, userId) => {
  const result = await pool.query(
    `
    INSERT INTO note_links (user_id, source_note_id, target_note_id, origin)
    SELECT $3::uuid, s.id, t.id, 'manual'
    FROM notes s
    JOIN notes t ON t.user_id = s.user_id
    WHERE s.id = $1::uuid
      AND t.id = $2::uuid
      AND s.user_id = $3::uuid
      AND s.id <> t.id
    ON CONFLICT (source_note_id, target_note_id)
    DO UPDATE SET origin = 'manual'
    RETURNING id, source_note_id, target_note_id, origin, created_at
    `,
    [noteId, targetId, userId]
  );

  return result.rows[0];
};

exports.removeLink = async (noteId, targetId, userId) => {
  const existing = await pool.query(
    `
    SELECT origin FROM note_links
    WHERE source_note_id = $1 AND target_note_id = $2 AND user_id = $3
    `,
    [noteId, targetId, userId]
  );

  if (!existing.rows[0]) return undefined;

  if (existing.rows[0].origin === "wiki") {
    throw new Error(
      "This link comes from a [[...]] reference in the note text. Remove it there."
    );
  }

  const result = await pool.query(
    `
    DELETE FROM note_links
    WHERE source_note_id = $1 AND target_note_id = $2 AND user_id = $3
    RETURNING id
    `,
    [noteId, targetId, userId]
  );

  return result.rows[0];
};

exports.getSuggestions = async (noteId, userId, limit = 5, minScore = 0.01) => {
  const [similar, excluded] = await Promise.all([
    NoteEdge.findSimilarNotes(noteId, userId, limit * 4, minScore),
    pool.query(EXCLUDED_SQL, [noteId, userId]),
  ]);

  const skip = new Set(excluded.rows.map((row) => row.id));

  return similar
    .filter((row) => !skip.has(row.target_note_id))
    .slice(0, limit);
};

exports.rejectSuggestion = async (noteId, targetId, userId) => {
  const result = await pool.query(
    `
    INSERT INTO note_link_rejections (user_id, note_a, note_b)
    SELECT $3::uuid, LEAST(s.id, t.id), GREATEST(s.id, t.id)
    FROM notes s
    JOIN notes t ON t.user_id = s.user_id
    WHERE s.id = $1::uuid
      AND t.id = $2::uuid
      AND s.user_id = $3::uuid
      AND s.id <> t.id
    ON CONFLICT (note_a, note_b)
    DO UPDATE SET created_at = now()
    RETURNING note_a, note_b
    `,
    [noteId, targetId, userId]
  );

  return result.rows[0];
};

const loadGraph = async (userId, ids) => {
  if (ids.length === 0) return { nodes: [], edges: [], clusters: [] };

  const [nodes, links, keywords, clusters] = await Promise.all([
    pool.query(
      `
      SELECT id, title, keyword, cluster_id, created_at
      FROM notes
      WHERE user_id = $1 AND id = ANY($2::uuid[])
      `,
      [userId, ids]
    ),
    pool.query(
      `
      SELECT source_note_id AS source, target_note_id AS target, origin
      FROM note_links
      WHERE user_id = $1
        AND source_note_id = ANY($2::uuid[])
        AND target_note_id = ANY($2::uuid[])
      `,
      [userId, ids]
    ),
    pool.query(
      `
      SELECT source_note_id AS source, target_note_id AS target, score, shared_keywords
      FROM note_edges
      WHERE user_id = $1
        AND source_note_id = ANY($2::uuid[])
        AND target_note_id = ANY($2::uuid[])
      `,
      [userId, ids]
    ),
    pool.query(
      `SELECT id, label FROM clusters WHERE user_id = $1 ORDER BY created_at`,
      [userId]
    ),
  ]);

  const edges = [
    ...links.rows.map((row) => ({ ...row, type: "link" })),
    ...keywords.rows.map((row) => ({ ...row, type: "keyword" })),
  ];

  return { nodes: nodes.rows, edges, clusters: clusters.rows };
};

exports.getGraph = async (
  userId,
  { clusterId = null, from = null, to = null, limit = 500 } = {}
) => {
  const result = await pool.query(
    `
    SELECT id
    FROM notes
    WHERE user_id = $1
      AND ($2::uuid IS NULL OR cluster_id = $2::uuid)
      AND ($3::timestamptz IS NULL OR created_at >= $3::timestamptz)
      AND ($4::timestamptz IS NULL OR created_at <= $4::timestamptz)
    ORDER BY created_at DESC
    LIMIT $5
    `,
    [userId, clusterId, from, to, limit]
  );

  return loadGraph(
    userId,
    result.rows.map((row) => row.id)
  );
};

exports.getNeighborhood = async (noteId, userId, depth = 1) => {
  if (!(await exports.ownsNote(noteId, userId))) return undefined;

  const visited = new Set([noteId]);
  let frontier = [noteId];

  for (let i = 0; i < depth && frontier.length > 0; i++) {
    const result = await pool.query(NEIGHBOR_SQL, [frontier, userId]);

    frontier = result.rows
      .map((row) => row.id)
      .filter((id) => !visited.has(id));

    frontier.forEach((id) => visited.add(id));

    if (visited.size > 500) break;
  }

  return loadGraph(userId, [...visited]);
};