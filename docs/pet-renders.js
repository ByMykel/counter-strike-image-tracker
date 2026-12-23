const base = "https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/main/static/pets/";
document.getElementById("pets").innerHTML = window.STATUS.pets
    .map(f => `<a href="${base + f}" target="_blank" rel="noopener"><img loading="lazy" alt="" src="${base + f}">${f}</a>`)
    .join("");
