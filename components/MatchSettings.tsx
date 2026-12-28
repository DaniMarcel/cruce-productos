import { MASTER_KEYS } from "@/lib/matching/headers";

function FieldSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Selecciona una columna</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
type MatchSettingsProps = {
  headers: string[];
  masterKey: string;
  ordersKey: string;
  canMatch: boolean;
  onMasterChange: (value: string) => void;
  onOrdersChange: (value: string) => void;
  onMatch: () => void;
};

export function MatchSettings({
  headers,
  masterKey,
  ordersKey,
  canMatch,
  onMasterChange,
  onOrdersChange,
  onMatch,
}: MatchSettingsProps) {
  return (
    <section className="config-card">
      <div className="section-heading">
        <div>
          <span className="kicker">Paso 3</span>
          <h2>Conecta la llave de los pedidos</h2>
          <p>Elige qué identificador del maestro aparece en tu Excel de pedidos.</p>
        </div>
        <span className="auto-badge">Sugerencia automática</span>
      </div>
      <div className="mapping-row">
        <FieldSelect
          label="Llave del maestro Falabella"
          value={masterKey}
          onChange={onMasterChange}
          options={MASTER_KEYS}
        />
        <span className="link-symbol" aria-hidden="true">
          ↔
        </span>
        <FieldSelect
          label="Columna equivalente en pedidos"
          value={ordersKey}
          onChange={onOrdersChange}
          options={headers}
        />
      </div>
      <div className="config-footer">
        <p>
          <span aria-hidden="true">✓</span> El Excel conserva los datos del cruce y agrega la foto del
          producto cuando está disponible en el catálogo.
        </p>
        <button className="primary-button" type="button" disabled={!canMatch} onClick={onMatch}>
          Cruzar pedidos <span>→</span>
        </button>
      </div>
    </section>
  );
}
