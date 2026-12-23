document.addEventListener("DOMContentLoaded", async () => {
  const container = document.getElementById("github-repos-container");
  if (!container) return;

  const username = container.dataset.username;
  const perPage = Number(container.dataset.perPage) || 12;

  const S = "/";
  const proto = "https:" + S + S;
  const apiHost = ["api", "github", "com"].join(".");
  const pinnedHost = ["gh-pinned-repos", "egoist", "dev"].join(".");
  const webHost = ["github", "com"].join(".");

  const LANG_COLORS = {
    JavaScript: "#f1e05a",
    TypeScript: "#3178c6",
    Python: "#3572A5",
    PHP: "#4F5D95",
    HTML: "#e34c26",
    CSS: "#563d7c",
    SCSS: "#c6538c",
    Shell: "#89e051",
    Bash: "#89e051",
    PowerShell: "#012456",
    Ruby: "#701516",
    Go: "#00ADD8",
    Rust: "#dea584",
    Java: "#b07219",
    "C#": "#178600",
    "C++": "#f34b7d",
    C: "#555555",
    Vue: "#41b883",
    Dockerfile: "#384d54",
    Lua: "#000080",
    Dart: "#00B4AB",
    Kotlin: "#A97BFF",
    Swift: "#F05138",
    R: "#198CE7"
  };

  const searchInput = document.getElementById("repo-search");
  const statusPills = document.getElementById("status-pills");
  const langPills = document.getElementById("lang-pills");
  const topicPills = document.getElementById("topic-pills");

  let allRepos = [];
  let pinnedNames = [];
  let currentPage = 1;

  const state = { status: "all", lang: "", topic: "" };

  const bindPillGroup = (groupEl, stateKey) => {
    groupEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".repo-filter-btn");
      if (!btn) return;
      groupEl.querySelectorAll(".repo-filter-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state[stateKey] = btn.dataset.val;
      currentPage = 1;
      updateView();
    });
  };

  const fetchAllRepos = async (user) => {
    let repos = [];
    let page = 1;
    while (true) {
      const url = [proto + apiHost, "users", user, "repos"].join(S) + `?per_page=100&page=${page}&sort=updated`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
      const batch = await res.json();
      repos = repos.concat(batch);
      if (batch.length < 100) break;
      page++;
    }
    return repos.filter(r => !r.fork);
  };

  const fetchPinnedNames = async (user) => {
    try {
      const url = proto + pinnedHost + S + `?username=${user}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data.map(item => item.repo.toLowerCase()) : [];
    } catch {
      return [];
    }
  };

  const renderCards = (list, isPinned = false) => {
    if (!list.length) return "";
    return `<div class="repo-grid">${list.map(repo => {
      const langColor = LANG_COLORS[repo.language] || "#8b949e";
      return `
        <div class="repo-card ${isPinned ? "pinned" : ""}">
          <div>
            <div class="repo-card-header">
              <a class="repo-card-title" href="${repo.html_url}" target="_blank" rel="noopener">${repo.name}</a>
              ${isPinned ? `<span class="repo-pill"><i class="fas fa-thumbtack"></i> Pinned</span>` : ""}
            </div>
            <div class="repo-desc">${repo.description || "No description provided."}</div>
            ${repo.topics && repo.topics.length ? `
              <div class="repo-tags">
                ${repo.topics.map(t => `<span class="repo-pill clickable ${state.topic === t ? "active" : ""}" data-topic="${t}">#${t}</span>`).join("")}
              </div>
            ` : ""}
          </div>
          <div class="repo-meta">
            <div class="repo-stats">
              <span class="repo-stat-item" title="Stars"><i class="far fa-star"></i> ${repo.stargazers_count}</span>
              <span class="repo-stat-item" title="Forks"><i class="fas fa-code-branch"></i> ${repo.forks_count}</span>
            </div>
            <span class="repo-lang">
              ${repo.language
                ? `<span class="repo-lang-dot" style="background-color: ${langColor};"></span>${repo.language}`
                : `<span class="repo-lang-dot" style="background-color: #8b949e;"></span>Other`}
            </span>
          </div>
        </div>
      `;
    }).join("")}</div>`;
  };

  const updateView = () => {
    const q = searchInput.value.trim().toLowerCase();
    const isFiltering = q || state.lang || state.topic || state.status !== "all";

    const filtered = allRepos.filter(r => {
      if (state.status === "active" && r.archived) return false;
      if (state.status === "archived" && !r.archived) return false;
      if (state.lang && r.language !== state.lang) return false;
      if (state.topic && !(r.topics || []).includes(state.topic)) return false;
      if (q) {
        const hay = `${r.name} ${r.description || ""} ${(r.topics || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));

    let html = "";
    let mainList = filtered;

    if (!isFiltering && pinnedNames.length) {
      const pinnedList = pinnedNames
        .map(name => filtered.find(r => r.name.toLowerCase() === name))
        .filter(Boolean);
      if (pinnedList.length) {
        html += `<h2>Pinned (${pinnedList.length})</h2>${renderCards(pinnedList, true)}`;
        mainList = filtered.filter(r => !pinnedNames.includes(r.name.toLowerCase()));
      }
    }

    const totalPages = Math.max(1, Math.ceil(mainList.length / perPage));
    if (currentPage > totalPages) currentPage = totalPages;
    const start = (currentPage - 1) * perPage;
    const pageItems = mainList.slice(start, start + perPage);

    const active = pageItems.filter(r => !r.archived);
    const archived = pageItems.filter(r => r.archived);

    if (state.status !== "archived" && active.length) {
      html += `<h2>Active (${mainList.filter(r => !r.archived).length})</h2>${renderCards(active)}`;
    }
    if (state.status !== "active" && archived.length) {
      html += `<h2>Archived (${mainList.filter(r => r.archived).length})</h2>${renderCards(archived)}`;
    }

    if (totalPages > 1) {
      html += `
        <div class="repo-pagination">
          <button id="repo-prev" ${currentPage === 1 ? "disabled" : ""}>← Previous</button>
          <span>Page ${currentPage} of ${totalPages}</span>
          <button id="repo-next" ${currentPage === totalPages ? "disabled" : ""}>Next →</button>
        </div>
      `;
    }

    container.innerHTML = html || "<p>No repositories match your filters.</p>";

    const prevBtn = document.getElementById("repo-prev");
    const nextBtn = document.getElementById("repo-next");
    if (prevBtn) prevBtn.addEventListener("click", () => { currentPage--; updateView(); window.scrollTo({ top: 0, behavior: "smooth" }); });
    if (nextBtn) nextBtn.addEventListener("click", () => { currentPage++; updateView(); window.scrollTo({ top: 0, behavior: "smooth" }); });
  };

  try {
    const [repos, pinned] = await Promise.all([
      fetchAllRepos(username),
      fetchPinnedNames(username)
    ]);
    allRepos = repos;
    pinnedNames = pinned;

    const langs = [...new Set(allRepos.map(r => r.language).filter(Boolean))].sort();
    langs.forEach(l => langPills.insertAdjacentHTML("beforeend", `<button type="button" class="repo-filter-btn" data-val="${l}">${l}</button>`));

    const topics = [...new Set(allRepos.flatMap(r => r.topics || []))].sort();
    if (topics.length) {
      topicPills.style.display = "flex";
      topics.forEach(t => topicPills.insertAdjacentHTML("beforeend", `<button type="button" class="repo-filter-btn" data-val="${t}">#${t}</button>`));
    }

    bindPillGroup(statusPills, "status");
    bindPillGroup(langPills, "lang");
    bindPillGroup(topicPills, "topic");

    container.addEventListener("click", (e) => {
      const tag = e.target.closest(".repo-pill.clickable");
      if (!tag) return;
      const chosen = tag.dataset.topic;
      state.topic = state.topic === chosen ? "" : chosen;

      topicPills.querySelectorAll(".repo-filter-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.val === state.topic);
      });

      currentPage = 1;
      updateView();
    });

    searchInput.addEventListener("input", () => {
      currentPage = 1;
      updateView();
    });

    updateView();
  } catch (err) {
    const profileLink = [proto + webHost, username].join(S);
    container.innerHTML = `<p>Unable to load repositories right now. View them on <a href="${profileLink}">GitHub</a>.</p>`;
  }
});
