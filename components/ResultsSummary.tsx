import type { MatchSummary } from "@/types";

export function ResultsSummary({
  results,
  download,
  downloading,
}: {
  results: MatchSummary;
  download: () => void;
  downloading: boolean;
}) {
  const totalProcessed = results.matched + results.unmatched;
  const matchRate = Math.round((results.matched / Math.max(totalProcessed, 1)) * 100);
  return (
    <>
      <div className="result-top">
        <div className="success-icon" aria-hidden="true">
          ✓
        </div>
        <div>
          <span className="kicker">Cruce completado</span>
          <h2>Tu archivo está listo</h2>
          <p>
            El Excel incluye las mismas columnas del cruce y una columna <strong>FOTO</strong> con las
            imágenes disponibles.
          </p>
        </div>
        <button
          className="download-button"
          type="button"
          disabled={downloading}
          aria-busy={downloading}
          onClick={download}
        >
          {downloading ? "Preparando Excel..." : "↓ Descargar Excel"}
        </button>
      </div>
      <div className="stats-grid">
        <div>
          <span>Coincidencias</span>
          <strong>{results.matched.toLocaleString("es-CL")}</strong>
          <small>{matchRate}% del archivo</small>
        </div>
        <div>
          <span>Sin coincidencia</span>
          <strong className={results.unmatched ? "warning-text" : ""}>
            {results.unmatched.toLocaleString("es-CL")}
          </strong>
          <small>Quedan con el nombre vacío</small>
        </div>
        <div>
          <span>Total procesado</span>
          <strong>{totalProcessed.toLocaleString("es-CL")}</strong>
          <small>Filas de pedidos</small>
        </div>
      </div>
      {results.duplicates > 0 && (
        <div className="notice">
          Encontramos {results.duplicates} llave(s) repetida(s) en el maestro. Se utilizó la primera
          aparición.
        </div>
      )}
    </>
  );
}
