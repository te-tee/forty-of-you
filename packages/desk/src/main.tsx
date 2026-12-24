import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@forty/ui/styles.css";
import "./desk.css";
import { App } from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
