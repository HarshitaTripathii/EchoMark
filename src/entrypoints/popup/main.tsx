import { createRoot } from "react-dom/client";
import { createAgent } from "@ui-sdk/react/agent";
import "@/assets/global.css";
import { Popup } from "./Popup";

const container = document.getElementById("root");
if (!container) throw new Error("Popup root is missing");

createRoot(container).render(<Popup />);

createAgent({
  allow: (step) =>
    step.confirm ? window.confirm(step.confirm) : true,
});
