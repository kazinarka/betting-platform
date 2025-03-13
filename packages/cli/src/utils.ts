import { clusterApiUrl } from '@solana/web3.js'
import type { Cluster } from '@solana/web3.js'

export const clusterUrl = (c: Cluster) => {
    switch (c) {
        case 'mainnet-beta':
            return 'https://api.mainnet-beta.solana.com'
        case 'testnet':
            return 'https://testnet.rpcpool.com'
        case 'devnet' :
            return 'https://api.devnet.solana.com'
    }
    return clusterApiUrl(c as any)
}
