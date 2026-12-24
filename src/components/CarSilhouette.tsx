import type { SilhouetteId } from "../carVisuals";

interface Profile {
  nose: number;
  tail: number;
  hood: number;
  roof: number;
  roofStart: number;
  roofEnd: number;
  deck: number;
  belt: number;
  sill: number;
}

const PROFILES: Record<SilhouetteId, Profile> = {
  "tesla-model-3": { nose: 272, tail: 28, hood: 50, roof: 30, roofStart: 108, roofEnd: 196, deck: 46, belt: 58, sill: 78 },
  "byd-atto-3": { nose: 268, tail: 30, hood: 48, roof: 26, roofStart: 96, roofEnd: 214, deck: 40, belt: 56, sill: 78 },
  "byd-seal": { nose: 274, tail: 26, hood: 50, roof: 29, roofStart: 112, roofEnd: 200, deck: 44, belt: 58, sill: 78 },
  "byd-dolphin": { nose: 258, tail: 36, hood: 50, roof: 28, roofStart: 92, roofEnd: 196, deck: 42, belt: 57, sill: 78 },
  "byd-m6": { nose: 270, tail: 26, hood: 46, roof: 22, roofStart: 78, roofEnd: 236, deck: 28, belt: 54, sill: 78 },
  "hyundai-ioniq-5": { nose: 270, tail: 28, hood: 46, roof: 24, roofStart: 86, roofEnd: 228, deck: 32, belt: 54, sill: 78 },
  "hyundai-ioniq-6": { nose: 276, tail: 24, hood: 52, roof: 32, roofStart: 118, roofEnd: 188, deck: 50, belt: 60, sill: 80 },
  "mg-mg4": { nose: 260, tail: 34, hood: 50, roof: 28, roofStart: 94, roofEnd: 198, deck: 42, belt: 57, sill: 78 },
  "kia-ev6": { nose: 270, tail: 28, hood: 48, roof: 26, roofStart: 100, roofEnd: 210, deck: 38, belt: 56, sill: 78 },
  generic: { nose: 268, tail: 30, hood: 49, roof: 28, roofStart: 100, roofEnd: 206, deck: 42, belt: 57, sill: 78 },
};

function bodyPath(p: Profile): string {
  return [
    `M${p.tail} ${p.sill}`,
    `V${p.belt + 6}`,
    `C${p.tail} ${p.belt - 2} ${p.tail + 10} ${p.deck} ${p.tail + 22} ${p.deck}`,
    `L${p.roofStart - 18} ${p.hood}`,
    `C${p.roofStart - 8} ${p.roof + 4} ${p.roofStart} ${p.roof} ${p.roofStart + 12} ${p.roof}`,
    `H${p.roofEnd - 10}`,
    `C${p.roofEnd + 4} ${p.roof} ${p.roofEnd + 14} ${p.hood - 2} ${p.roofEnd + 24} ${p.hood + 4}`,
    `L${p.nose - 18} ${p.belt}`,
    `C${p.nose - 6} ${p.belt + 2} ${p.nose} ${p.belt + 8} ${p.nose} ${p.sill - 4}`,
    `V${p.sill}`,
    `H${p.nose - 28}`,
    `C${p.nose - 30} ${p.sill - 12} ${p.nose - 46} ${p.sill - 18} ${p.nose - 54} ${p.sill - 18}`,
    `C${p.nose - 62} ${p.sill - 18} ${p.nose - 76} ${p.sill - 12} ${p.nose - 78} ${p.sill}`,
    `H${p.tail + 78}`,
    `C${p.tail + 76} ${p.sill - 12} ${p.tail + 62} ${p.sill - 18} ${p.tail + 54} ${p.sill - 18}`,
    `C${p.tail + 46} ${p.sill - 18} ${p.tail + 30} ${p.sill - 12} ${p.tail + 28} ${p.sill}`,
    "Z",
  ].join(" ");
}

function glassPath(p: Profile): string {
  return [
    `M${p.roofStart + 8} ${p.belt - 2}`,
    `L${p.roofStart + 16} ${p.roof + 8}`,
    `H${p.roofEnd - 14}`,
    `L${p.roofEnd + 10} ${p.belt - 2}`,
    "Z",
  ].join(" ");
}

export function CarSilhouette({ id, className }: { id: SilhouetteId; className?: string }) {
  const profile = PROFILES[id] ?? PROFILES.generic;
  const rearX = profile.tail + 54;
  const frontX = profile.nose - 54;
  return (
    <svg className={className} viewBox="0 0 300 110" aria-hidden="true">
      <path d={bodyPath(profile)} fill="currentColor" />
      <path d={glassPath(profile)} fill="var(--bg)" opacity="0.35" />
      <circle cx={rearX} cy="86" r="14" fill="var(--garage-wheel, #1C1C1E)" />
      <circle cx={rearX} cy="86" r="6" fill="currentColor" opacity="0.4" />
      <circle cx={frontX} cy="86" r="14" fill="var(--garage-wheel, #1C1C1E)" />
      <circle cx={frontX} cy="86" r="6" fill="currentColor" opacity="0.4" />
    </svg>
  );
}
