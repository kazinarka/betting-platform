import { clusterApiUrl } from '@solana/web3.js'
import type { Cluster } from '@solana/web3.js'

export const clusterUrl = (c: Cluster) => {
    switch (c) {
        case 'mainnet-beta':
            return 'https://solana-api.projectserum.com/'
        case 'testnet':
            return 'https://testnet.rpcpool.com'
    }
    return clusterApiUrl(c as any)
}
