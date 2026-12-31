(() => {
    const CHANGELOG_URL = "/CHANGELOG.md";
    const targetEl = document.getElementById("changelogText");
    const KEYWORD_RULES = [
        { pattern: /\bHotfix\b/gi, className: "cl-hotfix" }
    ];

    // Parses the Changelog file into usable lists for the HTML
    function parseReleases(markdown) {
        // Adjust the Changelogs special marks
        const lines = markdown.replace(/\r\n/g, "\n").split("\n");
        const releases = [];
        let current = null;

        for (const rawLine of lines) {
            // Parse the information from the line into release and add to the list
            const line = rawLine.trim();
            const versionMatch = line.match(/^##\s+Version\s+([^\s(]+)\s*\(([^)]+)\)/i);
            if (versionMatch) {
                current = {
                    version: versionMatch[1].trim(),
                    date: versionMatch[2].trim(),
                    isMajor: /^\d+\.0\.0$/.test(versionMatch[1].trim()), // If it is a x.0.0 release add special flag
                    items: []
                };
                releases.push(current);
                continue;
            }

            // Add bulleted items to their release
            const bulletMatch = line.match(/^[-*]\s+(.+)$/);
            if (bulletMatch && current) {
                current.items.push(bulletMatch[1].trim());
            }
        }

        return releases;
    }

    function appendHighlightedText(parentEl, text) {
        // Combine all of the rules into one Regex variable so everything can be done in a single scan
        const combined = new RegExp(
            KEYWORD_RULES.map((r) => `(${r.pattern.source})`).join("|"),
            "gi"
        );

        let lastIndex = 0;
        let match;

        while ((match = combined.exec(text)) !== null) {
            // Keep the text before the current
            if (match.index > lastIndex) {
                parentEl.appendChild(
                    document.createTextNode(text.slice(lastIndex, match.index))
                );
            }

            // If a match to one of the rules is found then grab the rule so the correct class is applied
            const matchedText = match[0];
            const rule = KEYWORD_RULES.find((r) =>
                new RegExp(`^${r.pattern.source}$`, "i").test(matchedText)
            );

            // Have only that matched word found gain the class trait
            const span = document.createElement("span");
            span.className = `cl-keyword ${rule ? rule.className : ""}`;
            span.textContent = matchedText;
            parentEl.appendChild(span);

            lastIndex = combined.lastIndex;
        }

        // Add the remaining text
        if (lastIndex < text.length) {
            parentEl.appendChild(document.createTextNode(text.slice(lastIndex)));
        }
    }

    function renderCards(releases) {
        // Remove the text style and adjust to use the card style
        targetEl.classList.remove("changelog-text");
        targetEl.classList.add("changelog-feed");
        targetEl.textContent = "";

        for (const rel of releases) {
            // Create the Release cards elements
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

            // Add the bullets to the card
            const ul = document.createElement("ul");
            ul.className = "release-list";

            for (const item of rel.items) {
                const li = document.createElement("li");
                appendHighlightedText(li, item);
                ul.appendChild(li);
            }

            card.appendChild(ul);
            targetEl.appendChild(card);
        }
    }

    async function loadChangelog() {
        if (!targetEl) return;

        // Grabs only everytime to avoid cached logs
        try {
            const response = await fetch(CHANGELOG_URL, { cache: "no-cache" });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const markdown = await response.text();
            const releases = parseReleases(markdown);

            // If no version match then give the raw data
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