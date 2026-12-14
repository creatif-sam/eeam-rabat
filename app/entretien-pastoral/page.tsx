import { Suspense } from "react";
import PastoralPage from "./PastoralPage";
import BrandedLoader from "@/components/BrandedLoader";

export const metadata = {
  title: "Entretien Pastoral – EEAM Rabat",
  description: "Réservez en ligne un entretien avec l'un des pasteurs de l'EEAM Rabat."
};

export default function EntretienPastoralRoute() {
  return (
    <Suspense fallback={<BrandedLoader />}>
      <PastoralPage />
    </Suspense>
  );
}
