export function Header() {
  return (
    <header className="topbar">
      <a className="brand" href="#inicio" aria-label="Cruce Fácil, inicio">
        <span className="brand-mark">C</span>
        <span>Cruce Fácil</span>
      </a>
      <span className="privacy-pill">
        <span>●</span> Tus pedidos se procesan solo en este navegador
      </span>
    </header>
  );
}
