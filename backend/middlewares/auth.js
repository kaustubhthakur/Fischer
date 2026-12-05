
const jwt = require("jsonwebtoken");

const verifyToken = (req, res, next) => {
  try {
    const cookieToken = req.cookies?.access_token;
    const authorization = req.headers.authorization;

    let token = cookieToken;

    if (!token && authorization) {
      const parts = authorization.trim().split(/\s+/);

      if (
        parts.length !== 2 ||
        parts[0].toLowerCase() !== "bearer" ||
        !parts[1]
      ) {
        return res.status(401).json({
          error: "Invalid authorization header",
        });
      }

      token = parts[1];
    }

    if (!token) {
      return res.status(401).json({
        error: "You are not logged in",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    req.user = decoded;

    next();
  } catch (err) {
    return res.status(401).json({
      error: "Session expired or invalid token",
    });
  }
};

module.exports = verifyToken;
