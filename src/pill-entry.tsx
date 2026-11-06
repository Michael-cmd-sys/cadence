/* @refresh reload */
import { render } from "@solidjs/web";
import Pill from "./Pill";
import "@fontsource-variable/overpass";
import "@fontsource-variable/overpass-mono";
import "./pill.css";

render(() => <Pill />, document.getElementById("pill-root") as HTMLElement);
