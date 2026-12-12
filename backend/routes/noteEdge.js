const express = require("express");
const verifyToken = require("../middlewares/verifyToken");
const controller = require("../controllers/noteEdge.controller");

const router = express.Router();

router.use(verifyToken);

router.get("/edges", controller.getUserEdges);
router.delete("/edges", controller.resetUserEdges);

router.get("/:id/edges", controller.getNoteEdges);
router.post("/:id/edges", controller.rebuildNoteEdges);
router.delete("/:id/edges", controller.deleteNoteEdges);

router.get("/:id/similar", controller.findSimilarNotes);

module.exports = router;