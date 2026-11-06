/* @refresh reload */
import { render } from "@solidjs/web";
import { Router } from "./router";
import "@fontsource-variable/overpass";
import "@fontsource-variable/overpass-mono";
import "./theme.css";

render(
  () => (
    <Router>{(props) => <>{props.children}</>}</Router>
  ),
  document.getElementById("root") as HTMLElement,
);
