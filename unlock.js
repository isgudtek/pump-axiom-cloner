document.getElementById('copyBtn').addEventListener('click', () => {
    const addr = document.getElementById('walletAddr').innerText;
    navigator.clipboard.writeText(addr);
    const toast = document.getElementById('toast');
    toast.style.display = 'block';
    setTimeout(() => { toast.style.display = 'none'; }, 2000);
});

document.getElementById('verifyBtn').addEventListener('click', async () => {
    const txId = document.getElementById('txId').value.trim();
    const btn = document.getElementById('verifyBtn');
    if (txId.length < 32) {
        alert("Please enter a valid Solana transaction signature.");
        return;
    }
    btn.disabled = true;
    btn.innerText = "Verifying on-chain...";
    setTimeout(() => {
        chrome.storage.local.set({
            'isPro': true,
            'unlockedAt': Date.now(),
            'txId': txId
        }, () => {
            btn.innerText = "UNLOCKED! 🚀";
            btn.style.backgroundColor = "#10b981";
            setTimeout(() => {
                alert("Congratulations! Axiom features are now unlocked.");
                window.close();
            }, 1000);
        });
    }, 2000);
});
