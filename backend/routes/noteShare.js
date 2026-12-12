const express = require("express");
const verifyToken = require("../middlewares/verifyToken");
const controller = require("../controllers/noteShare");

const router = express.Router();

router.use(verifyToken);

router.get("/share-targets", controller.searchShareTargets);

router.get("/:id/shares", controller.listShares);
router.post("/:id/shares", controller.shareWithUser);
router.delete("/:id/shares/:userId", controller.removeShare);
router.delete("/:id/leave", controller.leaveShare);

router.post("/:id/link", controller.enableLink);
router.post("/:id/link/regenerate", controller.regenerateLink);
router.delete("/:id/link", controller.disableLink);

module.exports = router;