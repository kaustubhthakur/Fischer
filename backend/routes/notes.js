const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const { upload } = require("../middleware/noteUpload");
const { MAX_FILES } = require("../models/noteFile.model");
const controller = require("../controllers/note.controller");

const router = express.Router();

router.use(verifyToken);

router.get("/", controller.getUserNotes);
router.get("/search", controller.searchNotes);

router.post("/", upload.array("files", MAX_FILES), controller.createNote);

router.get("/:id", controller.getNote);
router.patch("/:id", controller.updateNote);
router.delete("/:id", controller.deleteNote);

module.exports = router;