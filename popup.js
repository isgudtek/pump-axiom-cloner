document.addEventListener('DOMContentLoaded', () => {
    chrome.storage.local.get(['isPro'], (result) => {
        const isPro = result.isPro || false;
        if (isPro) {
            document.getElementById('proBadge').style.display = 'inline-block';
            document.getElementById('statusText').innerHTML = '<span class="dot" style="background: #10b981;"></span>Pro Unlocked';
            document.getElementById('statusText').className = 'unlocked';
            document.getElementById('unlockSection').style.display = 'none';
        }
    });
});

document.getElementById('openUnlock').addEventListener('click', () => {
    chrome.tabs.create({ url: 'unlock.html' });
});
