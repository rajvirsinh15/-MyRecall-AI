// Keep a working reload link even if a required module fails to download.
const startup = document.querySelector("#startup");
try {
  const app = await import("./app.js?v=900");
  await app.workspaceReady;
  sessionStorage.removeItem("workspace-retry");
} catch (error) {
  console.error("Workspace startup failed", error);
  if (startup) startup.querySelector("p").textContent =
    "Your workspace couldn’t load. Check your connection and reload.";
  const now = Date.now();
  if (navigator.onLine && now - Number(sessionStorage.getItem("workspace-retry")) > 60000) {
    sessionStorage.setItem("workspace-retry", String(now));
    setTimeout(() => location.reload(), 2000);
  }
}
