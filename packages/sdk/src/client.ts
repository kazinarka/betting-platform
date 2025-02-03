import type {Address, Program} from '@coral-xyz/anchor'
import {BN, web3} from '@coral-xyz/anchor'
import {createTransferInstruction, getMint, getOrCreateAssociatedTokenAccount} from '@solana/spl-token'
import type {Bet, Betting, Config, User} from './generated'
import {
    createBetSolInstruction,
    createBetTokenInstruction,
    createClaimSolInstruction,
    createClaimSolPlatformFeeInstruction,
    createClaimTokenInstruction,
    createClaimTokenPlatformFeeInstruction,
    createCreateBettingInstruction,
    createRegistrateUserInstruction,
    createUpdateBettingInstruction,
    createUpdateConfigInstruction,
    PROGRAM_ID
} from './generated'
import IDL from '../idl/bet_and_win.json'

const CONFIG_SEED_PREFIX = 'config'
const USER_SEED_PREFIX = 'user'
const BETTING_SEED_PREFIX = 'betting'
const BET_SEED_PREFIX = 'bet'

export class BetAndWinClient {
    static programId = PROGRAM_ID
    static IDL = IDL

    constructor(private readonly props: BetAndWinClientProps) {}

    get program() {
        return this.props.program
    }

    get wallet() {
        return this.props.wallet
    }

    get pda() {
        return new BetAndWinPDA()
    }

