import { hapticLight } from "../native";
import { IconInsights, IconLogs, IconPlus } from "./Icons";

export function TabBar({
  onLogs,
  onAdd,
  onInsights,
}: {
  onLogs: () => void;
  onAdd: () => void;
  onInsights: () => void;
}) {
  return (
    <nav className="tabbar" aria-label="Primary">
      <button
        type="button"
        className="tab"
        onClick={() => {
          void hapticLight();
          onLogs();
        }}
      >
        <IconLogs />
        <span>Logs</span>
      </button>
      <button
        type="button"
        className="tab tab-add"
        aria-label="Add charge"
        onClick={() => {
          void hapticLight();
          onAdd();
        }}
      >
        <span className="tab-halo" aria-hidden="true" />
        <span className="tab-mark">
          <IconPlus />
        </span>
        <span>Add charge</span>
      </button>
      <button
        type="button"
        className="tab"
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
