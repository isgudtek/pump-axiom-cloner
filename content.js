// Pump.fun Content Script - Version 2.3 (Unified + Pro Loader)
console.log("[Pump Cloner] Content Initialized.");

const currentUrl = window.location.href;

// 1. DYNAMIC PRO LOADER (Axiom Trade)
// Asks the background script to load the pro module if it exists and user is PRO.
function checkProLoad() {
    if (window.location.href.includes("axiom.trade")) {
        chrome.storage.local.get(['isPro'], (result) => {
            if (result.isPro) {
                console.log("[Pump Cloner] Pro status verified. Loading module...");
                chrome.runtime.sendMessage({ action: "LOAD_PRO_MODULE" });
            } else {
                chrome.storage.local.get(['bannerDismissed'], (bannerResult) => {
                    if (!bannerResult.bannerDismissed) {
                        console.log("[Pump Cloner] Axiom features require unlock. Showing promo.");
                        injectAxiomPromo();
                    }
                });
            }
        });
    }
}

// Initial load
checkProLoad();

// Handle SPA navigation (Axiom is a Next.js app)
let lastUrl = window.location.href;
const urlObserver = new MutationObserver(() => {
    if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        console.log("[Pump Cloner] URL Changed detected:", lastUrl);
        setTimeout(checkProLoad, 500);
    }
});
urlObserver.observe(document, { subtree: true, childList: true });

// 2. MAIN PUMP.FUN LOGIC
if (currentUrl.includes("pump.fun")) {
    if (currentUrl.includes("/coin/")) {
        injectSinglePageButton();
    } else if (currentUrl.includes("/create")) {
        prefillForm();
    } else {
        injectListButtons();
    }

    const observer = new MutationObserver((mutations) => {
        const needsUpdate = mutations.some(m =>
            m.addedNodes.length > 0 ||
            (m.type === 'attributes' && m.attributeName === 'class')
        );
        if (needsUpdate) {
            if (window.location.href.includes("/coin/")) {
                injectSinglePageButton();
            } else if (!window.location.href.includes("/create")) {
                injectListButtons();
            }
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
    });
}

function injectSinglePageButton() {
    if (document.querySelector('.pump-cloner-btn-single')) return;
    const terminalBtn = Array.from(document.querySelectorAll('a')).find(a => a.textContent.includes('View on Terminal'));
    if (!terminalBtn) return;
    const container = terminalBtn.parentElement;
    if (!container) return;
    const btn = document.createElement('button');
    btn.className = 'pump-cloner-btn pump-cloner-btn-single';
    btn.innerHTML = `🚀`;
    btn.title = "Clone to Pump.fun";
    btn.style.minWidth = "32px";
    btn.style.width = "32px";
    btn.style.height = "32px";
    btn.style.padding = "0";
    btn.style.fontSize = "16px";
    btn.style.borderRadius = "8px";
    btn.style.border = "1px solid black";
    btn.style.marginLeft = "10px";
    btn.style.marginTop = "0";
    btn.addEventListener('click', async () => {
        const originalText = btn.innerHTML;
        btn.innerHTML = `⏳`;
        btn.disabled = true;
        try {
            const data = scrapeSinglePageData();
            await cloneTokenData(data, true);
            btn.innerHTML = `✅`;
            btn.style.backgroundColor = "#10b981";
            setTimeout(() => { window.open('https://pump.fun/create', '_blank'); }, 400);
        } catch (err) {
            console.error('[Pump Cloner] Error:', err);
            btn.innerHTML = `❌`;
            btn.disabled = false;
        }
        setTimeout(() => {
            btn.innerHTML = originalText;
            btn.style.backgroundColor = "";
            btn.disabled = false;
        }, 3000);
    });
    container.appendChild(btn);
}

function injectListButtons() {
    const tokens = document.querySelectorAll('a.group.flex.transform-gpu.gap-4');
    tokens.forEach(token => {
        if (token.querySelector('.pump-cloner-btn')) return;
        const imgContainer = token.querySelector('div.relative.h-32.w-32') || token.querySelector('div.relative.h-24.w-24') || token.children[0];
        if (!imgContainer) return;
        const btn = document.createElement('button');
        btn.className = 'pump-cloner-btn';
        btn.innerHTML = `🚀`;
        btn.title = "Clone to Pump.fun";
        btn.style.position = "absolute";
        btn.style.top = "4px";
        btn.style.right = "4px";
        btn.style.zIndex = "100";
        btn.style.minWidth = "24px";
        btn.style.width = "24px";
        btn.style.height = "24px";
        btn.style.padding = "0";
        btn.style.fontSize = "12px";
        btn.style.borderRadius = "4px";
        btn.style.border = "1px solid black";
        btn.style.backgroundColor = "rgba(0, 0, 0, 0.6)";
        btn.style.backdropFilter = "blur(4px)";
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const originalText = btn.innerHTML;
            btn.innerHTML = `⏳`;
            btn.disabled = true;
            try {
                const scraped = scrapeListCardData(token);
                await cloneTokenData(scraped, false);
                btn.innerHTML = `✅`;
                btn.style.backgroundColor = "#10b981";
                setTimeout(() => { window.open('https://pump.fun/create', '_blank'); }, 400);
            } catch (err) {
                console.error('[Pump Cloner] Error:', err);
                btn.innerHTML = `❌`;
                btn.disabled = false;
            }
            setTimeout(() => {
                btn.innerHTML = originalText;
                btn.style.backgroundColor = "rgba(0, 0, 0, 0.6)";
                btn.disabled = false;
            }, 3000);
        });
        imgContainer.appendChild(btn);
    });
}

