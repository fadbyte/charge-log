import { hapticLight } from "../native";
import { IconHome, IconInsights, IconPlus } from "./Icons";

export function TabBar({
  active,
  onHome,
  onAdd,
  onInsights,
}: {
  active: "home" | "insights" | null;
  onHome: () => void;
  onAdd: () => void;
  onInsights: () => void;
}) {
  return (
    <nav className="tabbar" aria-label="Primary">
      <button
        type="button"
        className={active === "home" ? "tab on" : "tab"}
        aria-current={active === "home" ? "page" : undefined}
        onClick={() => {
          void hapticLight();
          onHome();
        }}
      >
        <IconHome />
        <span>Home</span>
      </button>
      <button
        type="button"
        className="tab tab-add"
        onClick={() => {
          void hapticLight();
          onAdd();
        }}
      >
        <span className="tab-mark">
          <IconPlus />
        </span>
        <span>Add</span>
      </button>
      <button
        type="button"
        className={active === "insights" ? "tab on" : "tab"}
        aria-current={active === "insights" ? "page" : undefined}
        onClick={() => {
          void hapticLight();
          onInsights();
        }}
      >
        <IconInsights />
        <span>Insights</span>
      </button>
    </nav>
  );
}
