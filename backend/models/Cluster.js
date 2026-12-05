const pool = require("../pool");

// each cluster comes with its notes; only id + title are needed for the map bubbles
const CLUSTER_QUERY = `
  SELECT
    c.id,
    c.user_id,
    c.label,
    c.created_at,
    COALESCE(
      json_agg(
        json_build_object('id', n.id, 'title', n.title)
        ORDER BY n.created_at
      ) FILTER (WHERE n.id IS NOT NULL),
      '[]'
    ) AS notes
  FROM clusters c
  LEFT JOIN notes n ON n.cluster_id = c.id
`;

exports.createCluster = async (userId, label = null) => {
  const result = await pool.query(
    `
    INSERT INTO clusters (user_id, label)
    VALUES ($1, $2)
    RETURNING id, user_id, label, created_at
    `,
    [userId, label]
  );

  return result.rows[0];
};

exports.getCluster = async (id, userId) => {
  const result = await pool.query(
    `
    ${CLUSTER_QUERY}
    WHERE c.id = $1 AND c.user_id = $2
    GROUP BY c.id
    `,
    [id, userId]
  );

  return result.rows[0];
};

exports.getUserClusters = async (userId) => {
  const result = await pool.query(
    `
    ${CLUSTER_QUERY}
    WHERE c.user_id = $1
    GROUP BY c.id
    ORDER BY c.created_at
    `,
    [userId]
  );

  return result.rows;
};

// notes that are not in any cluster yet (shown as grey bubbles)
exports.getUnclusteredNotes = async (userId) => {
  const result = await pool.query(
    `
    SELECT id, title
    FROM notes
    WHERE user_id = $1 AND cluster_id IS NULL
    ORDER BY created_at
    `,
    [userId]
  );

  return result.rows;
};

exports.updateClusterLabel = async (id, userId, label) => {
  const result = await pool.query(
    `
    UPDATE clusters
    SET label = $1
    WHERE id = $2 AND user_id = $3
    RETURNING id, user_id, label, created_at
    `,
    [label, id, userId]
  );

  return result.rows[0];
};

// moves notes into a cluster (pass clusterId = null to remove them from any cluster)
exports.assignNotes = async (clusterId, userId, noteIds) => {
  const result = await pool.query(
    `
    UPDATE notes
    SET cluster_id = $1
    WHERE user_id = $2 AND id = ANY($3::uuid[])
    RETURNING id
    `,
    [clusterId, userId, noteIds]
  );

  return result.rows;
};

exports.deleteEmptyClusters = async (userId) => {
  const result = await pool.query(
    `
    DELETE FROM clusters c
    WHERE c.user_id = $1
      AND NOT EXISTS (SELECT 1 FROM notes n WHERE n.cluster_id = c.id)
    RETURNING id
    `,
    [userId]
  );

  return result.rows;
};

// notes in a deleted cluster get cluster_id = NULL (ON DELETE SET NULL)
exports.deleteCluster = async (id, userId) => {
  const result = await pool.query(
    `DELETE FROM clusters WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId]
  );

  return result.rows[0];
};

// wipes all of a user's clusters before the worker rebuilds them
exports.resetUserClusters = async (userId) => {
  await pool.query(`DELETE FROM clusters WHERE user_id = $1`, [userId]);
};