const clip = document.querySelector("#background-clip");
const clipSound = document.querySelector("#clip-sound");
const profile = document.querySelector("#streamer-profile");
const skipIntro = document.querySelector("#skip-intro");
const introControls = document.querySelector(".clip-controls");
const music = document.querySelector("#profile-music");
const musicToggle = document.querySelector("#toggle-music");
const trackName = document.querySelector("#track-name");
const trackCover = document.querySelector("#track-cover");
const musicVolume = document.querySelector("#music-volume");
const progress = document.querySelector("#track-progress");

const tracks = [
  ["Lock On Me", "01-lock-on-me"],
  ["Young Metro", "02-young-metro"]
];

let trackIndex = 0;
let introFinished = false;
const loadDeadline = window.setTimeout(finishIntro, 8000);

function finishIntro() {
  if (introFinished) return;
  introFinished = true;
  window.clearTimeout(loadDeadline);
  clip.pause();
  clip.muted = true;
  clip.hidden = true;
  introControls.hidden = true;
  profile.hidden = false;
  recordView().catch(() => { /* The profile works without a shared counter. */ });
  music.play().catch(updateMusicControls);
}

function showIntro() {
  if (introFinished) return;
  window.clearTimeout(loadDeadline);
  clip.classList.add("is-ready");
  clipSound.hidden = false;
  updateClipSound();
}

function startIntro() {
  if (introFinished) return;
  clip.muted = false;
  clip.play().catch((error) => {
    if (introFinished) return;
    if (error.name === "NotAllowedError") {
      clip.muted = true;
      clip.play().catch(finishIntro);
    } else {
      finishIntro();
    }
  });
}

clip.addEventListener("loadeddata", () => clip.classList.add("is-ready"));
clip.addEventListener("playing", showIntro);
clip.addEventListener("ended", finishIntro);
clip.addEventListener("error", finishIntro);
skipIntro.addEventListener("click", () => {
  finishIntro();
  document.querySelector(".profile-home").focus();
});
function updateClipSound() {
  clipSound.textContent = clip.muted ? "Unmute intro" : "Mute intro";
  clipSound.setAttribute("aria-pressed", String(!clip.muted));
}

clipSound.addEventListener("click", () => {
  clip.muted = !clip.muted;
  updateClipSound();
});

function updateMusicControls() {
  const playing = !music.paused && !music.ended;
  const action = playing ? "Mute music" : "Play music";
  musicToggle.textContent = playing ? "Ⅱ" : "▶";
  musicToggle.title = action;
  musicToggle.setAttribute("aria-label", action);
}

function loadTrack(index, resume = false) {
  trackIndex = (index + tracks.length) % tracks.length;
  const [name, file] = tracks[trackIndex];
  progress.value = 0;
  trackName.textContent = name;
  const trackPath = `../assets/music/itziran/${file}`;
  music.src = new URL(`${trackPath}.mp3`, document.baseURI).href;
  trackCover.src = new URL(`${trackPath}.png`, document.baseURI).href;
  if (resume) music.play().catch(updateMusicControls);
}

musicToggle.addEventListener("click", () => {
  if (music.paused) music.play().catch(updateMusicControls);
  else music.pause();
});

document.querySelector("#previous-track").addEventListener("click", () => loadTrack(trackIndex - 1, !music.paused));
document.querySelector("#next-track").addEventListener("click", () => loadTrack(trackIndex + 1, !music.paused));
music.addEventListener("play", updateMusicControls);
music.addEventListener("pause", updateMusicControls);
music.addEventListener("ended", () => loadTrack(trackIndex + 1, true));
music.addEventListener("timeupdate", () => {
  progress.value = Number.isFinite(music.duration) ? music.currentTime / music.duration : 0;
});

function updateVolume() {
  music.volume = Number(musicVolume.value) / 100;
}

musicVolume.addEventListener("input", updateVolume);
updateVolume();
loadTrack(0);
updateMusicControls();

const views = document.querySelector("#profile-views");
const visitorKey = "itziran-unique-visitor";

function showViewCount(count, shared) {
  const label = shared ? "unique profile views" : "unique view in this browser";
  views.textContent = count.toLocaleString();
  views.setAttribute("aria-label", `${count} ${label}`);
  views.parentElement.title = shared ? "Unique profile views" : "Local preview · current browser only";
}

const visitorIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getVisitorId() {
  const prefix = visitorKey + "=";
  const cookie = document.cookie.split(";").map((value) => value.trim())
    .find((value) => value.startsWith(prefix))?.slice(prefix.length);

  let saved;
  try {
    saved = localStorage.getItem(visitorKey);
  } catch {
    // A persistent cookie can still identify the browser.
  }

  const visitor = [cookie, saved].find((id) => visitorIdPattern.test(id)) || crypto.randomUUID();
  let persisted = cookie === visitor || saved === visitor;
  try {
    localStorage.setItem(visitorKey, visitor);
    persisted ||= localStorage.getItem(visitorKey) === visitor;
  } catch {
    // Cookie storage may still be available.
  }
  if (location.protocol !== "file:") {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${prefix}${visitor}; Path=/; Max-Age=34560000; SameSite=Lax${secure}`;
    persisted ||= document.cookie.split(";").some((value) => value.trim() === prefix + visitor);
  }
  return persisted ? visitor : null;
}

async function recordView() {
  const visitor = navigator.locks?.request
    ? await navigator.locks.request(visitorKey, getVisitorId)
    : getVisitorId();
  if (!visitor) return;
  showViewCount(1, false);
  if (location.protocol === "file:") return;

  const response = await fetch("/api/itziran/views", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitor }),
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) return;
  const { count } = await response.json();
  if (Number.isSafeInteger(count) && count > 0) showViewCount(count, true);
}

if (clip.error) finishIntro();
else {
  if (clip.readyState >= 2) clip.classList.add("is-ready");
  startIntro();
}
