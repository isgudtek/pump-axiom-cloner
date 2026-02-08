function fetchViaBackground(action, url) {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ action: action, url: url }, (response) => {
            if (chrome.runtime.lastError) {
                reject(chrome.runtime.lastError.message);
            } else if (response && response.success) {
                resolve(response.data);
            } else {
                resolve(null);
            }
        });
    });
}

async function cloneTokenData(data, fromSinglePage) {
    if (!data.imageUrl) throw new Error("Image URL not found");

    const tasks = [fetchViaBackground("FETCH_IMAGE", data.imageUrl)];

    let fetchSocials = false;
    let fetchDescription = false;

    if (data.pumpUrl) {
        console.log("[Pump Cloner] Fetching description from:", data.pumpUrl);
        tasks.push(fetchViaBackground("FETCH_DESCRIPTION", data.pumpUrl));
        fetchDescription = true;
    }

    if (!fromSinglePage && !fetchDescription) {
        tasks.push(fetchViaBackground("FETCH_SOCIALS", data.coinUrl));
        fetchSocials = true;
    }

    const results = await Promise.all(tasks);
    const imageData = results[0];
    if (!imageData) throw new Error("Image download failed");

    let socialsData = null;
    let descriptionData = "";

    if (fetchDescription) {
        const fetchedInfo = results[1];
        if (fetchedInfo) {
            descriptionData = fetchedInfo.description || "";
            if (fetchedInfo.name && fetchedInfo.name.length > 1) data.name = fetchedInfo.name;
            if (fetchedInfo.ticker && fetchedInfo.ticker.length > 1) data.ticker = fetchedInfo.ticker;
        }
    } else if (fetchSocials) {
        socialsData = results[1];
    }

    const description = descriptionData || data.description || "";

    const tokenData = {
        name: data.name,
        ticker: data.ticker,
        description: description,
        imageBase64: imageData.base64,
        imageType: imageData.type || "image/png",
        imageName: `cloned_${Date.now()}.${(imageData.type || "").split('/')[1] || 'png'}`,
        socials: data.socials ? data.socials : (socialsData || { twitter: "", telegram: "", website: "" })
    };

    console.log("[Pump Cloner] Saving Data:", tokenData);
    await chrome.storage.local.set({ 'scrapedToken': tokenData });
}

function setReactValue(element, value) {
    if (!element) return;
    const lastValue = element.value;
    element.value = value;
    const tracker = element._valueTracker;
    if (tracker) tracker.setValue(lastValue);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
}

function waitForElement(selector) {
    return new Promise(resolve => {
        const el = document.querySelector(selector);
        if (el) return resolve(el);
        const observer = new MutationObserver(() => {
            const e = document.querySelector(selector);
            if (e) { observer.disconnect(); resolve(e); }
        });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => { observer.disconnect(); resolve(null); }, 10000);
    });
}
