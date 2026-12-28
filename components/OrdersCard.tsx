import type { BookSummary } from "@/types";
import { FileUploader } from "@/components/FileUploader";

export function OrdersCard({
  book,
  selectedSheet,
  onSheetChange,
  onFile,
}: {
  book: BookSummary | null;
  selectedSheet: number;
  onSheetChange: (index: number) => void;
  onFile: (file: File) => void;
}) {
  const sheet = book?.sheets[selectedSheet];
  return (
    <section className={`upload-card ${book ? "is-ready" : ""}`}>
      <div className="step-line">
        <span className="step-dot" aria-hidden="true">
          {book ? "✓" : "2"}
        </span>
        <span>{book ? "Pedidos listos" : "Paso 2"}</span>
      </div>
      <h2>Excel de pedidos</h2>
      <p>Carga el archivo generado cuando las personas realizan sus compras.</p>
      <FileUploader book={book} sheet={sheet} onFile={onFile} />
      {book && book.sheets.length > 1 && (
        <label className="sheet-picker">
          Hoja a usar
          <select value={selectedSheet} onChange={(event) => onSheetChange(Number(event.target.value))}>
            {book.sheets.map((item, index) => (
              <option value={index} key={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </section>
  );
}
