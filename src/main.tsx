import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { hideSplash, syncStatusBar } from "./native";
import { applyStoredAppearance } from "./theme";
import { startServiceWorkerUpdates } from "./swUpdate";
import "@fontsource/plus-jakarta-sans/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-500.css";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-700.css";
import "@fontsource/plus-jakarta-sans/latin-800.css";
import "./styles.css";

const theme = applyStoredAppearance();
void syncStatusBar(theme);
void hideSplash();
startServiceWorkerUpdates();

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="shell page">
          <h1>Charge Log hit a snag</h1>
          <p>Reload the page. Sessions already saved on this phone are still there.</p>
        </main>
      );
    }
    return this.props.children;
  }
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <Boundary>
      <App />
    </Boundary>,
  );
}
