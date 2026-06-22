const VIBE_LABELS = {
  yearning: "yearning",
  romantic_tension: "romantic tension",
  late_night_energy: "late-night energy",
  nostalgia: "nostalgia",
  intimacy: "intimacy",
  obsession: "obsession",
  loneliness: "loneliness",
  melancholy: "melancholy",
  euphoria: "euphoria",
  defiance: "defiance",
  dreamy: "dreamy",
  grief: "grief",
};

let songs = [];
let currentMatches = [];
let highlightedIndex = -1;

const searchInput = document.getElementById("song-search");
const suggestionsEl = document.getElementById("suggestions");
const searchHint = document.getElementById("search-hint");
const selectedSection = document.getElementById("selected-section");
const selectedSongEl = document.getElementById("selected-song");
const resultsSection = document.getElementById("results-section");
const resultsGrid = document.getElementById("results-grid");
const resultsCount = document.getElementById("results-count");
const emptyState = document.getElementById("empty-state");

function formatVibe(vibe) {
  return VIBE_LABELS[vibe] ?? vibe.replaceAll("_", " ");
}

function songKey(song) {
  return `${song.title.toLowerCase()}|${song.artist.toLowerCase()}`;
}

function similarity(source, candidate) {
  const shared = source.vibes.filter((vibe) => candidate.vibes.includes(vibe));
  const union = new Set([...source.vibes, ...candidate.vibes]).size;
  const score = union === 0 ? 0 : shared.length / union;

  return {
    shared,
    score,
    overlap: shared.length,
  };
}

function findSimilarSongs(source, limit = 5) {
  const sourceKey = songKey(source);

  return songs
    .filter((song) => songKey(song) !== sourceKey)
    .map((song) => ({ song, ...similarity(source, song) }))
    .filter((entry) => entry.overlap > 0)
    .sort((a, b) => b.score - a.score || b.overlap - a.overlap)
    .slice(0, limit);
}

function renderVibes(vibes, sharedVibes = []) {
  const sharedSet = new Set(sharedVibes);

  return vibes
    .map((vibe) => {
      const sharedClass = sharedSet.has(vibe) ? " shared" : "";
      return `<span class="vibe${sharedClass}">${formatVibe(vibe)}</span>`;
    })
    .join("");
}

function renderSongCard(song, sharedVibes = []) {
  return `
    <h3 class="song-name">${song.title}</h3>
    <p class="song-meta">${song.artist}</p>
    <div class="vibe-list">${renderVibes(song.vibes, sharedVibes)}</div>
  `;
}

function renderResults(source, matches) {
  if (matches.length === 0) {
    resultsCount.textContent = "No strong matches yet — try adding more songs with overlapping vibes.";
    resultsGrid.innerHTML = `
      <p class="match-explanation">
        No other songs in the dataset share vibes with <strong>${source.title}</strong>.
        Tag more songs in <code>data/songs.json</code> to improve coverage.
      </p>
    `;
    return;
  }

  resultsCount.textContent = `${matches.length} song${matches.length === 1 ? "" : "s"} with overlapping emotions`;

  resultsGrid.innerHTML = matches
    .map(({ song, shared, score, overlap }, index) => {
      const sharedText = shared.map(formatVibe).join(" + ");
      const percent = Math.round(score * 100);

      return `
        <article class="result-card">
          <span class="result-rank">#${index + 1} match</span>
          <span class="match-score">${percent}% · ${overlap} shared</span>
          ${renderSongCard(song, shared)}
          <p class="match-explanation">
            Matched on: <strong>${sharedText}</strong>
          </p>
        </article>
      `;
    })
    .join("");
}

function selectSong(song) {
  if (!song) return;

  searchInput.value = `${song.title} — ${song.artist}`;
  suggestionsEl.classList.add("hidden");
  suggestionsEl.innerHTML = "";
  highlightedIndex = -1;
  currentMatches = [];
  searchHint.textContent = "Showing songs that evoke similar emotions.";
  searchHint.classList.remove("error");

  selectedSongEl.innerHTML = renderSongCard(song);
  selectedSection.classList.remove("hidden");
  resultsSection.classList.remove("hidden");
  emptyState.classList.add("hidden");

  renderResults(song, findSimilarSongs(song));
}

function filterSongs(query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  return songs
    .filter((song) => {
      const haystack = `${song.title} ${song.artist}`.toLowerCase();
      return haystack.includes(normalized);
    })
    .slice(0, 8);
}

function showSuggestions(matches) {
  currentMatches = matches;

  if (matches.length === 0) {
    suggestionsEl.classList.add("hidden");
    suggestionsEl.innerHTML = "";
    highlightedIndex = -1;
    return;
  }

  if (highlightedIndex >= matches.length) {
    highlightedIndex = matches.length - 1;
  }

  suggestionsEl.innerHTML = matches
    .map(
      (song, index) => `
        <li
          role="option"
          data-index="${index}"
          aria-selected="${index === highlightedIndex}"
        >
          <span class="song-title">${song.title}</span>
          <span class="song-artist">${song.artist}</span>
        </li>
      `
    )
    .join("");

  suggestionsEl.classList.remove("hidden");
}

function pickSuggestion(index) {
  if (index < 0 || index >= currentMatches.length) return;
  selectSong(currentMatches[index]);
}

searchInput.addEventListener("input", () => {
  highlightedIndex = -1;
  showSuggestions(filterSongs(searchInput.value));
});

searchInput.addEventListener("keydown", (event) => {
  const matches = filterSongs(searchInput.value);

  if (event.key === "Escape") {
    suggestionsEl.classList.add("hidden");
    highlightedIndex = -1;
    return;
  }

  if (matches.length === 0) return;

  if (event.key === "ArrowDown") {
    event.preventDefault();
    highlightedIndex = highlightedIndex >= matches.length - 1 ? 0 : highlightedIndex + 1;
    showSuggestions(matches);
    return;
  }

  if (event.key === "ArrowUp") {
    event.preventDefault();
    highlightedIndex = highlightedIndex <= 0 ? matches.length - 1 : highlightedIndex - 1;
    showSuggestions(matches);
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();
    if (highlightedIndex >= 0) {
      pickSuggestion(highlightedIndex);
    } else {
      selectSong(matches[0]);
    }
  }
});

suggestionsEl.addEventListener("mousedown", (event) => {
  const item = event.target.closest("[data-index]");
  if (!item) return;

  event.preventDefault();
  event.stopPropagation();
  pickSuggestion(Number(item.dataset.index));
});

suggestionsEl.addEventListener("click", (event) => {
  const item = event.target.closest("[data-index]");
  if (!item) return;

  event.preventDefault();
  event.stopPropagation();
  pickSuggestion(Number(item.dataset.index));
});

document.addEventListener("mousedown", (event) => {
  if (!event.target.closest(".search-wrap")) {
    suggestionsEl.classList.add("hidden");
    highlightedIndex = -1;
  }
});

function showLoadError(message) {
  searchHint.textContent = message;
  searchHint.classList.add("error");
}

async function init() {
  if (window.location.protocol === "file:") {
    showLoadError(
      "Opened as a file — songs won't load. Run: python -m http.server 8080 then open http://localhost:8080"
    );
    return;
  }

  try {
    const response = await fetch("data/songs.json");
    if (!response.ok) {
      showLoadError("Could not load data/songs.json. Check that the file exists.");
      return;
    }

    songs = await response.json();
    searchHint.textContent = `${songs.length} songs loaded. Type a title, click a result, or press Enter.`;
  } catch {
    showLoadError("Failed to load songs. Use a local server: python -m http.server 8080");
  }
}

init();
