const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const { upload } = require("../middleware/noteUpload");
const { MAX_FILES } = require("../models/NoteFile");
const controller = require("../controllers/noteFile");

const router = express.Router();

router.use(verifyToken);

router.get("/files/:fileId", controller.getFile);
router.delete("/files/:fileId", controller.removeFile);
router.get("/:id/files", controller.getNoteFiles);
router.post("/:id/files", upload.array("files", MAX_FILES), controller.addFiles);

module.exports = router;