function scrapeSinglePageData() {
    const pTags = Array.from(document.querySelectorAll('p'));
    const nameEl = document.querySelector('h1') || document.querySelector('.font-bold.text-xl');
    const nameText = nameEl ? nameEl.innerText.trim() : "";
    const tickerEl = document.querySelector('.text-muted-foreground') || pTags.find(p => p.innerText.includes('$'));
    const tickerText = tickerEl ? tickerEl.innerText.replace('$', '').trim() : "";
    const twitter = document.querySelector('a[href*="x.com"], a[href*="twitter.com"]')?.href || "";
    const telegram = document.querySelector('a[href*="t.me"]')?.href || "";
    const website = Array.from(document.querySelectorAll('a[target="_blank"]'))
        .find(a => a.href.startsWith('http') &&
            !a.href.includes('pump.fun') &&
            !a.href.includes('x.com') &&
            !a.href.includes('twitter.com') &&
            !a.href.includes('t.me') &&
            !a.href.includes('mexc.com') &&
            !a.href.includes('terminal') &&
            !a.href.includes('padre.gg'))?.href || "";
    const descEl = Array.from(document.querySelectorAll('div, p')).find(el =>
        (el.innerText.length > 20 && el.children.length === 0) || el.innerText.includes('No description...')
    );
    const description = descEl ? descEl.innerText.trim() : "";
    const imgEl = document.querySelector('img.h-full.w-full.object-contain.transition-all.duration-300') ||
        document.querySelector('img.object-contain');
    const imageUrl = imgEl ? imgEl.src : "";
    return { name: nameText, ticker: tickerText, description: description, imageUrl: imageUrl, socials: { twitter, telegram, website } };
}

