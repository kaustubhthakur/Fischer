
const express = require("express");

const router = express.Router();

const verifyToken = require("../middlewares/auth");
const {
  upload,
  uploadToCloudinary,
} = require("../middlewares/upload");

const User = require("../models/User");

const {
  getUser,
  getAllUsers,
  updateUser,
} = require("../controllers/users");

router.get("/", verifyToken, getAllUsers);

router.get("/:id", verifyToken, getUser);

router.patch("/:id", verifyToken, updateUser);

router.put(
  "/:id/profile-picture",
  verifyToken,
  (req, res, next) => {
    upload.single("profile_picture")(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          error: err.message || "Upload failed",
        });
      }

      next();
    });
  },
  async (req, res) => {
    try {
      const { id } = req.params;

      if (String(req.user.id) !== String(id)) {
        return res.status(403).json({
          error: "You are not authorized to update this profile picture",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          error: "No profile picture was uploaded",
        });
      }

      const result = await uploadToCloudinary(
        req.file.buffer,
        "my-app/profile-pictures"
      );

      const profilePictureUrl = result.secure_url;

      const user = await User.updateUser(id, {
        profile_picture: profilePictureUrl,
      });

      if (!user) {
        return res.status(404).json({
          error: "User not found",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Profile picture uploaded successfully",
        user,
      });
    } catch (err) {
      console.error("Upload profile picture error:", err);

      return res.status(500).json({
        error: "Failed to upload profile picture",
      });
    }
  }
);

module.exports = router;
