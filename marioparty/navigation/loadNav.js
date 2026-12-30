document.addEventListener("DOMContentLoaded", () => {
	const target = document.getElementById("siteNavigation");
	if (target) {
		// Load Navigation HTML
		fetch("/marioparty/navigation/nav.html")
			.then(res => res.text())
			.then(html => {target.innerHTML = html;})
	}
});