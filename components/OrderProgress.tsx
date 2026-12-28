import type { Progress } from "@/lib/orders/processor";

const labels = {
  read: "Leyendo archivo",
  match: "Cruzando pedidos",
  photos: "Preparando fotografías",
  write: "Generando Excel",
};
const units = { read: "hojas", match: "filas", photos: "fotos", write: "" };

export function OrderProgress({ progress, cancel }: { progress: Progress; cancel: () => void }) {
  const { stage, done, total } = progress;
  const label = labels[stage];
  const measured = done !== undefined && total !== undefined && total > 0;
  return (
    <aside className="order-progress" aria-label="Procesamiento de pedidos">
      <div>
        <div className="progress-label">
          <strong role="status">{label}</strong>
          {measured && (
            <span>
              {done.toLocaleString("es-CL")} de {total.toLocaleString("es-CL")} {units[stage]}
            </span>
          )}
        </div>
        <progress aria-label={label} value={measured ? done : undefined} max={measured ? total : 1} />
      </div>
      <button type="button" onClick={cancel}>
        Cancelar
      </button>
    </aside>
  );
}
