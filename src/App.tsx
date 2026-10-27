import type { RouteSectionProps } from "@solidjs/router";
import { paths } from "./router";
import "./App.css";

// Root layout: always mounted, matched route renders as props.children.
// Links are plain anchors — the router claims them via delegation.
function App(props: RouteSectionProps) {
  return (
    <>
      <nav class="row" style={{ gap: "1rem", "margin-top": "1rem" }}>
        <a href={paths()}>Home</a>
        <a href={paths.settings}>Settings</a>
      </nav>
      {props.children}
    </>
  );
}

export default App;


