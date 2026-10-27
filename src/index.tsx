/* @refresh reload */
import { render } from "@solidjs/web";
import { Router } from "./router";
import "./index.css";

render(
  () => (
    <Router>{(props) => <>{props.children}</>}</Router>
  ),
  document.getElementById("root") as HTMLElement,
);
