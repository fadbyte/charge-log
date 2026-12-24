import { useEffect, useState } from "react";
import { resolveCarVisual } from "../carVisuals";
import { blendedStudioRender } from "../studioKnockout";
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
  const renderSrc = visual.kind === "render" ? visual.src : null;
  const [blended, setBlended] = useState<string | null>(null);

  useEffect(() => {
    if (!renderSrc) {
      setBlended(null);
      return;
    }
    let cancelled = false;
    void blendedStudioRender(renderSrc).then((next) => {
      if (!cancelled) setBlended(next);
    });
    return () => {
      cancelled = true;
    };
  }, [renderSrc]);

  if (visual.kind === "photo") {
    return <img className="garage-photo" src={visual.src} alt="" />;
  }
  if (visual.kind === "render") {
    return <img className={`garage-render ${visual.theme}`} src={blended ?? visual.src} alt="" />;
  }
  return <CarSilhouette id={visual.id} className="garage-silhouette" />;
}
