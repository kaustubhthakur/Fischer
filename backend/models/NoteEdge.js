const pool = require("../pool");

const EDGE_FIELDS = `
  id,
  source_note_id,
  target_note_id,
  score,
  shared_keywords,
  created_at
`;

// finds the notes most similar to a given note, using full-text matching
// (no embeddings): the note's own keywords become an OR-query against every other note
exports.findSimilarNotes = async (
  noteId,
  userId,
  limit = 5,
  minScore = 0.01
) => {
  const result = await pool.query(
    `
    SELECT
      o.id AS target_note_id,
      o.title,
      ts_rank(
        o.search_vector,
        to_tsquery('english', replace(strip(n.search_vector)::text, ' ', ' | '))
      ) AS score,
      ARRAY(
        SELECT unnest(tsvector_to_array(n.search_vector))
        INTERSECT
        SELECT unnest(tsvector_to_array(o.search_vector))
      ) AS shared_keywords
    FROM notes n
    JOIN notes o
      ON o.user_id = n.user_id
     AND o.id <> n.id
    WHERE n.id = $1
      AND n.user_id = $2
      AND n.search_vector <> ''::tsvector
      AND o.search_vector @@
          to_tsquery('english', replace(strip(n.search_vector)::text, ' ', ' | '))
    ORDER BY score DESC
    LIMIT $3
    `,
    [noteId, userId, limit]
  ).then((r) => r.rows.filter((row) => row.score >= minScore));

  return result;
};

// edges: [{ target_note_id, score, shared_keywords }]
exports.upsertEdges = async (userId, noteId, edges) => {
  if (!edges.length) return [];

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const saved = [];

    for (const edge of edges) {
      // always store the smaller id as source
      const [source, target] =
        noteId < edge.target_note_id
          ? [noteId, edge.target_note_id]
          : [edge.target_note_id, noteId];

      const result = await client.query(
        `
        INSERT INTO note_edges (
          user_id,
          source_note_id,
          target_note_id,
          score,
          shared_keywords
        )
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (source_note_id, target_note_id)
        DO UPDATE SET
          score = EXCLUDED.score,
          shared_keywords = EXCLUDED.shared_keywords
        RETURNING ${EDGE_FIELDS}
        `,
        [userId, source, target, edge.score, edge.shared_keywords || []]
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

// every link of the user, used to draw the map and to run clustering
exports.getUserEdges = async (userId) => {
  const result = await pool.query(
    `
    SELECT ${EDGE_FIELDS}
    FROM note_edges
    WHERE user_id = $1
    ORDER BY score DESC
    `,
    [userId]
  );

  return result.rows;
};

exports.getNoteEdges = async (noteId, userId) => {
  const result = await pool.query(
    `
    SELECT ${EDGE_FIELDS}
    FROM note_edges
    WHERE user_id = $2
      AND (source_note_id = $1 OR target_note_id = $1)
    ORDER BY score DESC
    `,
    [noteId, userId]
  );

  return result.rows;
};

// call before recomputing a note's links (after it was edited)
exports.deleteNoteEdges = async (noteId, userId) => {
  const result = await pool.query(
    `
    DELETE FROM note_edges
    WHERE user_id = $2
      AND (source_note_id = $1 OR target_note_id = $1)
    RETURNING id
    `,
    [noteId, userId]
  );

  return result.rows;
};

exports.resetUserEdges = async (userId) => {
  await pool.query(`DELETE FROM note_edges WHERE user_id = $1`, [userId]);
};