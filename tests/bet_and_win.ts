import {web3} from "@coral-xyz/anchor";
import {createKeypairNew, initClient, createProvider, getTokenSymbol} from '@bet-and-win/sdk'
import {assert} from "chai";
import {createMint, getOrCreateAssociatedTokenAccount, mintTo, TOKEN_PROGRAM_ID} from "@solana/spl-token";

describe("self_staking_nft", () => {
    const adminKeypair = createKeypairNew()
    const managerKeypair = createKeypairNew()
    const refereeKeypair = createKeypairNew()
    const user1Keypair = createKeypairNew()
    const user2Keypair = createKeypairNew()
    const user3Keypair = createKeypairNew()
    const tokenKeypair = createKeypairNew()
    let mint
    let solBetting
    let tokenBetting

    const adminProvider = createProvider('http://localhost:8899', adminKeypair)

    const refereeProvider = createProvider('http://localhost:8899', refereeKeypair)

    const managerProvider = createProvider('http://localhost:8899', managerKeypair)

    const user1Provider = createProvider('http://localhost:8899', user1Keypair)

    const user2Provider = createProvider('http://localhost:8899', user2Keypair)

    const user3Provider = createProvider('http://localhost:8899', user3Keypair)

    const adminClient = initClient(adminProvider, adminKeypair)

    const managerClient = initClient(managerProvider, managerKeypair)

    const refereeClient = initClient(refereeProvider, refereeKeypair)

    const user1Client = initClient(user1Provider, user1Keypair)

    const user2Client = initClient(user2Provider, user2Keypair)

    const user3Client = initClient(user3Provider, user3Keypair)

    before(async () => {
        await adminProvider.connection.confirmTransaction(
            await adminProvider.connection.requestAirdrop(adminClient.wallet.publicKey, 100 * web3.LAMPORTS_PER_SOL),
        )

        await managerProvider.connection.confirmTransaction(
            await managerProvider.connection.requestAirdrop(managerClient.wallet.publicKey, 100 * web3.LAMPORTS_PER_SOL),
        )

        await refereeProvider.connection.confirmTransaction(
            await refereeProvider.connection.requestAirdrop(refereeClient.wallet.publicKey, 100 * web3.LAMPORTS_PER_SOL),
        )

        await user1Provider.connection.confirmTransaction(
            await user1Provider.connection.requestAirdrop(user1Client.wallet.publicKey, 100 * web3.LAMPORTS_PER_SOL),
        )

        await user2Provider.connection.confirmTransaction(
            await user2Provider.connection.requestAirdrop(user2Client.wallet.publicKey, 100 * web3.LAMPORTS_PER_SOL),
        )

        await user3Provider.connection.confirmTransaction(
            await user3Provider.connection.requestAirdrop(user3Client.wallet.publicKey, 100 * web3.LAMPORTS_PER_SOL),
        )
    })

    it("Can fetch token symbol", async () => {
        const symbolToken = await getTokenSymbol('https://api.mainnet-beta.solana.com', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB')
        const symbolSOL = await getTokenSymbol('https://api.mainnet-beta.solana.com')
        assert.equal(symbolToken, 'USDT')
        assert.equal(symbolSOL, 'SOL')
    });

    it("Admin can update platform config", async () => {
        const { tx, config } = await adminClient.updateConfig({
            admin: adminKeypair.publicKey,
            referralFee: 10,
            platformFee: 50
        })

        try {
            await adminProvider.sendAndConfirm(tx)
        } catch (e) {
            console.log(e)
            throw e
        }

        const configData = await adminClient.fetchConfig(config)
        assert.equal(configData.admin.toString(), adminKeypair.publicKey.toString())
        assert.equal(configData.referralFee, 10)
        assert.equal(configData.platformFee, 50)
    });

    it("Non admin can not update platform config", async () => {
        const { tx } = await user1Client.updateConfig({
            admin: user1Keypair.publicKey,
            referralFee: 1,
            platformFee: 5
        })

        try {
            await user1Provider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("User can not registrate himself as self referral", async () => {
        const { tx } = await user1Client.registrateUser({ referral: user1Keypair.publicKey })

        try {
            await user1Provider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("User can registrate himself with and without referral", async () => {
        const { tx: tx1, user: user1 } = await user1Client.registrateUser({})

        try {
            await user1Provider.sendAndConfirm(tx1)
        } catch (e) {
            console.log(e)
            throw e
        }

        const user1Data = await user1Client.fetchUser(user1)
        assert.equal(user1Data.wallet.toString(), user1Keypair.publicKey.toString())
        assert.equal(user1Data.referral, undefined)
        assert.equal(user1Data.totalBets, 0)

        const { tx: tx2, user: user2 } = await user2Client.registrateUser({
            referral: user1Keypair.publicKey
        })

        try {
            await user2Provider.sendAndConfirm(tx2)
        } catch (e) {
            console.log(e)
            throw e
        }

        const user2Data = await user2Client.fetchUser(user2)
        assert.equal(user2Data.wallet.toString(), user2Keypair.publicKey.toString())
        assert.equal(user2Data.referral.toString(), user1Keypair.publicKey.toString())
        assert.equal(user2Data.totalBets, 0)
    });

    it("Manager with referee can not create betting with fee over 99%", async () => {
        const startTime = Date.now();
        const { tx } = await managerClient.createBetting({
            description: "DESCRIPTION",
            endTime: new Date(startTime + 2000),
            fee: 1000,
            leftOption: "UP",
            name: "SOL #1",
            referee: refereeKeypair.publicKey,
            rightOption: "DOWN",
            startTime: new Date(startTime + 1000),
        })

        try {
            await managerProvider.sendAndConfirm(tx, [refereeKeypair])
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("Manager with referee can create betting with SOL as bet currency", async () => {
        const startTime = Date.now();
        const { tx, betting } = await managerClient.createBetting({
            description: "DESCRIPTION",
            endTime: new Date(startTime + 10000),
            fee: 50,
            leftOption: "UP",
            name: "SOL #1",
            referee: refereeKeypair.publicKey,
            rightOption: "DOWN",
            startTime: new Date(startTime - 1),
        })

        solBetting = betting

        try {
            await managerProvider.sendAndConfirm(tx, [refereeKeypair])
        } catch (e) {
            console.log(e)
            throw e
        }

        const bettingData = await managerClient.fetchBetting(betting)
        assert.equal(bettingData.manager.toString(), managerKeypair.publicKey.toString())
        assert.equal(bettingData.fee, 50)
        assert.equal(bettingData.description, "DESCRIPTION")
        assert.equal(bettingData.name, "SOL #1")
        assert.equal(bettingData.leftOption, "UP")
        assert.equal(bettingData.rightOption, "DOWN")
        assert.equal(bettingData.referee.toString(), refereeKeypair.publicKey.toString())
        assert.equal(bettingData.leftVotesAmount, 0)
        assert.equal(bettingData.rightVotesAmount, 0)
        assert.equal(bettingData.leftTokenAmount, 0)
        assert.equal(bettingData.rightTokenAmount, 0)
        assert.equal(JSON.stringify(bettingData.result).includes('undefined'), true)
        assert.equal(bettingData.token, null)
        assert.equal(Number(bettingData.startTime.toString()), Math.floor((startTime - 1) / 1000))
        assert.equal(Number(bettingData.endTime.toString()), Math.floor((startTime + 10000) / 1000))
    });

    it("Manager with referee can create betting with custom token as bet currency", async () => {
        mint = await createMint(managerProvider.connection, managerKeypair, managerProvider.wallet.publicKey, managerProvider.wallet.publicKey, 9, tokenKeypair, undefined, TOKEN_PROGRAM_ID)

        const managerAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, managerKeypair.publicKey)).address
        const user1Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, user1Keypair, mint, user1Keypair.publicKey)).address
        const user2Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, user2Keypair, mint, user2Keypair.publicKey)).address
        const user3Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, user3Keypair, mint, user3Keypair.publicKey)).address

        await mintTo(managerProvider.connection, managerKeypair, mint, managerAssoc, managerKeypair, 5 * web3.LAMPORTS_PER_SOL, [], undefined, TOKEN_PROGRAM_ID)
        await mintTo(managerProvider.connection, managerKeypair, mint, user1Assoc, managerKeypair, 5 * web3.LAMPORTS_PER_SOL, [], undefined, TOKEN_PROGRAM_ID)
        await mintTo(managerProvider.connection, managerKeypair, mint, user2Assoc, managerKeypair, 5 * web3.LAMPORTS_PER_SOL, [], undefined, TOKEN_PROGRAM_ID)
        await mintTo(managerProvider.connection, managerKeypair, mint, user3Assoc, managerKeypair, 5 * web3.LAMPORTS_PER_SOL, [], undefined, TOKEN_PROGRAM_ID)

        const startTime = Date.now();
        const { tx, betting } = await managerClient.createBetting({
            description: "DESCRIPTION",
            endTime: new Date(startTime + 10000),
            fee: 100,
            leftOption: "UP",
            name: "SOL #2",
            referee: refereeKeypair.publicKey,
            rightOption: "DOWN",
            startTime: new Date(startTime - 1),
            token: mint
        })

        tokenBetting = betting

        try {
            await managerProvider.sendAndConfirm(tx, [refereeKeypair])
        } catch (e) {
            console.log(e)
            throw e
        }

        const bettingData = await managerClient.fetchBetting(betting)
        assert.equal(bettingData.manager.toString(), managerKeypair.publicKey.toString())
        assert.equal(bettingData.fee, 100)
        assert.equal(bettingData.description, "DESCRIPTION")
        assert.equal(bettingData.name, "SOL #2")
        assert.equal(bettingData.leftOption, "UP")
        assert.equal(bettingData.rightOption, "DOWN")
        assert.equal(bettingData.referee.toString(), refereeKeypair.publicKey.toString())
        assert.equal(bettingData.leftVotesAmount, 0)
        assert.equal(bettingData.rightVotesAmount, 0)
        assert.equal(bettingData.leftTokenAmount, 0)
        assert.equal(bettingData.rightTokenAmount, 0)
        assert.equal(JSON.stringify(bettingData.result).includes('undefined'), true)
        assert.equal(bettingData.token.toString(), mint.toString())
        assert.equal(Number(bettingData.startTime.toString()), Math.floor((startTime - 1) / 1000))
        assert.equal(Number(bettingData.endTime.toString()), Math.floor((startTime + 10000) / 1000))
    });

    it("Can fetch UI balances of a wallet", async () => {
        const solBalance = await user1Client.fetchBalance()
        const tokenBalance = await user1Client.fetchBalance(mint)

        assert.equal(solBalance, 99.99650108)
        assert.equal(tokenBalance, 5)
    });

    it("User can not make a bet if it is not started or already ended", async () => {
        const startTime = Date.now();
        const { tx: tx1, betting: betting1 } = await managerClient.createBetting({
            description: "DESCRIPTION",
            endTime: new Date(startTime + 2000),
            fee: 50,
            leftOption: "UP",
            name: "SOL #3",
            referee: refereeKeypair.publicKey,
            rightOption: "DOWN",
            startTime: new Date(startTime + 1000),
        })

        try {
            await managerProvider.sendAndConfirm(tx1, [refereeKeypair])
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx2 } = await user1Client.bet({
            amount: 10,
            betting: betting1,
            choice: 1
        })

        try {
            await user1Provider.sendAndConfirm(tx2)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }

        const { tx: tx3, betting: betting2 } = await managerClient.createBetting({
            description: "DESCRIPTION",
            endTime: new Date(startTime - 1000),
            fee: 50,
            leftOption: "UP",
            name: "SOL #4",
            referee: refereeKeypair.publicKey,
            rightOption: "DOWN",
            startTime: new Date(startTime - 1000),
        })

        try {
            await managerProvider.sendAndConfirm(tx3, [refereeKeypair])
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx4 } = await user1Client.bet({
            amount: 10,
            betting: betting2,
            choice: 1
        })

        try {
            await user1Provider.sendAndConfirm(tx4)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("User can not make a bet with choice that not left or right", async () => {
        const { tx } = await user1Client.bet({
            amount: 10,
            betting: solBetting,
            choice: 3
        })

        try {
            await user1Provider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("User can not make a bet with amount under 1.000.000 lamports (minimum)", async () => {
        const { tx } = await user1Client.bet({
            amount: 0.00001,
            betting: solBetting,
            choice: 1
        })

        try {
            await user1Provider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("User can make a bet in SOL", async () => {
        let bettingData = await managerClient.fetchBetting(solBetting)
        const [config] = await managerClient.pda.config()
        const [vault] = await managerClient.pda.vault(config)
        const [user] = await managerClient.pda.user(user2Keypair.publicKey)
        let userData = await managerClient.fetchUser(user)
        const [bettingVault] = await managerClient.pda.bettingVault(solBetting)

        const configBalance = await managerProvider.connection.getBalance(vault)
        const managerBalance = await managerProvider.connection.getBalance(bettingData.manager)
        const user2Balance = await managerProvider.connection.getBalance(user2Keypair.publicKey)
        const referralBalance = await managerProvider.connection.getBalance(userData.referral)
        const bettingBalance = await managerProvider.connection.getBalance(bettingVault)

        const { tx, betting, bet } = await user2Client.bet({
            amount: 1,
            betting: solBetting,
            choice: 1
        })

        try {
            await user2Provider.sendAndConfirm(tx)
        } catch (e) {
            console.log(e)
            throw e
        }

        const configBalancePost = await managerProvider.connection.getBalance(vault)
        const managerBalancePost = await managerProvider.connection.getBalance(bettingData.manager)
        const user2BalancePost = await managerProvider.connection.getBalance(user2Keypair.publicKey)
        const referralBalancePost = await managerProvider.connection.getBalance(userData.referral)
        const bettingBalancePost = await managerProvider.connection.getBalance(bettingVault)

        userData = await managerClient.fetchUser(user)
        const betData = await managerClient.fetchBet(bet)
        bettingData = await managerClient.fetchBetting(solBetting)
        assert.equal(bettingData.leftVotesAmount, 1)
        assert.equal(bettingData.leftTokenAmount.toString(), '902500000')
        assert.equal(userData.totalBets, 1)
        assert.equal(betData.user.toString(), user.toString())
        assert.equal(betData.amount.toString(), '902500000')
        assert.equal(betData.betting.toString(), betting.toString())
        assert.equal(betData.choice, 1)
        assert.equal(configBalancePost - configBalance, 49500000)
        assert.equal(managerBalancePost - managerBalance, 47500000)
        assert.equal(referralBalancePost - referralBalance, 500000)
        assert.equal(bettingBalancePost - bettingBalance, 902500000)
        assert.equal(user2Balance - user2BalancePost, 1001522280)
    });

    it("User can make a bet in token", async () => {
        let bettingData = await managerClient.fetchBetting(tokenBetting)
        const [config] = await managerClient.pda.config()
        const [vault] = await managerClient.pda.vault(config)
        const [user] = await managerClient.pda.user(user2Keypair.publicKey)
        let userData = await managerClient.fetchUser(user)
        const [bettingVault] = await managerClient.pda.bettingVault(tokenBetting)

        const managerAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, managerKeypair.publicKey)).address
        const user2Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, user2Keypair.publicKey)).address
        const referralAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, userData.referral)).address
        const bettingAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, bettingVault, true)).address
        const configAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, vault, true)).address

        const configBalance = await managerProvider.connection.getTokenAccountBalance(configAssoc)
        const managerBalance = await managerProvider.connection.getTokenAccountBalance(managerAssoc)
        const user2Balance = await managerProvider.connection.getTokenAccountBalance(user2Assoc)
        const referralBalance = await managerProvider.connection.getTokenAccountBalance(referralAssoc)
        const bettingBalance = await managerProvider.connection.getTokenAccountBalance(bettingAssoc)

        const { tx, betting, bet } = await user2Client.bet({
            amount: 1,
            betting: tokenBetting,
            choice: 1
        })

        try {
            await user2Provider.sendAndConfirm(tx)
        } catch (e) {
            console.log(e)
            throw e
        }

        const configBalancePost = await managerProvider.connection.getTokenAccountBalance(configAssoc)
        const managerBalancePost = await managerProvider.connection.getTokenAccountBalance(managerAssoc)
        const user2BalancePost = await managerProvider.connection.getTokenAccountBalance(user2Assoc)
        const referralBalancePost = await managerProvider.connection.getTokenAccountBalance(referralAssoc)
        const bettingBalancePost = await managerProvider.connection.getTokenAccountBalance(bettingAssoc)

        userData = await managerClient.fetchUser(user)
        const betData = await managerClient.fetchBet(bet)
        bettingData = await managerClient.fetchBetting(tokenBetting)
        assert.equal(bettingData.leftVotesAmount, 1)
        assert.equal(bettingData.leftTokenAmount.toString(), '855000000')
        assert.equal(userData.totalBets, 2)
        assert.equal(betData.user.toString(), user.toString())
        assert.equal(betData.amount.toString(), '855000000')
        assert.equal(betData.betting.toString(), betting.toString())
        assert.equal(betData.choice, 1)
        assert.equal(Number(configBalancePost.value.amount) - Number(configBalance.value.amount), 49500000)
        assert.equal(Number(managerBalancePost.value.amount) - Number(managerBalance.value.amount), 95000000)
        assert.equal(Number(referralBalancePost.value.amount) - Number(referralBalance.value.amount), 500000)
        assert.equal(Number(bettingBalancePost.value.amount) - Number(bettingBalance.value.amount), 855000000)
        assert.equal(Number(user2Balance.value.amount) - Number(user2BalancePost.value.amount), 1000000000)
    });

    it("User can not increase bet with choice changing", async () => {
        const { tx } = await user2Client.bet({
            amount: 1,
            betting: tokenBetting,
            choice: 2
        })

        try {
            await user2Provider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("User can increase bet", async () => {
        let bettingData = await managerClient.fetchBetting(solBetting)
        const [config] = await managerClient.pda.config()
        const [vault] = await managerClient.pda.vault(config)
        const [user] = await managerClient.pda.user(user2Keypair.publicKey)
        let userData = await managerClient.fetchUser(user)
        const [bettingVault] = await managerClient.pda.bettingVault(solBetting)

        const configBalance = await managerProvider.connection.getBalance(vault)
        const managerBalance = await managerProvider.connection.getBalance(bettingData.manager)
        const user2Balance = await managerProvider.connection.getBalance(user2Keypair.publicKey)
        const referralBalance = await managerProvider.connection.getBalance(userData.referral)
        const bettingBalance = await managerProvider.connection.getBalance(bettingVault)

        const { tx: tx1, bet: bet1 } = await user2Client.bet({
            amount: 2,
            betting: solBetting,
            choice: 1
        })

        try {
            await user2Provider.sendAndConfirm(tx1)
        } catch (e) {
            console.log(e)
            throw e
        }

        const configBalancePost = await managerProvider.connection.getBalance(vault)
        const managerBalancePost = await managerProvider.connection.getBalance(bettingData.manager)
        const user2BalancePost = await managerProvider.connection.getBalance(user2Keypair.publicKey)
        const referralBalancePost = await managerProvider.connection.getBalance(userData.referral)
        const bettingBalancePost = await managerProvider.connection.getBalance(bettingVault)

        userData = await managerClient.fetchUser(user)
        let betData = await managerClient.fetchBet(bet1)
        bettingData = await managerClient.fetchBetting(solBetting)
        assert.equal(bettingData.leftVotesAmount, 1)
        assert.equal(bettingData.leftTokenAmount.toString(), '2707500000')
        assert.equal(userData.totalBets, 2)
        assert.equal(betData.amount.toString(), '2707500000')
        assert.equal(configBalancePost - configBalance, 99000000)
        assert.equal(managerBalancePost - managerBalance, 95000000)
        assert.equal(referralBalancePost - referralBalance, 1000000)
        assert.equal(bettingBalancePost - bettingBalance, 1805000000)
        assert.equal(user2Balance - user2BalancePost, 2000005000)

        bettingData = await managerClient.fetchBetting(tokenBetting)
        userData = await managerClient.fetchUser(user)
        const [bettingVaultToken] = await managerClient.pda.bettingVault(tokenBetting)

        const managerAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, managerKeypair.publicKey)).address
        const user2Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, user2Keypair.publicKey)).address
        const referralAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, userData.referral)).address
        const bettingAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, bettingVaultToken, true)).address
        const configAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, vault, true)).address

        const configBalanceToken = await managerProvider.connection.getTokenAccountBalance(configAssoc)
        const managerBalanceToken = await managerProvider.connection.getTokenAccountBalance(managerAssoc)
        const user2BalanceToken = await managerProvider.connection.getTokenAccountBalance(user2Assoc)
        const referralBalanceToken = await managerProvider.connection.getTokenAccountBalance(referralAssoc)
        const bettingBalanceToken = await managerProvider.connection.getTokenAccountBalance(bettingAssoc)

        const { tx: tx2, bet: bet2} = await user2Client.bet({
            amount: 2,
            betting: tokenBetting,
            choice: 1
        })

        try {
            await user2Provider.sendAndConfirm(tx2)
        } catch (e) {
            console.log(e)
            throw e
        }

        const configBalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(configAssoc)
        const managerBalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(managerAssoc)
        const user2BalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(user2Assoc)
        const referralBalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(referralAssoc)
        const bettingBalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(bettingAssoc)

        userData = await managerClient.fetchUser(user)
        betData = await managerClient.fetchBet(bet2)
        bettingData = await managerClient.fetchBetting(tokenBetting)
        assert.equal(bettingData.leftVotesAmount, 1)
        assert.equal(bettingData.leftTokenAmount.toString(), '2565000000')
        assert.equal(userData.totalBets, 2)
        assert.equal(betData.amount.toString(), '2565000000')
        assert.equal(Number(configBalanceTokenPost.value.amount) - Number(configBalanceToken.value.amount), 99000000)
        assert.equal(Number(managerBalanceTokenPost.value.amount) - Number(managerBalanceToken.value.amount), 190000000)
        assert.equal(Number(referralBalanceTokenPost.value.amount) - Number(referralBalanceToken.value.amount), 1000000)
        assert.equal(Number(bettingBalanceTokenPost.value.amount) - Number(bettingBalanceToken.value.amount), 1710000000)
        assert.equal(Number(user2BalanceToken.value.amount) - Number(user2BalanceTokenPost.value.amount), 2000000000)
    });

    it("Referee can not update betting before it will be finished", async () => {
        const { tx } = await refereeClient.updateBetting({
            betting: solBetting,
            choice: 1
        })

        try {
            await refereeProvider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("Referee can not update betting with wrong choice", async () => {
        await new Promise(resolve => setTimeout(resolve, 10000));
        const { tx } = await refereeClient.updateBetting({
            betting: solBetting,
            choice: 4
        })

        try {
            await refereeProvider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("Referee can update betting result", async () => {
        const { tx: tx1 } = await refereeClient.updateBetting({
            betting: solBetting,
            choice: 1
        })

        try {
            await refereeProvider.sendAndConfirm(tx1)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx2 } = await refereeClient.updateBetting({
            betting: tokenBetting,
            choice: 3
        })

        try {
            await refereeProvider.sendAndConfirm(tx2)
        } catch (e) {
            console.log(e)
            throw e
        }
    });

    it("Referee can not update betting if it is already updated", async () => {
        const { tx } = await refereeClient.updateBetting({
            betting: solBetting,
            choice: 3
        })

        try {
            await refereeProvider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("Non referee can not update betting", async () => {
        const { tx } = await managerClient.updateBetting({
            betting: solBetting,
            choice: 3
        })

        try {
            await managerProvider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("Admin can claim platform fee in SOL", async () => {
        const { tx } = await adminClient.claimPlatformFee({
            amount: 0.01,
            receiver: adminKeypair.publicKey
        })

        try {
            await adminProvider.sendAndConfirm(tx)
        } catch (e) {
            console.log(e)
            throw e
        }
    });

    it("Admin can claim platform fee in token", async () => {
        const { tx } = await adminClient.claimPlatformFee({
            amount: 0.01,
            receiver: adminKeypair.publicKey,
            token: mint
        })

        try {
            await adminProvider.sendAndConfirm(tx)
        } catch (e) {
            console.log(e)
            throw e
        }
    });

    it("User can not claim rewards if betting still opened", async () => {
        const startTime = Date.now();
        const { tx: tx1, betting: betting1 } = await managerClient.createBetting({
            description: "DESCRIPTION",
            endTime: new Date(startTime + 5000),
            fee: 50,
            leftOption: "UP",
            name: "Betting #1",
            referee: refereeKeypair.publicKey,
            rightOption: "DOWN",
            startTime: new Date(startTime - 100000),
        })

        solBetting = betting1

        try {
            await managerProvider.sendAndConfirm(tx1, [refereeKeypair])
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx2, betting: betting2 } = await managerClient.createBetting({
            description: "DESCRIPTION",
            endTime: new Date(startTime + 5000),
            fee: 50,
            leftOption: "UP",
            name: "Betting #2",
            referee: refereeKeypair.publicKey,
            rightOption: "DOWN",
            startTime: new Date(startTime - 100000),
            token: mint
        })

        tokenBetting = betting2

        try {
            await managerProvider.sendAndConfirm(tx2, [refereeKeypair])
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx3 } = await user1Client.bet({
            amount: 1,
            betting: solBetting,
            choice: 1
        })

        try {
            await user1Provider.sendAndConfirm(tx3)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx4 } = await user2Client.bet({
            amount: 2,
            betting: solBetting,
            choice: 1
        })

        try {
            await user2Provider.sendAndConfirm(tx4)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: txReg } = await user3Client.registrateUser({})

        try {
            await user3Provider.sendAndConfirm(txReg)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx5 } = await user3Client.bet({
            amount: 1,
            betting: solBetting,
            choice: 2
        })

        try {
            await user3Provider.sendAndConfirm(tx5)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx6 } = await user1Client.bet({
            amount: 1,
            betting: tokenBetting,
            choice: 1
        })

        try {
            await user1Provider.sendAndConfirm(tx6)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx7 } = await user2Client.bet({
            amount: 2,
            betting: tokenBetting,
            choice: 1
        })

        try {
            await user2Provider.sendAndConfirm(tx7)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx8 } = await user3Client.bet({
            amount: 1,
            betting: tokenBetting,
            choice: 2
        })

        try {
            await user3Provider.sendAndConfirm(tx8)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx } = await user2Client.claim({
            betting: solBetting
        })

        try {
            await user2Provider.sendAndConfirm(tx)
            assert.ok(false)
        } catch {
            assert.ok(true)
        }
    });

    it("User can claim rewards if betting ended", async () => {
        await new Promise(resolve => setTimeout(resolve, 5000));

        const { tx: tx1 } = await refereeClient.updateBetting({
            betting: solBetting,
            choice: 1
        })

        try {
            await refereeProvider.sendAndConfirm(tx1)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx2 } = await refereeClient.updateBetting({
            betting: tokenBetting,
            choice: 3
        })

        try {
            await refereeProvider.sendAndConfirm(tx2)
        } catch (e) {
            console.log(e)
            throw e
        }

        const [bettingVault] = await managerClient.pda.bettingVault(solBetting)
        const [bettingVaultToken] = await managerClient.pda.bettingVault(tokenBetting)

        const user1Balance = await managerProvider.connection.getBalance(user1Keypair.publicKey)
        const user2Balance = await managerProvider.connection.getBalance(user2Keypair.publicKey)
        const user3Balance = await managerProvider.connection.getBalance(user3Keypair.publicKey)
        const bettingBalance = await managerProvider.connection.getBalance(bettingVault)

        const { tx: tx3 } = await user1Client.claim({
            betting: solBetting
        })

        try {
            await user1Provider.sendAndConfirm(tx3)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx4 } = await user2Client.claim({
            betting: solBetting
        })

        try {
            await user2Provider.sendAndConfirm(tx4)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx5 } = await user3Client.claim({
            betting: solBetting
        })

        try {
            await user3Provider.sendAndConfirm(tx5)
        } catch (e) {
            console.log(e)
            throw e
        }

        const user1BalancePost = await managerProvider.connection.getBalance(user1Keypair.publicKey)
        const user2BalancePost = await managerProvider.connection.getBalance(user2Keypair.publicKey)
        const user3BalancePost = await managerProvider.connection.getBalance(user3Keypair.publicKey)
        const bettingBalancePost = await managerProvider.connection.getBalance(bettingVault)

        assert.equal(user1BalancePost - user1Balance, 1203031373) // 1.2 SOL
        assert.equal(user2BalancePost - user2Balance, 2406067746) // 2.4 SOL
        assert.equal(user3BalancePost - user3Balance, -5000) // rent exemption returned
        assert.equal(bettingBalance - bettingBalancePost, 3609109119) // -3.61 SOL

        const user1Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, user1Keypair, mint, user1Keypair.publicKey)).address
        const user2Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, user2Keypair, mint, user2Keypair.publicKey)).address
        const user3Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, user3Keypair, mint, user3Keypair.publicKey)).address
        const bettingAssoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, managerKeypair, mint, bettingVaultToken, true)).address

        const user1BalanceToken = await managerProvider.connection.getTokenAccountBalance(user1Assoc)
        const user2BalanceToken = await managerProvider.connection.getTokenAccountBalance(user2Assoc)
        const user3BalanceToken = await managerProvider.connection.getTokenAccountBalance(user3Assoc)
        const bettingBalanceToken = await managerProvider.connection.getTokenAccountBalance(bettingAssoc)

        const { tx: tx6 } = await user1Client.claim({
            betting: tokenBetting
        })

        try {
            await user1Provider.sendAndConfirm(tx6)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx7 } = await user2Client.claim({
            betting: tokenBetting
        })

        try {
            await user2Provider.sendAndConfirm(tx7)
        } catch (e) {
            console.log(e)
            throw e
        }

        const { tx: tx8 } = await user3Client.claim({
            betting: tokenBetting
        })

        try {
            await user3Provider.sendAndConfirm(tx8)
        } catch (e) {
            console.log(e)
            throw e
        }

        const user1BalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(user1Assoc)
        const user2BalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(user2Assoc)
        const user3BalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(user3Assoc)
        const bettingBalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(bettingAssoc)

        assert.equal(Number(user1BalanceTokenPost.value.amount) - Number(user1BalanceToken.value.amount), 902500000)
        assert.equal(Number(user2BalanceTokenPost.value.amount) - Number(user2BalanceToken.value.amount), 1805000000)
        assert.equal(Number(user3BalanceTokenPost.value.amount) - Number(user3BalanceToken.value.amount), 902500000)
        assert.equal(Number(bettingBalanceTokenPost.value.amount) - Number(bettingBalanceToken.value.amount), -3610000000)
    });

    it("Can transfer SOL or tokens through the SDK", async () => {
        const tx1 = await adminClient.transfer(user1Keypair.publicKey, 0.0001)

        const user1Assoc = (await getOrCreateAssociatedTokenAccount(managerProvider.connection, user1Keypair, mint, user1Keypair.publicKey)).address
        const user1Balance = await managerProvider.connection.getBalance(user1Keypair.publicKey)
        const user1BalanceToken = await managerProvider.connection.getTokenAccountBalance(user1Assoc)

        try {
            await adminProvider.sendAndConfirm(tx1)
        } catch (e) {
            console.log(e)
            throw e
        }

        const tx2 = await adminClient.transfer(user1Keypair.publicKey, 0.0001, mint)

        try {
            await adminProvider.sendAndConfirm(tx2)
        } catch (e) {
            console.log(e)
            throw e
        }

        const user1BalancePost = await managerProvider.connection.getBalance(user1Keypair.publicKey)
        const user1BalanceTokenPost = await managerProvider.connection.getTokenAccountBalance(user1Assoc)

        assert.equal(Number(user1BalanceTokenPost.value.amount) - Number(user1BalanceToken.value.amount), 100000)
        assert.equal(user1BalancePost - user1Balance, 100000)
    });
});

