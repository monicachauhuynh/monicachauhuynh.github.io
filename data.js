/* checking mercury retrograde */
const TZ = "Asia/Ho_Chi_Minh";
const RETROGRADES = [
  ["2026-02-26T06:48Z", "2026-03-20T19:33Z"],
  ["2026-06-29T17:35Z", "2026-07-23T22:59Z"],
  ["2026-10-24T07:13Z", "2026-11-13T15:55Z"],
  ["2027-02-09T17:37Z", "2027-03-03T12:33Z"],
  ["2027-06-10T18:15Z", "2027-07-04T19:41Z"],
  ["2027-10-07T14:37Z", "2027-10-28T14:11Z"],
].map(([start, end]) => [Date.parse(start), Date.parse(end)]);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const prettyDate = (ms) =>
  new Date(ms)
    .toLocaleDateString("en-US", { timeZone: TZ, month: "long", day: "numeric", year: "numeric" })
    .toLowerCase()

function countdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${days}d · ${hours}h · ${minutes}m  · ${seconds}s`;
}

function mercury(now = Date.now()) {
  const current = RETROGRADES.find(([start, end]) => now >= start && now < end);
  const next = RETROGRADES.find(([start]) => start > now);
  return {
    retro: Boolean(current),
    current,
    next,
    msLeft: current ? current[1] - now : null,
    msUntilNext: next ? next[0] - now : null,
  };
}

function showMercury() {
  const m = mercury();
  const out = document.getElementById("mercury-status");
  if (m.retro) {
    out.textContent = `until ${prettyDate(m.current[1])} (${countdown(m.msLeft)} left)`;
  } else if (m.next) {
    out.textContent = `in ${countdown(m.msUntilNext)}`;
  } else {
    out.textContent = "no data of the next retrograde";
  }
}

/* timezone */
function showSaigon() {
  const now = new Date();

  const date = now.toLocaleDateString("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
  }).toLowerCase();

  const time = now.toLocaleTimeString("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).toLowerCase();

  document.getElementById("saigon").textContent =
    `sài gòn · ${date} · ${time}`;
}

/* journal listing */
const container = document.getElementById("journal");
const entries = [...journal].sort((a, b) => b.date.localeCompare(a.date));

entries.forEach((entry) => {
  const details = document.createElement("details");
  const summary = document.createElement("summary");

  const time = document.createElement("time");
  time.dateTime = entry.date;
  time.className = "muted";
  time.textContent = entry.date.replaceAll("-", " · ");

  const title = document.createElement("p");
  title.textContent = entry.title;

  summary.append(time, title);
  details.append(summary);

  entry.body.split("\n\n").forEach((text) => {
    const p = document.createElement("p");
    p.textContent = text;
    details.append(p);
  });

  container.append(details);
});

/* reference text */
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
const nodes = [];
while (walker.nextNode()) nodes.push(walker.currentNode);


/* spotify activity */
const SPOTIFY_WORKER =
  "https://spotify.monicachauhuynh.workers.dev";

const SPOTIFY_REFRESH_INTERVAL = 60 * 1000;
const SPOTIFY_MAX_AGE = 48 * 60 * 60 * 1000;

/* calculate time since last played */
function timeAgo(timestamp) {
  const elapsed = Math.max(0, Date.now() - new Date(timestamp).getTime());

  const minutes = Math.floor(elapsed / 60000);

  if (minutes < 1) {
    return "1m ago";
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  return `${hours}h ago`;
}

/* update elapsed time without fetching Spotify again */
function updateSpotifyAge() {
  const out = document.getElementById("spotify-status");

  if (!out || !out.dataset.playedAt) return;

  const playedAt = out.dataset.playedAt;
  const elapsed = Date.now() - new Date(playedAt).getTime();

  if (elapsed > SPOTIFY_MAX_AGE) {
    const label = document.getElementById("spotify-label");

    label.textContent = "listening";
    out.textContent = "no recent activity";
    delete out.dataset.playedAt;

    return;
  }

  const age = out.querySelector(".spotify-age");

  if (age) {
    age.textContent = ` · ${timeAgo(playedAt)}`;
  }
}

/* get Spotify activity */
async function showSpotify() {
  const label = document.getElementById("spotify-label");
  const out = document.getElementById("spotify-status");

  if (!label || !out) return;

  try {
    const response = await fetch(`${SPOTIFY_WORKER}/now`);
    const data = await response.json();

    if (!response.ok || data.error) {
      label.textContent = "spotify";
      out.textContent = "unavailable right now";
      return;
    }

    /* no song found */
    if (!data.title || !data.artist) {
      label.textContent = "recently played";
      out.textContent = "no recent activity";
      delete out.dataset.playedAt;
      return;
    }

    /* create song link */
    const songTitle = data.title.split(/[(-]/)[0].trim();
    const link = document.createElement("a");
    link.href = data.url || "#";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `♫ ${songTitle} · ${data.artist}`;

    out.replaceChildren(link);

    /* CASE 1: currently playing */
    if (data.is_playing) {
      label.textContent = "now playing";

      out.appendChild(link);
      delete out.dataset.playedAt;

      return;
    }

    /* CASE 2: not playing — show last played song */
    const playedAt = data.played_at || data.last_played_at;

    if (!playedAt) {
      label.textContent = "recently played";
      out.textContent = "no recent activity";
      delete out.dataset.playedAt;

      return;
    }

    const elapsed = Date.now() - new Date(playedAt).getTime();

    /* only show songs played within the last 48 hours */
    if (
      !Number.isFinite(elapsed) ||
      elapsed < 0 ||
      elapsed > SPOTIFY_MAX_AGE
    ) {
      label.textContent = "recently played";
      out.textContent = "no recent activity";
      delete out.dataset.playedAt;

      return;
    }

    label.textContent = "recently played";
    out.dataset.playedAt = playedAt;

    const age = document.createElement("span");
    age.className = "spotify-age";
    age.textContent = ` · ${timeAgo(playedAt)}`;

    out.append(link, age);

  } catch (error) {
    console.error("Spotify error:", error);

    label.textContent = "spotify";
    out.textContent = "unavailable right now";
  }
}


/* on page load */
showMercury();
setInterval(showMercury, 1000);
showSaigon();
setInterval(showSaigon, 1000);
showSpotify();
setInterval(showSpotify, SPOTIFY_REFRESH_INTERVAL);
setInterval(updateSpotifyAge, 60000);
nodes.forEach((node) => {
  node.textContent = node.textContent.replace(
    /\{\{\s*(\w+)\s*\}\}/g,
    (match, key) => content[key] ?? match
  );
});