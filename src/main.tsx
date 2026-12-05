import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

window.setTimeout(() => {
  const startup = document.getElementById("startup-screen");
  if (!startup) return;
  startup.classList.add("is-hidden");
  window.setTimeout(() => startup.remove(), 220);
}, 1150);

if ("serviceWorker" in navigator && window.location.protocol === "https:") {
  const appBase = new URL("/Lumen_Weather/", window.location.origin);
  const workerUrl = new URL("service-worker.js", appBase);
  navigator.serviceWorker.register(workerUrl.href, {
    scope: appBase.pathname,
    updateViaCache: "none"
  }).catch(error => {
    console.error("Lumen Weather service worker registration failed:", error);
  });
}