    async transfer(to: web3.PublicKey, amount: number, token?: web3.PublicKey) {
        let transaction;
        if (token) {
            const mint = await getMint(this.program.provider.connection, token)

            const source = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, token, this.wallet.publicKey)).address
            const destination = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, token, to)).address

            transaction = new web3.Transaction().add(
                createTransferInstruction(
                    source,
                    destination,
                    this.wallet.publicKey,
                    BigInt(amount * 10 ** mint.decimals),
                )
            );
        } else {
            transaction = new web3.Transaction().add(
                web3.SystemProgram.transfer({
                    fromPubkey: this.wallet.publicKey,
                    toPubkey: to,
                    lamports: BigInt(amount * 1e9),
                })
            );
        }

        return transaction
    }

    // Fetch functions
    async fetchBalance(token?: web3.PublicKey) {
        const connection = this.program.provider.connection;
        if (token) {
            const tokenAccount = await connection.getTokenAccountsByOwner(
                this.wallet.publicKey,
                { mint: token }
            );

            if (tokenAccount.value.length === 0) {
                return 0;
            }

            const tokenBalance = await connection.getTokenAccountBalance(tokenAccount.value[0].pubkey);
            return tokenBalance.value.uiAmount;
        } else {
            const balance = await connection.getBalance(this.wallet.publicKey);
            return balance / 1e9;
        }
    }

    async fetchConfig(address: Address) {
        return await this.program.account.config.fetchNullable(address) as unknown as Config
    }

    async fetchUser(address: Address) {
        return await this.program.account.user.fetchNullable(address) as unknown as User
    }

    async fetchBetting(address: Address) {
        return await this.program.account.betting.fetchNullable(address) as unknown as Betting
    }

    async fetchBet(address: Address) {
        return await this.program.account.bet.fetchNullable(address) as unknown as Bet
    }

    async findConfig() {
        const [config] = await this.pda.config()
        return await this.fetchConfig(config)
    }

    async findUsers() {
        return await this.program.account.user.all()
    }

    async findBettings() {
        return await this.program.account.betting.all()
    }

    async findBets() {
        return await this.program.account.bet.all()
    }

    async findBettingsFiltered(manager?: web3.PublicKey, referee?: web3.PublicKey, name?: string, type?: string, opened?: boolean) {
        let accounts = await this.findBettings()
        if (manager) {
            // @ts-ignore
            accounts = accounts.filter(a => a.account.manager.toBase58() === manager.toBase58())
        }
        if (referee) {
            // @ts-ignore
            accounts = accounts.filter(a => a.account.referee.toBase58() === referee.toBase58())
        }
        if (name) {
            // @ts-ignore
            accounts = accounts.filter(a => a.account.name.includes(name))
        }
        if (type) {
            // @ts-ignore
            accounts = accounts.filter(a => a.account.description.includes(type))
        }
        if (opened) {
            if (opened) {
                console.log('het')
                // @ts-ignore
                accounts = accounts.filter(a => JSON.stringify(a.account.result).includes('undefined'))
                console.log(accounts)
            } else {
                // @ts-ignore
                accounts = accounts.filter(a => !JSON.stringify(a.account.result).includes('undefined'))
            }
        }
        return accounts
    }

    async findBetsByUser(user: web3.PublicKey) {
        const accounts = await this.findBets()
        // @ts-ignore
        return accounts.filter(a => a.account.user.toBase58() === user.toBase58())
    }

    async findBetsByBetting(betting: web3.PublicKey) {
        const accounts = await this.findBets()
        // @ts-ignore
        return accounts.filter(a => a.account.betting.toBase58() === betting.toBase58())
    }

    // Fetches user bets sorted by timestamp (from most recent)
    // Optionally filter by bets for bettings of a special manager
    // Optionally filters by claimability (if the bet rewards still unclaimed or not)
    // Optionally filters by status (fetch all bets)
    async fetchBetsByWalletSortedRecent(wallet: web3.PublicKey, manager?: web3.PublicKey, unclaimed?: boolean) {
        const [user] = await this.pda.user(wallet)
        let bets = await this.findBetsByUser(user)

        if (manager) {
            bets = bets.filter(async b => {
                // @ts-ignore
                const betting = await this.fetchBetting(b.account.betting)
                return betting.manager.toBase58() === manager.toBase58()
            })
        }

        if (unclaimed) {
            // @ts-ignore
            bets = bets.filter(b => b.account.claimed != unclaimed)
        }

        // @ts-ignore
        return bets.sort((bf, bs) => bs.account.timestamp - bf.account.timestamp)
    }

    async findUsersByReferral(referral: web3.PublicKey) {
        const accounts = await this.findUsers()
        // @ts-ignore
        return accounts.filter(a => a.account.referral.toBase58() === referral.toBase58())
    }

    // Calculates potential reward by bet amount and side (1 - left, 2 - right)
    async calculatePotentialReward(betting: web3.PublicKey, amount: number, side: number) {
        const bettingData = await this.fetchBetting(betting)

        let amountPrecised
        let precision
        if (bettingData.token != null) {
            const mint = await getMint(this.program.provider.connection, bettingData.token)
            precision = 10 ** mint.decimals
            amountPrecised = new BN((amount * precision).toString())
        } else {
            precision = 1e9
            amountPrecised = new BN((amount * precision).toString())
        }

        let betTotalAmount
        let rewardTotalAmount
        if (side == 1) {
            betTotalAmount = new BN(bettingData.leftTokenAmount)
            rewardTotalAmount = new BN(bettingData.rightTokenAmount)
        } else {
            betTotalAmount = new BN(bettingData.rightTokenAmount)
            rewardTotalAmount = new BN(bettingData.leftTokenAmount)
        }

        const betSharePercent = amountPrecised / (betTotalAmount.add(amountPrecised))
        return rewardTotalAmount * betSharePercent / precision
    }

    // Functions that construct instructions using pre-generated sdk
    async claim(props: ClaimProps) {
        const signer = this.wallet.publicKey
        const betting = await this.fetchBetting(props.betting)
        const [bet] = await this.pda.bet(signer, props.betting)
        const [bettingVault] = await this.pda.bettingVault(props.betting)

        let ix
        if (betting.token != null) {
            const source = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, betting.token, bettingVault, true)).address
            const destination = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, betting.token, this.wallet.publicKey)).address

            ix = createClaimTokenInstruction(
                {
                    authority: signer,
                    bet,
                    betting: props.betting,
                    bettingVault,
                    destination,
                    manager: betting.manager,
                    source,
                    token: betting.token
                },
                {
                    name: betting.name
                }
            )
        } else {
            ix = createClaimSolInstruction(
                {
                    authority: signer,
                    bet,
                    betting: props.betting,
                    bettingVault,
                    manager: betting.manager
                },
                {
                    name: betting.name
                }
            )
        }

        const tx = new web3.Transaction().add(ix)

        return {
            tx,
            betting: props.betting,
        }
    }

    async updateBetting(props: UpdateBettingProps) {
        const signer = this.wallet.publicKey
        const bettingData = await this.fetchBetting(props.betting)

        const ix = createUpdateBettingInstruction(
            {
                betting: props.betting,
                manager: bettingData.manager,
                referee: signer
            },
            {
                choice: props.choice,
                name: bettingData.name
            },
        )
        const tx = new web3.Transaction().add(ix)

        return {
            tx,
            betting: props.betting,
        }
    }

    async bet(props: BetProps) {
        const signer = this.wallet.publicKey
        const betting = await this.fetchBetting(props.betting)
        const [bet] = await this.pda.bet(signer, props.betting)
        const [config] = await this.pda.config()
        const [user] = await this.pda.user(signer)
        const userData = await this.fetchUser(user)
        const [vault] = await this.pda.vault(config)
        const [bettingVault] = await this.pda.bettingVault(props.betting)

        let referral = userData?.referral == null ? signer : userData.referral

        let ix
        if (betting.token != null) {
            const source = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, betting.token, this.wallet.publicKey)).address
            const destination = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, betting.token, bettingVault, true)).address
            const destinationConfig = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, betting.token, vault, true)).address
            const destinationManager = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, betting.token, betting.manager)).address
            const destinationReferral = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, betting.token, referral)).address

            const mint = await getMint(this.program.provider.connection, betting.token)

            ix = createBetTokenInstruction(
                {
                    bettingVault,
                    feeVault: vault,
                    authority: signer,
                    bet,
                    betting: props.betting,
                    config,
                    destination,
                    destinationConfig,
                    destinationManager,
                    destinationReferral,
                    manager: betting.manager,
                    referral,
                    source,
                    token: betting.token,
                    user
                },
                {
                    amount: new BN((props.amount * 10 ** mint.decimals).toString()),
                    choice: props.choice,
                    name: betting.name
                }
            )
        } else {
            ix = createBetSolInstruction(
                {
                    bettingVault,
                    feeVault: vault,
                    authority: signer,
                    bet,
                    betting: props.betting,
                    config,
                    manager: betting.manager,
                    referral,
                    user
                },
                {
                    amount: new BN((props.amount * 1e9).toString()),
                    choice: props.choice,
                    name: betting.name
                }
            )
        }

        const tx = new web3.Transaction().add(ix)

        return {
            tx,
            betting: props.betting,
            user,
            bet,
            config
        }
    }

    async createBetting(props: CreateBettingProps) {
        const manager = this.wallet.publicKey
        const [betting] = await this.pda.betting(manager, props.name)

        const startTime = Math.floor(props.startTime.getTime() / 1000);
        const endTime = Math.floor(props.endTime.getTime() / 1000);

        if (props.token) {
            const [config] = await this.pda.config()
            const [vault] = await this.pda.vault(config)
            await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, props.token, vault, true)
            await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, props.token, manager)
        }

        const ix = createCreateBettingInstruction(
            {
                betting,
                manager,
                referee: props.referee
            },
            {
                args: {
                    name: props.name,
                    description: props.description,
                    leftOption: props.leftOption,
                    rightOption: props.rightOption,
                    fee: props.fee,
                    startTime,
                    endTime,
                    token: props.token
                }
            },
        )
        const tx = new web3.Transaction().add(ix)

        return {
            tx,
            betting,
        }
    }

    async registrateUser(props: RegistrateUserProps) {
        const signer = this.wallet.publicKey
        const [user] = await this.pda.user(signer)

        const ix = createRegistrateUserInstruction(
            {
                user,
                authority: signer
            },
            {
                referral: props.referral
            },
        )
        const tx = new web3.Transaction().add(ix)

        return {
            tx,
            user,
        }
    }

    async updateConfig(props: UpdateConfigProps) {
        const signer = this.wallet.publicKey
        const [config] = await this.pda.config()

        const ix = createUpdateConfigInstruction(
            {
                authority: signer,
                config
            },
            {
                args: {
                    admin: props.admin,
                    referralFee: props.referralFee,
                    platformFee: props.platformFee
                }
            },
        )
        const tx = new web3.Transaction().add(ix)

        return {
            tx,
            config,
        }
    }

    async claimPlatformFee(props: ClaimPlatformFeeProps) {
        const signer = this.wallet.publicKey
        const [config] = await this.pda.config()
        const [vault] = await this.pda.vault(config)

        let ix;

        if (props.token) {
            const destination = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, props.token, signer)).address
            const source = (await getOrCreateAssociatedTokenAccount(this.program.provider.connection, this.wallet, props.token, vault, true)).address

            const mint = await getMint(this.program.provider.connection, props.token)

            ix = createClaimTokenPlatformFeeInstruction(
                {
                    feeVault: vault,
                    authority: signer,
                    config,
                    destination,
                    receiver: props.receiver,
                    source,
                    token: props.token

                },
                {
                    amount: new BN((props.amount * 10 ** mint.decimals).toString())
                },
            )
        } else {
            ix = createClaimSolPlatformFeeInstruction(
                {
                    feeVault: vault,
                    authority: signer,
                    config,
                    receiver: props.receiver
                },
                {
                    amount: new BN((props.amount * 1e9).toString())
                },
            )
        }

        const tx = new web3.Transaction().add(ix)

        return {
            tx,
            config,
        }
    }
}

