const paths = {
  Check:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6",
  Snooze:"M4 7a9 9 0 1 0 4-3M3 2v6h6M10 9h5l-5 6h5",
  Spark:"M10 4c0 6 3 9 8 9-5 0-8 3-8 9 0-6-3-9-8-9 5 0 8-3 8-9ZM19 2v6m-3-3h6",
  Bell:"M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7M10 20q2 3 4 0",
  Calendar:"M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18M8 15h2m4 0h2",
  Clock:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
  Gear:"M3 7h6m4 0h8M3 17h10m4 0h4M13 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  Menu:"M3 5h18v14H3ZM9 5v14",
  Arrow:"M5 12h14m-6-6 6 6-6 6",
  Edit:"M14 5l5 5M4 20l5-1L21 7l-5-5L4 14Z",
  Dashboard: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  Timeline: "M6 3V21M4 5H8M4 12H8M4 19H8M12 5H20M12 12H17M12 19H20",
  Moon: "M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z",
  Sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  Search: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6",

  Chat: "M21 11a9 9 0 0 1-12 9l-7 2 2-7a9 9 0 1 1 17-4Z",
  Memories:
    "M12 3C5-2 0 9 4 11C0 18 8 24 12 20C16 24 24 18 20 11C24 9 19-2 12 3V20M4 11h4M20 11h-4",
  Document: "M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6M9 16h6",
  Task: "M20 12v8H3V4h12M8 10l4 4L22 3",
  Note: "M4 3h16v12l-6 6H4ZM14 21v-6h6M8 8h8M8 12h4",
  Audio: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0M12 18v4",
  Image: "M3 3h18v18H3ZM3 18l6-7 4 4 3-3 5 5M15 7h1v1h-1Z",
  send: "M12 20V4M5 11l7-7 7 7",
  clip: "M19 12l-8 8a6 6 0 0 1-8-8l9-9a4 4 0 1 1 6 6l-9 9a2 2 0 1 1-3-3l9-9",
  plus: "M12 4v16M4 12h16",
  History: "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l4 2",
};
export const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
export function wave() {
  const ctx = document.querySelector("canvas").getContext("2d");
  for (let j = 0; j < 58; j++) {
    ctx.beginPath();
    for (let x = 0; x < 1524; x += 3) {
      const t = (x - 762) / 762,
        v = j / 57;
      const y =
        125 +
        Math.exp(-6 * t * t) *
          (84 * Math.sin(t * 7 + v * 4 - 1) + 33 * (v - 0.5));
      ctx.lineTo(x, y);
    }
    const g = ctx.createLinearGradient(0, 0, 1524, 0);
    ["#fff0", "#68b59866", "#0a756baf", "#499e9ca8", "#fff0"].forEach((c, i) =>
      g.addColorStop(i / 4, c),
    );
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}
