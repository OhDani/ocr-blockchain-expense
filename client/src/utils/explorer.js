/**
 * explorer.js
 * Cấu hình trình khám phá khối (Block Explorer).
 * Mặc định: Linea Sepolia (Layer 2 zkEVM của ConsenSys).
 * Có thể linh hoạt ghi đè qua biến môi trường VITE_EXPLORER_URL.
 */

export const EXPLORER_BASE = import.meta.env.VITE_EXPLORER_URL || 'https://sepolia.lineascan.build';
export const VVND_TOKEN_ADDRESS = import.meta.env.VITE_VVND_TOKEN_ADDRESS || '0x057aeaeaD4a28A14576456E1C5CeC7fc1907739b';

const LINEA_SEPOLIA_RPCS = [
    'https://rpc.sepolia.linea.build',
    'https://linea-sepolia-rpc.publicnode.com',
    'https://linea-sepolia.drpc.org',
];

/**
 * Đọc trực tiếp số dư token vVND (ERC-20 decimals=0) từ Blockchain Linea Sepolia.
 * Đảm bảo số dư luôn khớp 100% với MetaMask bất kể server backend đang cache hay chậm RPC.
 */
export async function fetchOnChainVNDBalance(walletAddress, tokenAddress = VVND_TOKEN_ADDRESS) {
    if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) return null;
    if (!tokenAddress || !/^0x[a-fA-F0-9]{40}$/.test(tokenAddress)) return null;

    const callData = `0x70a08231${walletAddress.slice(2).toLowerCase().padStart(64, '0')}`;
    const body = JSON.stringify({
        jsonrpc: '2.0',
        method: 'eth_call',
        params: [{ to: tokenAddress, data: callData }, 'latest'],
        id: 1,
    });

    try {
        return await Promise.any(
            LINEA_SEPOLIA_RPCS.map(async (rpcUrl) => {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 4500);
                try {
                    const res = await fetch(rpcUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body,
                        signal: controller.signal,
                    });
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const json = await res.json();
                    if (json.error || !json.result || json.result === '0x') {
                        throw new Error(json.error?.message || 'Empty RPC response');
                    }
                    return Number(BigInt(json.result));
                } finally {
                    clearTimeout(timer);
                }
            })
        );
    } catch {
        return null;
    }
}

export function getTxUrl(txHash) {
    if (!txHash) return '#';
    return `${EXPLORER_BASE.replace(/\/$/, '')}/tx/${txHash}`;
}

export function getAddressUrl(address) {
    if (!address) return '#';
    return `${EXPLORER_BASE.replace(/\/$/, '')}/address/${address}`;
}

export function getTokenTransfersUrl(address) {
    if (!address) return '#';
    return `${EXPLORER_BASE.replace(/\/$/, '')}/address/${address}#tokentxns`;
}

export function getBlockUrl(blockNumber) {
    if (blockNumber == null) return '#';
    return `${EXPLORER_BASE.replace(/\/$/, '')}/block/${blockNumber}`;
}

export function getBatchesUrl() {
    return `${EXPLORER_BASE.replace(/\/$/, '')}/batches`;
}

export function getBatchUrl(batchNumber) {
    if (batchNumber == null) return getBatchesUrl();
    return `${EXPLORER_BASE.replace(/\/$/, '')}/batch/${batchNumber}`;
}

export function getL1RollupUrl(contract = '0xB218f8A4Bc926cF1cA7b3423c154a0D627Bdb7E5') {
    return `https://sepolia.etherscan.io/address/${contract}`;
}
