
const User = require("../models/User");

const getUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (String(req.user.id) !== String(id)) {
      return res.status(403).json({
        error: "You are not authorized to access this user",
      });
    }

    const user = await User.getUser(id);

    if (!user) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (err) {
    console.error("Get user error:", err);

    return res.status(500).json({
      error: "Failed to get user",
    });
  }
};

const getAllUsers = async (req, res) => {
  try {
    const users = await User.getAllUsers();

    return res.status(200).json({
      success: true,
      users,
    });
  } catch (err) {
    console.error("Get all users error:", err);

    return res.status(500).json({
      error: "Failed to get users",
    });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (String(req.user.id) !== String(id)) {
      return res.status(403).json({
        error: "You are not authorized to update this user",
      });
    }

    const {
      username,
      name,
      profile_picture,
      phone,
      occupation,
      organization,
    } = req.body;

    if (
      username !== undefined &&
      (typeof username !== "string" || !username.trim())
    ) {
      return res.status(400).json({
        error: "Username cannot be empty",
      });
    }

    if (
      name !== undefined &&
      (typeof name !== "string" || !name.trim())
    ) {
      return res.status(400).json({
        error: "Name cannot be empty",
      });
    }

    if (
      occupation !== undefined &&
      (typeof occupation !== "string" || !occupation.trim())
    ) {
      return res.status(400).json({
        error: "Occupation cannot be empty",
      });
    }

    if (
      organization !== undefined &&
      organization !== null &&
      typeof organization !== "string"
    ) {
      return res.status(400).json({
        error: "Invalid organization",
      });
    }

    if (
      profile_picture !== undefined &&
      profile_picture !== null &&
      typeof profile_picture !== "string"
    ) {
      return res.status(400).json({
        error: "Invalid profile picture",
      });
    }

    if (
      phone !== undefined &&
      phone !== null &&
      (typeof phone !== "string" || !phone.trim())
    ) {
      return res.status(400).json({
        error: "Invalid phone number",
      });
    }

    const existingUser = await User.findUserById(id);

    if (!existingUser) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    if (
      username !== undefined &&
      username.trim() !== existingUser.username
    ) {
      const existingUsername =
        await User.findUserByUsername(username.trim());

      if (existingUsername) {
        return res.status(400).json({
          error: "Username already taken",
        });
      }
    }

    if (
      phone !== undefined &&
      phone !== null &&
      phone.trim() !== existingUser.phone
    ) {
      const existingPhone =
        await User.findUserByPhone(phone.trim());

      if (existingPhone) {
        return res.status(400).json({
          error: "Phone number already exists",
        });
      }
    }

    const user = await User.updateUser(id, {
      username:
        username !== undefined
          ? username.trim()
          : undefined,
      name:
        name !== undefined
          ? name.trim()
          : undefined,
      profile_picture,
      phone:
        phone !== undefined
          ? phone?.trim() || null
          : undefined,
      occupation:
        occupation !== undefined
          ? occupation.trim()
          : undefined,
      organization:
        organization !== undefined
          ? organization?.trim() || null
          : undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user,
    });
  } catch (err) {
    console.error("Update user error:", err);

    return res.status(500).json({
      error: "Failed to update profile",
    });
  }
};

module.exports = {
  getUser,
  getAllUsers,
  updateUser,
};
