// --- CONFIGURAÇÕES ---
const CONFIG = {
    btn: {
        text: "COPIAR PARA EXCEL"
    },
    timeouts: {
        scrollDelay: 800,
        winCopyDelay: 500,
        btnReset: 3000
    }
};

let isEnabled = true;

// Lê o estado inicial correto usando a chave "enabled" do seu popup
chrome.storage.local.get(['enabled'], (result) => {
    isEnabled = result.enabled === true;
    tryInject();
});

// Ouve as alterações da chave "enabled" em tempo real
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) {
        isEnabled = changes.enabled.newValue;
        const btn = document.getElementById('copy-bi-btn');
        if (!isEnabled && btn) {
            btn.remove();
        } else if (isEnabled) {
            tryInject();
        }
    }
});

function tryInject() {
    if (!isEnabled) return;

    if (document.querySelector('[role="grid"]')) {
        if (document.getElementById('copy-bi-btn')) return;

        const btn = document.createElement("button");
        btn.id = "copy-bi-btn";
        btn.innerText = CONFIG.btn.text;
        document.body.appendChild(btn);

        btn.addEventListener("click", async () => {
            btn.innerText = "PROCESSANDO...";
            btn.classList.add('processing');
            
            const scrollContainer = document.querySelector('.mid-viewport') || document.querySelector('[role="grid"]')?.closest('[style*="overflow"]');
            
            if (!scrollContainer) {
                alert("Tabela não encontrada.");
                btn.innerText = CONFIG.btn.text;
                btn.classList.remove('processing');
                return;
            }

            try {
                const headerMap = Array.from(document.querySelectorAll('[role="columnheader"]'))
                    .map(h => ({ text: h.innerText.replace(/\u00A0/g, ' ').trim(), colIndex: h.getAttribute("aria-colindex") }))
                    .filter(h => h.text !== "" && h.text !== "Seleção de Linha");

                const dataSet = new Set();
                let lastScrollHeight = -1;

                while (true) {
                    document.querySelectorAll('[role="row"]').forEach(row => {
                        const cells = Array.from(row.querySelectorAll('[role="gridcell"]'));
                        if (cells.length === 0) return;
                        let rowObj = {};
                        cells.forEach(c => rowObj[c.getAttribute("aria-colindex")] = c.innerText.replace(/\u00A0/g, ' ').trim());
                        const filteredRow = headerMap.map(h => rowObj[h.colIndex] || "");
                        if (filteredRow.join('').length > 0) dataSet.add(filteredRow.join('\t'));
                    });
                    scrollContainer.scrollTop += scrollContainer.clientHeight;
                    await new Promise(r => setTimeout(r, CONFIG.timeouts.scrollDelay));
                    if (scrollContainer.scrollTop === lastScrollHeight) break;
                    lastScrollHeight = scrollContainer.scrollTop;
                }

                scrollContainer.scrollTop = 0;
                const sortedRows = Array.from(dataSet).map(s => s.split('\t')).sort((a, b) => {
                    const aIsTotal = (a[0] || "").toLowerCase().includes('total');
                    const bIsTotal = (b[0] || "").toLowerCase().includes('total');
                    return aIsTotal ? 1 : bIsTotal ? -1 : (a[0] || "").localeCompare(b[0] || "");
                });

                let htmlTable = `<table id="data-table" border="1"><thead><tr>`;
                headerMap.forEach(h => htmlTable += `<th>${h.text}</th>`);
                htmlTable += `</tr></thead><tbody>`;
                sortedRows.forEach(row => {
                    htmlTable += `<tr>` + row.map(cell => `<td>${cell}</td>`).join('') + `</tr>`;
                });
                htmlTable += `</tbody></table>`;

                const win = window.open("", "_blank", "width=200,height=200");
                win.document.write(`<html><body>${htmlTable}</body></html>`);
                
                win.setTimeout(() => {
                    const table = win.document.getElementById('data-table');
                    const range = win.document.createRange();
                    range.selectNode(table);
                    win.getSelection().removeAllRanges();
                    win.getSelection().addRange(range);
                    win.document.execCommand('copy');
                    win.getSelection().removeAllRanges();
                    win.close(); 
                }, CONFIG.timeouts.winCopyDelay);

                btn.classList.remove('processing');
                btn.classList.add('success');
                btn.innerText = "COPIADO! (CTRL+V)";
                
                setTimeout(() => { 
                    btn.classList.remove('success');
                    btn.innerText = CONFIG.btn.text; 
                }, CONFIG.timeouts.btnReset);

            } catch (e) {
                alert("Erro: " + e.message);
                btn.classList.remove('processing');
                btn.classList.add('error');
                btn.innerText = CONFIG.btn.text;
                setTimeout(() => btn.classList.remove('error'), 3000);
            }
        });
    }
}

const observer = new MutationObserver(tryInject);
observer.observe(document.body, { childList: true, subtree: true });
tryInject();