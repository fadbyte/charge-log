import { IconPlus } from "./Icons";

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
      <button type="button" className={active === "home" ? "tab on" : "tab"} aria-current={active === "home" ? "page" : undefined} onClick={onHome}>
        Home
      </button>
      <button type="button" className="tab-add" onClick={onAdd}>
        <IconPlus />
        Add
      </button>
      <button
        type="button"
        className={active === "insights" ? "tab on" : "tab"}
        aria-current={active === "insights" ? "page" : undefined}
        onClick={onInsights}
      >
        Insights
      </button>
    </nav>
  );
}
