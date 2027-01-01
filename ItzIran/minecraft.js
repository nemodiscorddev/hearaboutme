const preview = document.querySelector("#skin-preview");
const model = document.querySelector("#skin-model");
const pixels = 4;
const skinSize = 64 * pixels;

// Each part uses its dimensions and the top-left UV of its Minecraft skin net.
const parts = [
  { size: [8, 8, 8], center: [0, -12, 0], base: [0, 0], outer: [32, 0], padding: 1 },
  { size: [8, 12, 4], center: [0, -2, 0], base: [16, 16], outer: [16, 32], padding: 0.5 },
  { size: [4, 12, 4], center: [-6, -2, 0], base: [40, 16], outer: [40, 32], padding: 0.5 },
  { size: [4, 12, 4], center: [6, -2, 0], base: [32, 48], outer: [48, 48], padding: 0.5 },
  { size: [4, 12, 4], center: [-2, 10, 0], base: [0, 16], outer: [0, 32], padding: 0.5 },
  { size: [4, 12, 4], center: [2, 10, 0], base: [16, 48], outer: [0, 48], padding: 0.5 }
];

function makePart({ size, center }, [u, v], padding) {
  const [w, h, d] = size;
  const [x, y, z] = center;
  const box = document.createElement("div");
  box.className = "skin-part";
  box.style.transform = `translate3d(${x * pixels}px, ${y * pixels}px, ${z * pixels}px)
    scale3d(${(w + padding) / w}, ${(h + padding) / h}, ${(d + padding) / d})`;

  const faces = [
    [w, h, u + d, v + d, "", d],
    [w, h, u + d * 2 + w, v + d, "rotateY(180deg)", d],
    [d, h, u, v + d, "rotateY(-90deg)", w],
    [d, h, u + d + w, v + d, "rotateY(90deg)", w],
    [w, d, u + d, v, "rotateX(90deg)", h],
    [w, d, u + d + w, v, "rotateX(-90deg)", h]
  ];

  for (const [width, height, left, top, rotation, depth] of faces) {
    const face = document.createElement("span");
    face.className = "skin-face";
    face.style.width = `${width * pixels}px`;
    face.style.height = `${height * pixels}px`;
    face.style.backgroundSize = `${skinSize}px ${skinSize}px`;
    face.style.backgroundPosition = `${-left * pixels}px ${-top * pixels}px`;
    face.style.transform = `translate(-50%, -50%) ${rotation} translateZ(${depth * pixels / 2}px)`;
    box.append(face);
  }
  model.append(box);
}

for (const part of parts) {
  makePart(part, part.base, 0);
  makePart(part, part.outer, part.padding);
}

let yaw = -24;
let pitch = -10;
let drag;
function rotate(horizontal, vertical) {
  yaw += horizontal;
  pitch = Math.max(-50, Math.min(50, pitch + vertical));
  model.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`;
}
rotate(0, 0);

preview.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || drag) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  preview.setPointerCapture(drag.id);
});
preview.addEventListener("pointermove", (event) => {
  if (drag?.id !== event.pointerId) return;
  rotate((event.clientX - drag.x) * 0.9, (drag.y - event.clientY) * 0.7);
  drag.x = event.clientX;
  drag.y = event.clientY;
});
preview.addEventListener("lostpointercapture", () => { drag = undefined; });
preview.addEventListener("keydown", (event) => {
  const delta = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
  if (!delta) return;
  event.preventDefault();
  rotate(...delta);
});

async function refreshCrystalTier() {
  const response = await fetch("https://mctiers.net/api/v2/profile/554efc13-572e-4391-9915-6ed1dfe698d2/rankings", {
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) return;
  const { vanilla } = await response.json();
  const badge = document.querySelector("#crystal-tier");
  if (!vanilla) {
    badge.hidden = true;
    return;
  }
  if (!Number.isInteger(vanilla.tier) || vanilla.tier < 1 || vanilla.tier > 5 || ![0, 1].includes(vanilla.pos)) return;
  const tier = `${vanilla.retired ? "R" : ""}${vanilla.pos === 0 ? "H" : "L"}T${vanilla.tier}`;
  badge.firstChild.textContent = `${tier} `;
}

refreshCrystalTier().catch(() => {
  // Keep the last verified tier when the API is unavailable.
});
