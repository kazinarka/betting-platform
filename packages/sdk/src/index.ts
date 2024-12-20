import { bs58 } from '@coral-xyz/anchor/dist/cjs/utils/bytes';
import { AnchorProvider, Program, Wallet, web3 } from "@coral-xyz/anchor";
import { BetAndWinClient as Client } from "./client";
import { Metaplex } from "@metaplex-foundation/js";

// Create Solana Keypair from private key
export function createKeypairFromPrivateKey(privateKeyString: string): web3.Keypair {
    return web3.Keypair.fromSecretKey(new Uint8Array(bs58.decode(privateKeyString)));
}

// Create Solana new Keypair
export function createKeypairNew(): web3.Keypair {
    return web3.Keypair.generate();
}

// Create Provider
export function createProvider(rpc: string, keypair: web3.Keypair): AnchorProvider {
    const opts = AnchorProvider.defaultOptions()
    return new AnchorProvider(
        new web3.Connection(rpc, opts),
        new Wallet(keypair),
        opts,
    )
}

// fetch token symbol
export async function getTokenSymbol(rpc: string, token?: string): Promise<any> {
    if (token) {
        const connection = new web3.Connection(rpc);
        const metaplex = Metaplex.make(connection);

        const mintAddress = new web3.PublicKey(token);

        const data = await metaplex.nfts().findByMint({ mintAddress: mintAddress });

        return data.symbol
    }
    return 'SOL'
}

// Initialize client
export function initClient(provider: AnchorProvider, keypair: web3.Keypair): Client {
    return new Client({
        // @ts-ignore
        program: new Program(Client.IDL, Client.programId, provider),
        wallet: keypair,
    })
}

export * from './client'
export * from './generated'
