const host = document.querySelector("#platforms");

fetch("donate.config.json", { cache: "no-store" })
  .then((response) => response.json())
  .then((platforms) => {
    if (!host || !Array.isArray(platforms) || platforms.length === 0) return;
    const heading = document.createElement("h2");
    heading.textContent = "Ways to contribute";
    host.append(heading);
    for (const platform of platforms) {
      const link = document.createElement("a");
      link.href = String(platform.url || "");
      link.textContent = String(platform.name || "Contribute");
      const text = document.createElement("p");
      text.append(link);
      if (platform.description) {
        text.append(document.createTextNode(" " + String(platform.description)));
      }
      host.append(text);
    }
  })
  .catch(() => {
    if (host) host.textContent = "The contribution list could not be loaded. The list below still stands.";
  });