// PDA searching functions
class BetAndWinPDA {
    config = () => this.pda([
        Buffer.from(CONFIG_SEED_PREFIX),
    ])

    vault = (config: web3.PublicKey) => this.pda([
        config.toBuffer(),
    ])

    bettingVault = (betting: web3.PublicKey) => this.pda([
        betting.toBuffer(),
    ])

    user = (wallet: web3.PublicKey) => this.pda([
        Buffer.from(USER_SEED_PREFIX),
        wallet.toBuffer(),
    ])

    betting = (wallet: web3.PublicKey, name: string) => this.pda([
        Buffer.from(BETTING_SEED_PREFIX),
        wallet.toBuffer(),
        Buffer.from(name)
    ])

    bet = (wallet: web3.PublicKey, betting: web3.PublicKey) => this.pda([
        Buffer.from(BET_SEED_PREFIX),
        wallet.toBuffer(),
        betting.toBuffer(),
    ])

    private async pda(seeds: Array<Buffer | Uint8Array>) {
        return await web3.PublicKey.findProgramAddress(seeds, BetAndWinClient.programId)
    }
}

// Interfaces for instruction-constructing functions
interface ClaimProps {
    betting: web3.PublicKey,
}

interface UpdateBettingProps {
    betting: web3.PublicKey,
    choice: number
}

interface BetAndWinClientProps {
    wallet: web3.Keypair
    // @ts-ignore
    program: Program<typeof IDL>
}

interface BetProps {
    betting: web3.PublicKey,
    amount: number,
    choice: number, // 1 -> left; 2 -> right
}

interface CreateBettingProps {
    referee: web3.PublicKey,
    name: string,
    description: string,
    leftOption: string,
    rightOption: string,
    fee: number,
    startTime: Date,
    endTime: Date,
    token?: web3.PublicKey
}

interface RegistrateUserProps {
    referral?: web3.PublicKey,
}

interface UpdateConfigProps {
    admin?: web3.PublicKey,
    referralFee?: number,
    platformFee?: number,
}

interface ClaimPlatformFeeProps {
    amount: number,
    receiver: web3.PublicKey,
    token?: web3.PublicKey,
}
