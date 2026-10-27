/* @refresh reload */
import { render } from "@solidjs/web";
import Pill from "./Pill";

render(() => <Pill />, document.getElementById("pill-root") as HTMLElement);
