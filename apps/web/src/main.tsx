import { createRoot } from "react-dom/client";
import { Home } from "./home.tsx";
import "./style.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(<Home demo={document.documentElement.dataset.appEnv === "demo"} />);
