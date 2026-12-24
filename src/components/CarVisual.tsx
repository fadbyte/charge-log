import { resolveCarVisual } from "../carVisuals";
import type { Vehicle } from "../types";
import { CarSilhouette } from "./CarSilhouette";

export function CarVisual({
  vehicle,
  theme,
}: {
  vehicle: Vehicle | null;
  theme: "light" | "dark";
}) {
  const visual = resolveCarVisual(vehicle, theme);

  if (visual.kind === "photo") {
    return <img className="garage-photo" src={visual.src} alt="" />;
  }
  if (visual.kind === "render") {
    return <img className={`garage-render ${visual.theme}`} src={visual.src} alt="" decoding="async" fetchPriority="high" />;
  }
  return <CarSilhouette id={visual.id} className="garage-silhouette" />;
}
