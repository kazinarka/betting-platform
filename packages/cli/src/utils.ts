import { clusterApiUrl } from '@solana/web3.js'
import type { Cluster } from '@solana/web3.js'

export const clusterUrl = (c: Cluster) => {
    switch (c) {
        case 'mainnet-beta':
            return 'https://mainnet.helius-rpc.com/?api-key=13a9bb1e-fe77-46c3-8279-c36d150ddd6c'
        case 'testnet':
            return 'https://testnet.rpcpool.com'
        case 'devnet' :
            return 'https://api.devnet.solana.com'
    }
    return clusterApiUrl(c as any)
}
