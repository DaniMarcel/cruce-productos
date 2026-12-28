import { useEffect, useState } from "react";
import { loadCatalog } from "@/lib/catalog/index";
import type { MasterFile } from "@/types";

export function useCatalog() {
  const [master, setMaster] = useState<MasterFile | null>(null);
  const [masterLoading, setMasterLoading] = useState(true);
  const [masterError, setMasterError] = useState("");
  useEffect(() => {
    loadCatalog()
      .then(setMaster)
      .catch((caught: unknown) =>
        setMasterError(
          caught instanceof Error ? caught.message : "No se pudieron cargar los datos del maestro.",
        ),
      )
      .finally(() => setMasterLoading(false));
  }, []);
  return { master, masterLoading, masterError };
}
