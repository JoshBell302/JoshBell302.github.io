(() => {
    const CHANGELOG_URL = "/CHANGELOG.md"; // Update if your file lives elsewhere
    const targetEl = document.getElementById("changelogText");

    function parseReleases(markdown) {
        const lines = markdown.replace(/\r\n/g, "\n").split("\n");
        const releases = [];
        let current = null;

        for (const rawLine of lines) {
            const line = rawLine.trim();

            // Matches: ## Version 4.1.2 (December 30th 2026)
            const versionMatch = line.match(/^##\s+Version\s+([^\s(]+)\s*\(([^)]+)\)/i);
            if (versionMatch) {
                current = {
                    version: versionMatch[1].trim(),
                    date: versionMatch[2].trim(),
                    isMajor: /^\d+\.0\.0$/.test(versionMatch[1].trim()),
                    items: []
                };
                releases.push(current);
                continue;
            }

            // Matches: - Added ...
            const bulletMatch = line.match(/^[-*]\s+(.+)$/);
            if (bulletMatch && current) {
                current.items.push(bulletMatch[1].trim());
            }
        }

        return releases;
    }

    function renderCards(releases) {
        targetEl.classList.remove("changelog-text");
        targetEl.classList.add("changelog-feed");
        targetEl.textContent = "";

        for (const rel of releases) {
            const card = document.createElement("article");
            card.className = `release-card${rel.isMajor ? " release-card--major" : ""}`;

            const header = document.createElement("div");
            header.className = "release-header";

            const h2 = document.createElement("h2");
            h2.className = "release-version";
            h2.textContent = `Version ${rel.version}`;

            const time = document.createElement("time");
            time.className = "release-date";
            time.textContent = rel.date;

            header.append(h2, time);
            card.appendChild(header);

            const ul = document.createElement("ul");
            ul.className = "release-list";

            for (const item of rel.items) {
                const li = document.createElement("li");
                li.textContent = item;
                ul.appendChild(li);
            }

            card.appendChild(ul);
            targetEl.appendChild(card);
        }
    }

    async function loadChangelog() {
        if (!targetEl) return;

        try {
            const response = await fetch(CHANGELOG_URL, { cache: "no-cache" });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const markdown = await response.text();
            const releases = parseReleases(markdown);

            if (releases.length === 0) {
                targetEl.classList.add("changelog-text");
                targetEl.textContent = markdown;
                return;
            }

            renderCards(releases);
        } catch (err) {
            targetEl.classList.add("changelog-text");
            targetEl.textContent = `Could not load ${CHANGELOG_URL}: ${err.message}`;
        }
    }

    loadChangelog();
})();