import { createRouter, defineRoutes, memoryHistory } from "@solidjs/router";
import App from "./App";
import Home from "./pages/Home";
import Breathe from "./pages/Breathe";
import Projects from "./pages/Projects";
import Activities from "./pages/Activities";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

// Tauri serves the bundle from a custom protocol (tauri:// / asset://)
// where browser history has no server fallback, so memory history keeps
// navigation client-side for the main window.
// The pill window (pill-entry.tsx) is a separate app and stays router-free:
// one router instance per app.
export const Router = createRouter({
  history: memoryHistory(),
  routes: defineRoutes([
    {
      path: "/",
      component: App,
      children: [
        { path: "/", component: Home },
        { path: "/breathe", component: Breathe },
        { path: "/projects", component: Projects },
        { path: "/activities", component: Activities },
        { path: "/settings", component: Settings },
        { path: "*404", component: NotFound },
      ],
    },
  ]),
});
