import "@fontsource-variable/plus-jakarta-sans/index.css";
import "./style.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { api } from "./api";
import { App } from "./app";

createRoot(document.getElementById("root")!).render(<StrictMode><App api={api} /></StrictMode>);
