
const pool = require("../pool");

const USER_FIELDS = `
  id,
  username,
  name,
  email,
  phone,
  occupation,
  organization,
  avatar AS profile_picture,
  email_verified,
  phone_verified,
  onboarding_completed,
  created_at
`;

exports.createUser = async ({
  username,
  name,
  email,
  password,
  phone = null,
  occupation,
  organization = null,
  profile_picture = null,
}) => {
  const result = await pool.query(
    `
    INSERT INTO users (
      username,
      name,
      email,
      password,
      phone,
      occupation,
      organization,
      avatar,
      email_verified,
      phone_verified,
      onboarding_completed
    )
    VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8,
      FALSE, FALSE, FALSE
    )
    RETURNING ${USER_FIELDS}
    `,
    [
      username,
      name,
      email,
      password,
      phone,
      occupation,
      organization,
      profile_picture,
    ]
  );

  return result.rows[0];
};

exports.findUserByEmail = async (email) => {
  const result = await pool.query(
    `SELECT * FROM users WHERE email = $1`,
    [email]
  );

  return result.rows[0];
};

exports.findUserByPhone = async (phone) => {
  const result = await pool.query(
    `SELECT * FROM users WHERE phone = $1`,
    [phone]
  );

  return result.rows[0];
};

exports.findUserByUsername = async (username) => {
  const result = await pool.query(
    `SELECT * FROM users WHERE username = $1`,
    [username]
  );

  return result.rows[0];
};

exports.findUserById = async (id) => {
  const result = await pool.query(
    `SELECT * FROM users WHERE id = $1`,
    [id]
  );

  return result.rows[0];
};

exports.getUser = async (id) => {
  const result = await pool.query(
    `
    SELECT ${USER_FIELDS}
    FROM users
    WHERE id = $1
    `,
    [id]
  );

  return result.rows[0];
};

exports.getAllUsers = async () => {
  const result = await pool.query(
    `
    SELECT ${USER_FIELDS}
    FROM users
    ORDER BY created_at DESC
    `
  );

  return result.rows;
};

exports.updateUser = async (
  id,
  {
    username,
    name,
    avatar,
    profile_picture,
    phone,
    occupation,
    organization,
  }
) => {
  const result = await pool.query(
    `
    UPDATE users
    SET
      username = COALESCE($1, username),
      name = COALESCE($2, name),
      avatar = COALESCE($3, avatar),
      phone = COALESCE($4, phone),
      occupation = COALESCE($5, occupation),
      organization = COALESCE($6, organization)
    WHERE id = $7
    RETURNING ${USER_FIELDS}
    `,
    [
      username,
      name,
      profile_picture ?? avatar,
      phone,
      occupation,
      organization,
      id,
    ]
  );

  return result.rows[0];
};

exports.verifyEmail = async (userId) => {
  const result = await pool.query(
    `
    UPDATE users
    SET email_verified = TRUE
    WHERE id = $1
    RETURNING ${USER_FIELDS}
    `,
    [userId]
  );

  return result.rows[0];
};

exports.verifyPhone = async (userId) => {
  const result = await pool.query(
    `
    UPDATE users
    SET phone_verified = TRUE
    WHERE id = $1
    RETURNING ${USER_FIELDS}
    `,
    [userId]
  );

  return result.rows[0];
};

exports.completeOnboarding = async (userId) => {
  const result = await pool.query(
    `
    UPDATE users
    SET onboarding_completed = TRUE
    WHERE id = $1
    RETURNING ${USER_FIELDS}
    `,
    [userId]
  );

  return result.rows[0];
};

exports.getUserConnections = async (userId) => {
  const result = await pool.query(
    `
    SELECT
      uc.id AS connection_id,
      uc.status,
      uc.created_at,
      u.id AS user_id,
      u.username,
      u.name,
      u.avatar AS profile_picture,
      u.occupation,
      u.organization
    FROM user_connections uc
    JOIN users u
      ON u.id = uc.connected_user_id
    WHERE uc.user_id = $1
    ORDER BY uc.created_at DESC
    `,
    [userId]
  );

  return result.rows;
};

exports.sendConnectionRequest = async (
  userId,
  connectedUserId
) => {
  const result = await pool.query(
    `
    INSERT INTO user_connections (
      user_id,
      connected_user_id
    )
    VALUES ($1, $2)
    RETURNING *
    `,
    [userId, connectedUserId]
  );

  return result.rows[0];
};

exports.acceptConnectionRequest = async (
  connectionId,
  userId
) => {
  const result = await pool.query(
    `
    UPDATE user_connections
    SET status = 'accepted'
    WHERE id = $1
      AND connected_user_id = $2
      AND status = 'pending'
    RETURNING *
    `,
    [connectionId, userId]
  );

  return result.rows[0];
};

exports.removeConnection = async (
  userId,
  connectedUserId
) => {
  const result = await pool.query(
    `
    DELETE FROM user_connections
    WHERE (
      user_id = $1 AND connected_user_id = $2
    )
    OR (
      user_id = $2 AND connected_user_id = $1
    )
    RETURNING *
    `,
    [userId, connectedUserId]
  );

  return result.rows;
};

exports.saveOtp = async (
  userId,
  otp,
  expiresAt,
  method
) => {
  await pool.query(
    `
    INSERT INTO login_otps (
      user_id,
      otp,
      expires_at,
      method
    )
    VALUES ($1, $2, $3, $4)
    `,
    [userId, otp, expiresAt, method]
  );
};

exports.getLatestOtp = async (userId, method) => {
  const result = await pool.query(
    `
    SELECT *
    FROM login_otps
    WHERE user_id = $1 AND method = $2
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [userId, method]
  );

  return result.rows[0];
};

exports.canResendOtp = async (userId, method) => {
  const result = await pool.query(
    `
    SELECT created_at
    FROM login_otps
    WHERE user_id = $1 AND method = $2
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [userId, method]
  );

  if (!result.rows[0]) return true;

  const elapsedSeconds =
    (Date.now() - new Date(result.rows[0].created_at).getTime()) / 1000;

  return elapsedSeconds >= 90;
};

exports.getResendTime = async (userId, method) => {
  const result = await pool.query(
    `
    SELECT created_at
    FROM login_otps
    WHERE user_id = $1 AND method = $2
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [userId, method]
  );

  if (!result.rows[0]) return 0;

  const elapsedSeconds =
    (Date.now() - new Date(result.rows[0].created_at).getTime()) / 1000;

  return Math.max(0, Math.ceil(90 - elapsedSeconds));
};

exports.deleteOtp = async (userId, method) => {
  await pool.query(
    `
    DELETE FROM login_otps
    WHERE user_id = $1 AND method = $2
    `,
    [userId, method]
  );
};
