const toggle = document.getElementById("toggle");
const status = document.getElementById("status");

function updateUI(enabled) {
    toggle.checked = enabled;
    status.textContent = enabled ? "Ativo" : "Desativado";
}

chrome.storage.local.get(["enabled"], (res) => {
    updateUI(res.enabled === true);
});

toggle.addEventListener("change", () => {
    const enabled = toggle.checked;

    chrome.storage.local.set({
        enabled: enabled
    });

    updateUI(enabled);
});