const express = require("express");
const verifyToken = require("../middlewares/auth");
const controller = require("../controllers/noteLink");

const router = express.Router();

router.use(verifyToken);

router.get("/graph", controller.getGraph);

router.get("/:id/neighborhood", controller.getNeighborhood);

router.get("/:id/links", controller.getLinks);
router.post("/:id/links", controller.addLink);
router.delete("/:id/links/:targetId", controller.removeLink);

router.get("/:id/suggestions", controller.getSuggestions);
router.post("/:id/suggestions/:targetId/accept", controller.acceptSuggestion);
router.post("/:id/suggestions/:targetId/reject", controller.rejectSuggestion);

module.exports = router;