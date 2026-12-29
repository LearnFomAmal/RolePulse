import { extname } from "node:path";
import multer, { MulterError } from "multer";
import type { RequestHandler } from "express";
import { MAX_RESUME_FILE_SIZE_BYTES } from "./resumes.types.js";

const fileTypes = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_FILE_SIZE_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    const extension = extname(file.originalname).toLowerCase();
    const expectedMimeType = fileTypes[extension as keyof typeof fileTypes];
    if (!expectedMimeType || file.mimetype.toLowerCase() !== expectedMimeType) {
      callback(new Error("Only matching PDF, DOC, and DOCX files are supported."));
      return;
    }
    callback(null, true);
  },
});

const hasExpectedSignature = (file: Express.Multer.File): boolean => {
  const extension = extname(file.originalname).toLowerCase();
  if (extension === ".pdf") return file.buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  if (extension === ".doc") {
    return file.buffer.subarray(0, 8).equals(
      Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
    );
  }
  if (extension === ".docx") {
    return (
      file.buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])) &&
      file.buffer.includes(Buffer.from("word/document.xml"))
    );
  }
  return false;
};

const sendUploadError = (
  res: Parameters<RequestHandler>[1],
  status: number,
  code: string,
  message: string
) => res.status(status).json({ success: false, code, message });

export const uploadResumeFile: RequestHandler = (req, res, next) => {
  upload.single("file")(req, res, (error: unknown) => {
    if (error instanceof MulterError && error.code === "LIMIT_FILE_SIZE") {
      return sendUploadError(res, 413, "RESUME_FILE_TOO_LARGE", "Resume files cannot exceed 2 MB.");
    }
    if (error) {
      const message = error instanceof Error ? error.message : "The uploaded file is invalid.";
      return sendUploadError(res, 400, "INVALID_RESUME_FILE", message);
    }
    if (!req.file) {
      return sendUploadError(res, 400, "RESUME_FILE_REQUIRED", "A resume file is required in the 'file' field.");
    }
    if (!hasExpectedSignature(req.file)) {
      return sendUploadError(res, 400, "RESUME_FILE_CONTENT_MISMATCH", "The file content does not match its PDF, DOC, or DOCX type.");
    }
    next();
  });
};
