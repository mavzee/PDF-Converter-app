import express from "express";
import multer from "multer";
import cors from "cors";
import archiver from "archiver";
import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import crypto from "crypto";
import { fileURLToPath } from "url";

const app = express();
app.use(cors());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 50 * 1024 * 1024,
    files: 500,
  },
});

const SOFFICE = "C:\\Program Files\\LibreOffice\\program\\soffice.exe";

function convertToPdf(inputFile, outputDir) {
  return new Promise((resolve, reject) => {
    execFile(
      SOFFICE,
      ["--headless", "--convert-to", "pdf", "--outdir", outputDir, inputFile],
      { timeout: 120000 },
      (error, stdout, stderr) => {
        if (error) reject(new Error(stderr || error.message));
        else resolve(stdout);
      }
    );
  });
}

app.post("/api/excel-to-pdf-bulk", upload.array("files", 500), async (req, res) => {
  const jobId = crypto.randomUUID();
  const outputDir = path.join(__dirname, "outputs", jobId);

  fs.mkdirSync(outputDir, { recursive: true });

  try {
    for (const file of req.files) {
      const ext = path.extname(file.originalname).toLowerCase();

      if (![".xls", ".xlsx"].includes(ext)) continue;

      const safeName = file.originalname.replace(/[^\w.-]/g, "_");
      const inputPath = path.join(__dirname, "uploads", `${file.filename}${ext}`);

      fs.renameSync(file.path, inputPath);

      await convertToPdf(inputPath, outputDir);

      const generatedPdf = path.join(
        outputDir,
        path.basename(inputPath, ext) + ".pdf"
      );

      const finalPdf = path.join(outputDir, safeName.replace(ext, ".pdf"));

      if (fs.existsSync(generatedPdf)) {
        fs.renameSync(generatedPdf, finalPdf);
      }

      fs.rmSync(inputPath, { force: true });
    }

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", "attachment; filename=converted-pdfs.zip");

    const archive = archiver("zip", { zlib: { level: 9 } });

    archive.pipe(res);
    archive.directory(outputDir, false);
    await archive.finalize();

    res.on("finish", () => {
      fs.rmSync(outputDir, { recursive: true, force: true });
    });
  } catch (err) {
    res.status(500).json({
      message: "Conversion failed",
      error: err.message,
    });
  }
});

app.listen(5000, () => {
  console.log("Backend running on http://localhost:5000");
});