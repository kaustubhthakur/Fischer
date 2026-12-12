const multer = require("multer");
const streamifier = require("streamifier");
const cloudinary = require("../config/cloudinary");
const { MAX_FILES } = require("../models/noteFile.model");

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

const clientError = (message) => {
  const err = new Error(message);
  err.status = 400;
  return err;
};


const resourceTypeFor = (mimeType) =>
  mimeType && mimeType.startsWith("image/") ? "image" : "raw";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      return cb(clientError("Only JPEG, PNG, WebP images and PDFs are allowed"));
    }
    cb(null, true);
  },
});

const uploadBuffer = (file, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: resourceTypeFor(file.mimetype) },
      (error, result) => (error ? reject(error) : resolve(result))
    );

    streamifier.createReadStream(file.buffer).pipe(stream);
  });

const destroyFile = (publicId, mimeType) =>
  cloudinary.uploader.destroy(publicId, {
    resource_type: resourceTypeFor(mimeType),
    invalidate: true,
  });


const uploadNoteFiles = async (files = [], folder) => {
  const settled = await Promise.allSettled(
    files.map((file) => uploadBuffer(file, folder))
  );

  const failed = settled.find((r) => r.status === "rejected");

  if (failed) {
    await Promise.allSettled(
      settled.map((r, i) =>
        r.status === "fulfilled"
          ? destroyFile(r.value.public_id, files[i].mimetype)
          : null
      )
    );
    throw failed.reason;
  }

  return settled.map((r, i) => ({
    url: r.value.secure_url,
    public_id: r.value.public_id,
    file_name: files[i].originalname,
    mime_type: files[i].mimetype,
    size_bytes: r.value.bytes,
  }));
};

const destroyNoteFiles = async (files = []) => {
  await Promise.allSettled(
    files.map((f) => destroyFile(f.public_id, f.mime_type))
  );
};

module.exports = {
  upload,
  uploadNoteFiles,
  destroyNoteFiles,
};