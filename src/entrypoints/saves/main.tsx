import { createRoot } from "react-dom/client";
import { createAgent } from "@ui-sdk/react/agent";
import "@/assets/global.css";
import { Saves } from "./Saves";

const container = document.getElementById("root");
if (!container) throw new Error("Saves root is missing");

createRoot(container).render(<Saves />);

createAgent({
  allow: (step) => (step.confirm ? window.confirm(step.confirm) : true),
});
