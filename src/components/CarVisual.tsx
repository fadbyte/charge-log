import { useEffect, useState } from "react";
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
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [visual.kind === "render" || visual.kind === "photo" ? visual.src : visual.id, theme]);

  if (visual.kind === "photo") {
    return <img className="garage-photo" src={visual.src} alt="" />;
  }
  if (visual.kind === "render" && failedSrc !== visual.src) {
    return (
      <img
        className={`garage-render ${visual.theme}`}
        src={visual.src}
        alt=""
        decoding="async"
        fetchPriority="high"
        onError={() => setFailedSrc(visual.src)}
      />
    );
  }
  return <CarSilhouette id="generic" className="garage-silhouette" />;
}
