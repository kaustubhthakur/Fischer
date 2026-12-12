const express = require("express");
const verifyToken = require("../middlewares/verifyToken");
const controller = require("../controllers/cluster.controller");

const router = express.Router();

router.use(verifyToken);

router.get("/", controller.getUserClusters);
router.post("/", controller.createCluster);
router.delete("/", controller.resetUserClusters);

router.get("/unclustered", controller.getUnclusteredNotes);
router.delete("/empty", controller.deleteEmptyClusters);

router.get("/:id", controller.getCluster);
router.patch("/:id", controller.updateClusterLabel);
router.delete("/:id", controller.deleteCluster);

router.post("/:id/notes", controller.assignNotes);

module.exports = router;