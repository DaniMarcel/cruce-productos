"use client";

import { OrderProgress } from "@/components/OrderProgress";
import { Header } from "@/components/Header";
import { MasterCard } from "@/components/MasterCard";
import { OrdersCard } from "@/components/OrdersCard";
import { MatchSettings } from "@/components/MatchSettings";
import { ResultsSummary } from "@/components/ResultsSummary";
import { ResultsTable } from "@/components/ResultsTable";
import { useCatalog } from "@/hooks/useCatalog";
import { useMatching } from "@/hooks/useMatching";

export default function Home() {
  const { master, masterLoading, masterError } = useCatalog();
  const {
    orders,
    results,
    canMatch,
    crossFiles,
    download,
    downloading,
    error,
    loadOrders,
    progress,
    cancel,
  } = useMatching(master);
  const {
    ordersBook,
    ordersSheet,
    sheetIndex,
    masterKey,
    ordersKey,
    selectOrdersSheet,
    changeMasterKey,
    changeOrdersKey,
  } = orders;

  return (
    <main>
      <Header />
      <div className="workspace">
        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}
        {progress && <OrderProgress progress={progress} cancel={cancel} />}
        <div className="upload-grid">
          <MasterCard master={master} loading={masterLoading} error={masterError} />
          <OrdersCard
            book={ordersBook}
            selectedSheet={sheetIndex}
            onSheetChange={selectOrdersSheet}
            onFile={loadOrders}
          />
        </div>

        {ordersSheet && master?.products.length ? (
          <MatchSettings
            headers={ordersSheet.headers}
            masterKey={masterKey}
            ordersKey={ordersKey}
            canMatch={canMatch}
            onMasterChange={changeMasterKey}
            onOrdersChange={changeOrdersKey}
            onMatch={crossFiles}
          />
        ) : ordersSheet && !masterLoading ? (
          <div className="error-message master-help">
            No fue posible cargar el maestro actualizado incluido en la página.
          </div>
        ) : null}

        {results && (
          <section className="result-card" id="resultado">
            <ResultsSummary results={results} download={download} downloading={downloading} />
            <ResultsTable results={results} ordersKey={ordersKey} />
          </section>
        )}
      </div>
      <footer>
        <span>Cruce Fácil</span>
        <p>Maestro actualizado fijo · Pedidos procesados localmente</p>
      </footer>
    </main>
  );
}