function scrapeListCardData(tokenElement) {
    const pTags = Array.from(tokenElement.querySelectorAll('p'));
    let imgEl = tokenElement.querySelector('img.aspect-square') || tokenElement.querySelector('img');
    let imageUrl = imgEl ? imgEl.src : "";
    const nameEl = tokenElement.querySelector('p.font-semibold') || pTags[0];
    const tickerEl = tokenElement.querySelector('p.text-muted-foreground') || pTags[1];
    let description = "";
    const nameText = nameEl ? nameEl.innerText.trim() : "";
    const tickerText = tickerEl ? tickerEl.innerText.trim() : "";
    const candidates = pTags.filter(p => {
        const t = p.innerText.trim();
        return t !== nameText && t !== tickerText && t.length > 5;
    });
    if (candidates.length > 0) {
        description = candidates.reduce((a, b) => a.length > b.innerText.length ? a : b.innerText, "");
    }
    return { name: nameText, ticker: tickerText, description: description, imageUrl: imageUrl, coinUrl: tokenElement.href };
}

function prefillForm() {
    chrome.storage.local.get(['scrapedToken'], async (result) => {
        if (!result.scrapedToken) return;
        const data = result.scrapedToken;
        const nameInput = await waitForElement('input#name');
        if (!nameInput) return;
        setReactValue(nameInput, data.name);
        if (data.ticker) setReactValue(document.querySelector('input#ticker'), data.ticker);
        if (data.description) setReactValue(document.querySelector('textarea'), data.description);
        if (data.socials && (data.socials.twitter || data.socials.telegram || data.socials.website)) {
            const btns = Array.from(document.querySelectorAll('button'));
            const toggle = btns.find(b => b.textContent.includes('Add social links'));
            if (toggle) {
                toggle.click();
                await new Promise(r => setTimeout(r, 300));
                if (data.socials.website) setReactValue(document.querySelector('input#website'), data.socials.website);
                if (data.socials.twitter) setReactValue(document.querySelector('input#twitter'), data.socials.twitter);
                if (data.socials.telegram) setReactValue(document.querySelector('input#telegram'), data.socials.telegram);
            }
        }
        if (data.imageBase64) {
            const fileInput = document.querySelector('input[type="file"]');
            if (fileInput) {
                try {
                    const blob = await (await fetch(data.imageBase64)).blob();
                    const file = new File([blob], data.imageName, { type: data.imageType });
                    const dt = new DataTransfer();
                    dt.items.add(file);
                    fileInput.files = dt.files;
                    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
                } catch (e) { console.error(e); }
            }
        }
        setTimeout(() => chrome.storage.local.remove(['scrapedToken']), 5000);
    });
}

function injectAxiomPromo() {
    if (document.querySelector('.pump-cloner-pro-banner')) return;
    const banner = document.createElement('div');
    banner.className = 'pump-cloner-pro-banner';
    banner.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 20px; position: relative;">
            <div style="display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 20px;">🚀</span>
                <div>
                    <div style="font-weight: 800; font-size: 14px; color: white;">Axiom Module Locked</div>
                    <div style="font-size: 12px; color: rgba(255,255,255,0.6);">Unlock to use on Axiom Trade pages.</div>
                </div>
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
                <button id="unlockAxiomBtn" style="background: #ff007f; color: white; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 12px; white-space: nowrap;">
                    Unlock for 0.2 SOL
                </button>
                <button id="closeAxiomBanner" style="background: transparent; color: rgba(255,255,255,0.4); border: none; cursor: pointer; font-size: 18px; padding: 0 4px; display: flex; align-items: center; justify-content: center;">&times;</button>
            </div>
        </div>
    `;
    Object.assign(banner.style, {
        position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)',
        background: 'rgba(15, 17, 20, 0.95)', backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255, 0, 127, 0.3)', borderRadius: '16px',
        padding: '16px 24px', zIndex: '10000', boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
        width: 'max-content', fontFamily: 'system-ui, sans-serif'
    });
    document.body.appendChild(banner);
    document.getElementById('unlockAxiomBtn').addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: "OPEN_UNLOCK_PAGE" });
    });
    document.getElementById('closeAxiomBanner').addEventListener('click', () => {
        banner.remove();
        chrome.storage.local.set({ 'bannerDismissed': true });
    });
}
