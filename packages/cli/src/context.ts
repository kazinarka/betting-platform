import { Buffer } from 'buffer'
import fs from 'fs'
import { BetAndWinClient } from '@bet-and-win/sdk'
import { AnchorProvider, Program, Wallet, web3 } from '@coral-xyz/anchor'
import type { Cluster } from '@solana/web3.js'
import { Keypair } from '@solana/web3.js'
import { clusterUrl } from './utils'

export interface Context {
    cluster: Cluster | string
    provider: AnchorProvider
    client: BetAndWinClient
    keypair: Keypair
}

const context: Context = {
    cluster: 'devnet',
    provider: undefined,
    client: undefined,
    keypair: undefined
}

export function initContext({ cluster, keypair }: { cluster: Cluster; keypair: string }) {
    console.log(keypair)
    const opts = AnchorProvider.defaultOptions()
    const endpoint = cluster.startsWith('http') ? cluster : clusterUrl(cluster)
    const connection = new web3.Connection(endpoint, opts.commitment)
    const walletKeypair = Keypair.fromSecretKey(Buffer.from(JSON.parse(fs.readFileSync(keypair).toString())))
    const wallet = new Wallet(walletKeypair)

    context.cluster = cluster
    context.provider = new AnchorProvider(connection, wallet, opts)
    context.client = new BetAndWinClient({
        // @ts-ignore
        program: new Program(BetAndWinClient.IDL, BetAndWinClient.programId, context.provider),
        wallet: walletKeypair,
    })

    return context
}

export function useContext() {
    return context
}
