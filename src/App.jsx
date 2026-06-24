import { useState } from "react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import JSZip from "jszip";
import { saveAs } from "file-saver";

function App() {
  const [loading, setLoading] = useState(false);

  async function handleUpload(e) {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    setLoading(true);

    try {
      const zip = new JSZip();

      for (const file of files) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });

        const doc = new jsPDF();

        workbook.SheetNames.forEach((sheetName, index) => {
          if (index > 0) doc.addPage();

          const sheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });

          doc.text(`${file.name} - ${sheetName}`, 10, 10);

          if (rows.length > 0) {
            autoTable(doc, {
              head: [rows[0]],
              body: rows.slice(1),
              startY: 20,
              styles: { fontSize: 7 },
            });
          }
        });

        const pdfBlob = doc.output("blob");
        const pdfName = file.name.replace(/\.(xlsx|xls)$/i, ".pdf");

        zip.file(pdfName, pdfBlob);
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      saveAs(zipBlob, "converted-pdfs.zip");
    } catch (err) {
      alert("Conversion failed: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: 40, fontFamily: "Arial" }}>
      <h1>Excel to PDF Converter</h1>

      <input
        type="file"
        accept=".xls,.xlsx"
        multiple
        onChange={handleUpload}
        disabled={loading}
      />

      {loading && <p>Converting files...</p>}
    </div>
  );
}

export default App;