import Image from "next/image";
import type { MatchSummary } from "@/types";

export function ResultsTable({ results, ordersKey }: { results: MatchSummary; ordersKey: string }) {
  return (
    <div className="preview-wrap">
      <div className="preview-title">
        <h3>Vista previa</h3>
        <span>Primeras {results.preview.length} filas</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{ordersKey}</th>
              <th>Foto</th>
              <th>Nombre actualizado</th>
              {results.flavorColumns.map(({ output }) => (
                <th key={output}>{output}</th>
              ))}
              <th>{results.derivedColumns.flavor}</th>
              <th>{results.derivedColumns.source}</th>
              <th>{results.derivedColumns.review}</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {results.preview.map((row, index) => (
              <tr key={`${row.key}-${index}`}>
                <td>{row.key || <em>Vacío</em>}</td>
                <td>
                  {row.photoSrc ? (
                    <Image
                      src={row.photoSrc}
                      alt=""
                      width={64}
                      height={64}
                      unoptimized
                      style={{ objectFit: "contain" }}
                    />
                  ) : (
                    <span className="empty-value">Sin foto</span>
                  )}
                </td>
                <td>{row.updatedName || <span className="empty-value">Sin coincidencia</span>}</td>
                {results.flavorColumns.map(({ output }) => (
                  <td key={output}>{row.flavors[output] || <span className="empty-value">—</span>}</td>
                ))}
                <td>
                  {row.flavors[results.derivedColumns.flavor] || <span className="empty-value">—</span>}
                </td>
                <td>
                  {row.flavors[results.derivedColumns.source] || <span className="empty-value">—</span>}
                </td>
                <td>{row.flavors[results.derivedColumns.review]}</td>
                <td>
                  <span className={`status ${row.matched ? "matched" : "unmatched"}`}>
                    {row.matched ? "Encontrado" : "Revisar"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
