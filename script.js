(() => {
  "use strict";

  const movies = Array.isArray(window.MOVIES) ? window.MOVIES : [];
  const STORAGE_KEY = "doomsday-watchlist-state-v1";
  const main = document.querySelector("#main");
  const headerStatus = document.querySelector("#headerStatus");
  const toast = document.querySelector("#toast");
  let toastTimer;
  let listScrollY = 0;
  let filters = { query: "", type: "all", progress: "all", sort: "order" };

  const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  }[c]));

  const loadState = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch { return {}; }
  };
  let state = loadState();
  const saveState = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const itemState = id => state[id] || { rating: 0, watched: false, favorite: false };

  const notify = message => {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
  };

  const updateHeader = () => {
    const watched = movies.filter(m => itemState(m.id).watched).length;
    const rated = movies.filter(m => itemState(m.id).rating > 0).length;
    headerStatus.innerHTML = `<strong>${watched}</strong> gesehen &nbsp;·&nbsp; <strong>${rated}</strong> bewertet`;
  };

  const runTransition = update => {
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.startViewTransition(update);
    } else update();
  };

  const getFilteredMovies = () => {
    const query = filters.query.trim().toLocaleLowerCase("de");
    const items = movies.filter(movie => {
      const s = itemState(movie.id);
      const matchesQuery = !query || [movie.title, movie.type, movie.platform, movie.duration].join(" ").toLocaleLowerCase("de").includes(query);
      const matchesType = filters.type === "all" || movie.type === filters.type;
      const matchesProgress = filters.progress === "all" ||
        (filters.progress === "watched" && s.watched) ||
        (filters.progress === "unwatched" && !s.watched) ||
        (filters.progress === "favorites" && s.favorite) ||
        (filters.progress === "rated" && s.rating > 0);
      return matchesQuery && matchesType && matchesProgress;
    });
    return items.sort((a, b) => {
      if (filters.sort === "title") return a.title.localeCompare(b.title, "de");
      if (filters.sort === "rating") return itemState(b.id).rating - itemState(a.id).rating || a.id - b.id;
      if (filters.sort === "duration") return durationMinutes(b.duration) - durationMinutes(a.duration);
      return a.id - b.id;
    });
  };

  const durationMinutes = value => {
    const h = Number((value.match(/(\d+)\s*h/) || [0,0])[1]);
    const m = Number((value.match(/(\d+)\s*m/) || [0,0])[1]);
    return h * 60 + m;
  };

  const movieCard = (movie, index) => {
    const s = itemState(movie.id);
    const flags = [
      s.rating ? `<span class="flag rating" title="${s.rating} von 5 Sternen">★ ${s.rating}</span>` : "",
      s.watched ? `<span class="flag" title="Gesehen">✓</span>` : "",
      s.favorite ? `<span class="flag" title="Favorit">♥</span>` : ""
    ].join("");
    return `<article class="card" style="--i:${index}">
      <button class="poster-button" type="button" data-open="${escapeHtml(movie.slug)}" aria-label="Details zu ${escapeHtml(movie.title)} öffnen">
        <img src="${escapeHtml(movie.poster)}" alt="Poster: ${escapeHtml(movie.title)}" loading="lazy" width="600" height="900" style="view-transition-name:poster-${movie.id}">
        <span class="card-flags">${flags}</span>
      </button>
      <div class="card-body">
        <div class="card-kicker"><span>#${String(movie.id).padStart(2,"0")}</span><span>${escapeHtml(movie.type)}</span></div>
        <h2>${escapeHtml(movie.title)}</h2>
        <p class="card-meta">${escapeHtml(movie.platform)} · ${escapeHtml(movie.duration)}</p>
      </div>
    </article>`;
  };

  const renderHome = ({ preserveFocus = false } = {}) => {
    const items = getFilteredMovies();
    const watched = movies.filter(m => itemState(m.id).watched).length;
    const favorites = movies.filter(m => itemState(m.id).favorite).length;
    const rated = movies.filter(m => itemState(m.id).rating > 0).length;
    const types = [...new Set(movies.map(m => m.type))];

    main.innerHTML = `<section class="home">
      <div class="hero">
        <div>
          <p class="eyebrow">Die Chronologie beginnt</p>
          <h1>Meine <span>Doomsday</span> Watchlist</h1>
          <p class="hero-copy">75 Filme, Serien und Szenen. Klicke auf ein Cover, öffne die große Detailansicht und vergib deine persönliche Sternebewertung.</p>
        </div>
        <div class="hero-stats" aria-label="Watchlist-Statistik">
          <div class="stat"><strong>${movies.length}</strong><span>Einträge</span></div>
          <div class="stat"><strong>${watched}</strong><span>Gesehen</span></div>
          <div class="stat"><strong>${rated}</strong><span>Bewertet</span></div>
          <div class="stat"><strong>${favorites}</strong><span>Favoriten</span></div>
        </div>
      </div>

      <div class="controls" aria-label="Filter und Sortierung">
        <div class="field">
          <label for="search">Watchlist durchsuchen</label><span class="search-icon" aria-hidden="true">⌕</span>
          <input id="search" type="search" placeholder="Titel, Anbieter oder Laufzeit …" value="${escapeHtml(filters.query)}" autocomplete="off">
        </div>
        <div class="field"><label for="typeFilter">Art</label><select id="typeFilter">
          <option value="all">Alle Arten</option>${types.map(t => `<option value="${escapeHtml(t)}" ${filters.type === t ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
        </select></div>
        <div class="field"><label for="progressFilter">Status</label><select id="progressFilter">
          <option value="all" ${filters.progress === "all" ? "selected" : ""}>Alle Status</option>
          <option value="unwatched" ${filters.progress === "unwatched" ? "selected" : ""}>Noch offen</option>
          <option value="watched" ${filters.progress === "watched" ? "selected" : ""}>Gesehen</option>
          <option value="favorites" ${filters.progress === "favorites" ? "selected" : ""}>Favoriten</option>
          <option value="rated" ${filters.progress === "rated" ? "selected" : ""}>Bewertet</option>
        </select></div>
        <div class="field"><label for="sort">Sortierung</label><select id="sort">
          <option value="order" ${filters.sort === "order" ? "selected" : ""}>Reihenfolge</option>
          <option value="title" ${filters.sort === "title" ? "selected" : ""}>Titel A–Z</option>
          <option value="rating" ${filters.sort === "rating" ? "selected" : ""}>Beste Bewertung</option>
          <option value="duration" ${filters.sort === "duration" ? "selected" : ""}>Längste zuerst</option>
        </select></div>
      </div>
      <div class="result-line"><span id="resultCount">${items.length} von ${movies.length} Einträgen</span><button class="text-button" id="resetFilters" type="button">Filter zurücksetzen</button></div>
      <div class="movie-grid" id="movieGrid">${items.length ? items.map(movieCard).join("") : `<div class="empty"><strong>Nichts gefunden</strong>Ändere die Suche oder setze die Filter zurück.</div>`}</div>
    </section>`;

    bindHomeEvents();
    updateHeader();
    if (!preserveFocus) window.scrollTo({ top: listScrollY, behavior: "instant" });
  };

  const refreshGrid = () => {
    const grid = document.querySelector("#movieGrid");
    const count = document.querySelector("#resultCount");
    if (!grid || !count) return;
    const items = getFilteredMovies();
    grid.innerHTML = items.length ? items.map(movieCard).join("") : `<div class="empty"><strong>Nichts gefunden</strong>Ändere die Suche oder setze die Filter zurück.</div>`;
    count.textContent = `${items.length} von ${movies.length} Einträgen`;
    bindCardEvents();
  };

  const bindCardEvents = () => {
    document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => {
      listScrollY = window.scrollY;
      const slug = button.dataset.open;
      runTransition(() => { location.hash = `#/film/${encodeURIComponent(slug)}`; });
    }));
  };

  const bindHomeEvents = () => {
    bindCardEvents();
    const search = document.querySelector("#search");
    search.addEventListener("input", e => { filters.query = e.target.value; refreshGrid(); });
    document.querySelector("#typeFilter").addEventListener("change", e => { filters.type = e.target.value; refreshGrid(); });
    document.querySelector("#progressFilter").addEventListener("change", e => { filters.progress = e.target.value; refreshGrid(); });
    document.querySelector("#sort").addEventListener("change", e => { filters.sort = e.target.value; refreshGrid(); });
    document.querySelector("#resetFilters").addEventListener("click", () => {
      filters = { query: "", type: "all", progress: "all", sort: "order" };
      renderHome();
      document.querySelector("#search").focus();
    });
  };

  const renderDetail = movie => {
    const s = itemState(movie.id);
    const stars = [1,2,3,4,5].map(value => `<button class="star ${value <= s.rating ? "active" : ""}" type="button" data-rating="${value}" aria-label="${value} ${value === 1 ? "Stern" : "Sterne"}" aria-pressed="${value <= s.rating}">★</button>`).join("");
    main.innerHTML = `<section class="detail">
      <a class="back" href="#/" id="backToList">← Zurück zur Watchlist</a>
      <div class="detail-grid">
        <div class="detail-poster-wrap">
          <img class="detail-poster" src="${escapeHtml(movie.poster)}" alt="Poster: ${escapeHtml(movie.title)}" width="900" height="1350" style="view-transition-name:poster-${movie.id}">
          <span class="detail-number">#${String(movie.id).padStart(2,"0")}</span>
        </div>
        <div class="detail-content">
          <p class="eyebrow">Watchlist-Eintrag ${movie.id} von ${movies.length}</p>
          <h1>${escapeHtml(movie.title)}</h1>
          <div class="pills"><span class="pill">${escapeHtml(movie.type)}</span><span class="pill">${escapeHtml(movie.platform)}</span><span class="pill">${escapeHtml(movie.duration)}</span></div>
          ${movie.description ? `
            <p class="detail-description">
               ${escapeHtml(movie.description)}
            </p>
          ` : ""}
          <div class="info-grid">
            <div class="info-item"><span>Art</span><strong>${escapeHtml(movie.type)}</strong></div>
            <div class="info-item"><span>Wo</span><strong>${escapeHtml(movie.platform)}</strong></div>
            <div class="info-item"><span>Länge</span><strong>${escapeHtml(movie.duration)}</strong></div>
          </div>
          <div class="rating-panel">
            <div class="rating-top">
             <div class="rating-copy">
               <h2>Meine Bewertung</h2>
                <p>Wähle zwischen einem und fünf Sternen.</p>
              </div>

              <div>
                <div class="stars" role="group" aria-label="Sternebewertung">
                  ${stars}
                </div>

                <div class="rating-result" id="ratingResult">
                  ${s.rating ? `${s.rating} von 5 Sternen` : "Noch nicht bewertet"}
                </div>
              </div>
            </div>
          </div>

          <div class="detail-actions">
            <button class="action ${s.watched ? "active" : ""}" id="toggleWatched" type="button" aria-pressed="${s.watched}">${s.watched ? "✓ Gesehen" : "○ Als gesehen markieren"}</button>
            <button class="action ${s.favorite ? "active" : ""}" id="toggleFavorite" type="button" aria-pressed="${s.favorite}">${s.favorite ? "♥ Favorit" : "♡ Zu Favoriten"}</button>
            ${movie.source ? `<a class="action primary" href="${escapeHtml(movie.source)}" target="_blank" rel="noopener noreferrer">Mehr Informationen ↗</a>` : ""}
          </div>

          <div class="mcu-sections">

            ${movie.watchNote ? `
              <div class="watch-note">
                <h2>Wichtig!!</h2>
                <span>${escapeHtml(movie.watchNote)}</span>
              </div>
            ` : ""}

            ${movie.notice ? `
              <div class="mcu-notice">
                <h2>Hinweis beachten</h2>
                <p>${escapeHtml(movie.notice)}</p>
              </div>
            ` : ""}

            ${movie.mcuImportance ? `
              <div class="mcu-box mcu-important">
                <h2>Warum es im MCU wichtig ist</h2>
                <p>${escapeHtml(movie.mcuImportance)}</p>
              </div>
            ` : ""}

            ${movie.mcuPlacement ? `
              <div class="mcu-box">
                <h2>Wo es in das MCU passt</h2>
                <p>${escapeHtml(movie.mcuPlacement)}</p>
              </div>
            ` : ""}

          </div>
        </div>
      </div>
    </section>`;

    document.title = `${movie.title} · Doomsday Watchlist`;
    window.scrollTo({ top: 0, behavior: "instant" });
    bindDetailEvents(movie);
    updateHeader();
  };

  const bindDetailEvents = movie => {
    document.querySelector("#backToList").addEventListener("click", event => {
      event.preventDefault();
      runTransition(() => { location.hash = "#/"; });
    });
    document.querySelectorAll("[data-rating]").forEach(button => button.addEventListener("click", () => {
      const rating = Number(button.dataset.rating);
      state[movie.id] = { ...itemState(movie.id), rating };
      saveState();
      document.querySelectorAll("[data-rating]").forEach(star => {
        const active = Number(star.dataset.rating) <= rating;
        star.classList.toggle("active", active);
        star.setAttribute("aria-pressed", String(active));
      });
      document.querySelector("#ratingResult").textContent = `${rating} von 5 Sternen`;
      updateHeader();
      notify(`Bewertung gespeichert: ${rating}/5`);
    }));
    document.querySelector("#toggleWatched").addEventListener("click", event => {
      const next = !itemState(movie.id).watched;
      state[movie.id] = { ...itemState(movie.id), watched: next };
      saveState();
      event.currentTarget.classList.toggle("active", next);
      event.currentTarget.setAttribute("aria-pressed", String(next));
      event.currentTarget.textContent = next ? "✓ Gesehen" : "○ Als gesehen markieren";
      updateHeader();
      notify(next ? "Als gesehen markiert" : "Markierung entfernt");
    });
    document.querySelector("#toggleFavorite").addEventListener("click", event => {
      const next = !itemState(movie.id).favorite;
      state[movie.id] = { ...itemState(movie.id), favorite: next };
      saveState();
      event.currentTarget.classList.toggle("active", next);
      event.currentTarget.setAttribute("aria-pressed", String(next));
      event.currentTarget.textContent = next ? "♥ Favorit" : "♡ Zu Favoriten";
      updateHeader();
      notify(next ? "Zu Favoriten hinzugefügt" : "Aus Favoriten entfernt");
    });
  };

  const route = () => {
    const match = decodeURIComponent(location.hash).match(/^#\/film\/(.+)$/);
    if (match) {
      const movie = movies.find(item => item.slug === match[1]);
      if (movie) return renderDetail(movie);
    }
    document.title = "Doomsday Watchlist";
    renderHome();
  };

  window.addEventListener("hashchange", route);
  window.addEventListener("storage", () => { state = loadState(); route(); });
  route();
})();
