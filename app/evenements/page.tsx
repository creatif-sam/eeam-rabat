import type { Metadata } from "next";
import SiteLayout from "@/components/public/layout/SiteLayout";
import EventsShowcase from "./EventsShowcase";

export const metadata: Metadata = {
  title: "Événements – EEAM Rabat",
  description:
    "Cultes, cellules, réunions et grands rendez-vous de l'Église Évangélique Au Maroc – paroisse de Rabat. Ajoutez-les à votre agenda.",
};

export default function EvenementsPage() {
  return (
    <SiteLayout>
      <EventsShowcase />
    </SiteLayout>
  );
}
