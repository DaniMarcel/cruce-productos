import type { MasterFile } from "@/types";

export function MasterCard({
  master,
  loading,
  error,
}: {
  master: MasterFile | null;
  loading: boolean;
  error: string;
}) {
  const ready = Boolean(master?.products.length);

  return (
    <section className={`upload-card master-card ${ready ? "is-ready" : ""}`}>
      <div className="step-line">
        <span className="step-dot" aria-hidden="true">
          {ready ? "✓" : "1"}
        </span>
        <span>{ready ? "Maestro actualizado disponible" : "Paso 1"}</span>
      </div>
      <h2>Maestro Falabella</h2>
      <p>Maestro fijo con el nombre final definido para cada producto.</p>
      <div className={`master-status ${ready ? "ready" : "empty"}`}>
        <span className="file-icon" aria-hidden="true">
          ◫
        </span>
        {loading ? (
          <>
            <strong>Cargando maestro…</strong>
            <span>Un momento, por favor.</span>
          </>
        ) : ready ? (
          <>
            <strong>{master!.products.length.toLocaleString("es-CL")} productos disponibles</strong>
            <span>Archivo fijo: {master!.fileName}</span>
            <div className="master-fields">
              <span>SKU seller</span>
              <span>ShopSku Falabella</span>
              <span>Nombre final</span>
              {master!.flavorColumns.map((column) => (
                <span key={column}>{column}</span>
              ))}
            </div>
          </>
        ) : (
          <>
            <strong>El maestro todavía está vacío</strong>
            <span>{error || "No se pudo cargar el Excel maestro incluido en la página."}</span>
          </>
        )}
      </div>
    </section>
  );
}
