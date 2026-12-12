import { IconCar } from "./Icons";

export function CarThumb({ photo, size = "row" }: { photo?: string | null; size?: "row" | "add" | "edit" }) {
  const frame = size === "add" ? "car-thumb lg" : size === "edit" ? "car-thumb xl" : "car-thumb";
  if (photo) {
    return (
      <span className={frame}>
        <img src={photo} alt="" />
      </span>
    );
  }
  return (
    <span className={`${frame} ph`}>
      <IconCar size={size === "row" ? 30 : 40} />
    </span>
  );
}
