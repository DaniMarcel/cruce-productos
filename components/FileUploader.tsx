import { type ChangeEvent, type DragEvent, useRef, useState } from "react";
import type { BookSummary, SheetSummary } from "@/types";

const fileAccept = ".xlsx,.xls,.csv";

export function FileUploader({
  book,
  sheet,
  onFile,
}: {
  book: BookSummary | null;
  sheet?: SheetSummary;
  onFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const receive = (file?: File) => file && onFile(file);
  return (
    <div
      className={`dropzone ${dragging ? "is-dragging" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setDragging(false);
        receive(event.dataTransfer.files[0]);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={fileAccept}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          receive(file);
        }}
        aria-label="Cargar Excel de pedidos"
      />
      <span className="file-icon" aria-hidden="true">
        ▦
      </span>
      {book ? (
        <>
          <strong className="file-name">{book.fileName}</strong>
          <span>
            {sheet?.rowCount.toLocaleString("es-CL") ?? 0} filas · {sheet?.headers.length ?? 0} columnas
          </span>
          <button className="text-button" type="button" onClick={() => inputRef.current?.click()}>
            Cambiar archivo
          </button>
        </>
      ) : (
        <>
          <strong>Arrastra tu archivo aquí</strong>
          <span>o selecciónalo desde tu computador</span>
          <button className="secondary-button" type="button" onClick={() => inputRef.current?.click()}>
            Elegir archivo
          </button>
          <small>Excel (.xlsx, .xls) o CSV</small>
        </>
      )}
    </div>
  );
}
