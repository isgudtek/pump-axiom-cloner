chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "FETCH_IMAGE") {
        fetchImage(request.url).then(
            (data) => sendResponse({ success: true, data: data }),
            (error) => sendResponse({ success: false, error: error.message })
        );
        return true;
    }

    if (request.action === "FETCH_SOCIALS") {
        fetchSocials(request.url).then(
            (data) => sendResponse({ success: true, data: data }),
            (error) => sendResponse({ success: false, error: error.message })
        );
        return true;
    }

    if (request.action === "FETCH_DESCRIPTION") {
        fetchDescription(request.url).then(
            (data) => sendResponse({ success: true, data: data }),
            (error) => sendResponse({ success: false, error: error.message })
        );
        return true;
    }

    if (request.action === "LOAD_PRO_MODULE") {
        chrome.scripting.executeScript({
            target: { tabId: sender.tab.id },
            files: ["pro/axiom_pro.js"]
        }).then(() => {
            console.log("[Background] Pro module injected.");
        }).catch(err => {
            console.warn("[Background] Pro module skipped (missing or error).");
        });
        return false;
    }

    if (request.action === "OPEN_UNLOCK_PAGE") {
        chrome.tabs.create({ url: "unlock.html" });
        return false;
    }
});

async function fetchDescription(url) {
    try {
        console.log("[Background] Fetching info (Name/Ticker/Desc) for:", url);
        const response = await fetch(url);
        const text = await response.text();

        let description = "";
        let name = "";
        let ticker = "";

        const getMetaContent = (nameOrProperty) => {
            let regex = new RegExp(`<meta[^>]*${nameOrProperty}[^>]*content="([^"]*)"`, 'i');
            let match = text.match(regex);
            if (match) return match[1];
            regex = new RegExp(`<meta[^>]*${nameOrProperty}[^>]*content='([^']*)'`, 'i');
            match = text.match(regex);
            if (match) return match[1];
            regex = new RegExp(`<meta[^>]*content="([^"]*)"[^>]*${nameOrProperty}[^>]*`, 'i');
            match = text.match(regex);
            if (match) return match[1];
            regex = new RegExp(`<meta[^>]*content='([^']*)'[^>]*${nameOrProperty}[^>]*`, 'i');
            match = text.match(regex);
            return match ? match[1] : null;
        };

        description = getMetaContent('property=["\']og:description["\']') ||
            getMetaContent('name=["\']description["\']') ||
            getMetaContent('name=["\']twitter:description["\']') || "";

        if (!description) {
            const ogMatch = text.match(/property="og:description"\s+content="([^"]+)"/i);
            if (ogMatch) description = ogMatch[1];
        }

        let fullTitle = getMetaContent('property=["\']og:title["\']');
        if (!fullTitle) {
            const titleTagMatch = text.match(/<title>([^<]*)<\/title>/i);
            if (titleTagMatch) fullTitle = titleTagMatch[1];
        }

        if (fullTitle) {
            console.log("[Background] Found title:", fullTitle);
            const match = fullTitle.match(/(.+)\s\(([^)]+)\)\s-\sPump/);
            if (match) {
                name = match[1].trim();
                ticker = match[2].trim();
            } else {
                name = fullTitle.replace(" - Pump", "").trim();
                const tickerSpanMatch = text.match(/\(([^)]{2,10})\)/);
                if (tickerSpanMatch) ticker = tickerSpanMatch[1].trim();
            }
        }

        if (!name || !ticker) {
            try {
                const nextDataMatch = text.match(/<script id="__NEXT_DATA__" type="application\/json">([^<]+)<\/script>/);
                if (nextDataMatch) {
                    const json = JSON.parse(nextDataMatch[1]);
                    const coin = json.props?.pageProps?.coin || json.props?.pageProps?.token;
                    if (coin) {
                        if (!name) name = coin.name;
                        if (!ticker) ticker = coin.symbol;
                        if (!description) description = coin.description;
                    }
                }
            } catch (jsonErr) {
                console.error("[Background] Next.js parsing failed:", jsonErr);
            }
        }

        const decode = (str) => str.replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"');
        name = decode(name || "");
        description = decode(description || "");

        return { description, name, ticker };
    } catch (e) {
        console.error("[Background] Fetch info error:", e);
        return { description: "", name: "", ticker: "" };
    }
}

async function fetchImage(url) {
    const response = await fetch(url);
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({
            base64: reader.result,
            type: blob.type
        });
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

async function fetchSocials(url) {
    try {
        const response = await fetch(url);
        const text = await response.text();
        const twitterMatch = text.match(/https?:\/\/(x\.com|twitter\.com)\/[a-zA-Z0-9_]+/i);
        const telegramMatch = text.match(/https?:\/\/t\.me\/[a-zA-Z0-9_]+/i);
        const allLinks = text.match(/href="([^"]+)"/g) || [];
        let website = "";
        for (let linkTag of allLinks) {
            const link = linkTag.match(/href="([^"]+)"/)[1];
            if (link.startsWith('http') &&
                !link.includes('pump.fun') &&
                !link.includes('x.com') &&
                !link.includes('twitter.com') &&
                !link.includes('t.me') &&
                !link.includes('mexc.com') &&
                !link.includes('terminal') &&
                !link.includes('padre.gg') &&
                !link.includes('photon') &&
                !link.includes('dexscreener')) {
                website = link;
                break;
            }
        }
        return {
            twitter: twitterMatch ? twitterMatch[0] : "",
            telegram: telegramMatch ? telegramMatch[0] : "",
            website: website
        };
    } catch (e) {
        console.error("fetchSocials failed:", e);
        return { twitter: "", telegram: "", website: "" };
    }
}
