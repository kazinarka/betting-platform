import { web3 } from '@coral-xyz/anchor'
import log from 'loglevel'
import { useContext } from '../context'
import {Keypair} from "@solana/web3.js";
import {Buffer} from "buffer";
import fs from "fs";
import { getTokenSymbol, Betting } from '@bet-and-win/sdk'

interface UpdateBettingOpts {
    name: string,
    manager: string,
    choice: string
}

export async function updateBetting(opts: UpdateBettingOpts) {
    const { provider, client } = useContext()

    let choice = 0
    if (opts.choice.toLowerCase() === 'left') {
        choice = 1
    } else if (opts.choice.toLowerCase() === 'right') {
        choice = 2
    } else if (opts.choice.toLowerCase() === 'draw') {
        choice = 3
    }

    const [betting] = await client.pda.betting(new web3.PublicKey(opts.manager), opts.name)

    const { tx } = await client.updateBetting({
        betting,
        choice
    })

    try {
        const signature = await provider.sendAndConfirm(tx)
        log.info(`Signature: ${signature}`)
        log.info('OK')
    } catch (e) {
        log.info('Error')
        console.log(e)
    }

    await showBettingData({manager: opts.manager, name: opts.name})
}

interface CreateBettingOpts {
    name: string,
    description: string,
    leftOption: string,
    rightOption: string,
    fee: 100,
    refereeWallet: string,
    startIn: number,
    endIn: number,
    token?: string
}

export async function createBetting(opts: CreateBettingOpts) {
    const { provider, client } = useContext()

    const startTime = Date.now() + opts.startIn * 60 * 60 * 1000;
    const endTime = startTime + opts.endIn * 60 * 60 * 1000;

    const refereeKeypair = Keypair.fromSecretKey(Buffer.from(JSON.parse(fs.readFileSync(opts.refereeWallet).toString())))

    const { tx } = await client.createBetting({
        description: opts.description,
        endTime: new Date(endTime),
        fee: opts.fee,
        leftOption: opts.leftOption,
        name: opts.name,
        referee: refereeKeypair.publicKey,
        rightOption: opts.rightOption,
        startTime: new Date(startTime),
        token: opts.token ? new web3.PublicKey(opts.token) : undefined,
    })

    try {
        const signature = await provider.sendAndConfirm(tx, [refereeKeypair])
        log.info(`Signature: ${signature}`)
        log.info('OK')
    } catch (e) {
        log.info('Error')
        console.log(e)
    }

    await showBettingData({manager: client.wallet.publicKey.toString(), name: opts.name})
}

interface ShowBettingOpts {
    manager: string,
    name: string
}

export async function showBettingData(opts: ShowBettingOpts) {
    const { client } = useContext()
    const [betting] = await client.pda.betting(new web3.PublicKey(opts.manager), opts.name)
    const bettingData = await client.fetchBetting(betting)
    await logBettingData(bettingData)
}

interface ShowBettingsOpts {
    manager?: string,
    referee?: string,
    name?: string,
    type?: string
    opened?: string
}

export async function showBettingsData(opts: ShowBettingsOpts) {
    const { client } = useContext()
    console.log(opts.opened != undefined ? opts.opened.toLowerCase() == 'yes' : undefined)
    const bettingData = await client.findBettingsFiltered(
        opts.manager ? new web3.PublicKey(opts.manager) : undefined,
        opts.referee ? new web3.PublicKey(opts.referee) : undefined,
        opts.name,
        opts.type,
        opts.opened != undefined ? opts.opened.toLowerCase() == 'yes' : undefined
    )
    for (const d of bettingData) {
        log.info('--------------------------------------------------------------------------')
        // @ts-ignore
        log.info(`name: ${d.account.name}`)
        // @ts-ignore
        log.info(`See more info: \npnpm cli manager show-betting -m ${d.account.manager.toString()} -n ${d.account.name}`)
    }
}

async function logBettingData(bettingData: Betting) {
    const { provider } = useContext()
    const result = JSON.stringify(bettingData.result)
    let resultFormatted
    if (result.includes('left')) {
        resultFormatted = 'Left'
    } else if (result.includes('right')) {
        resultFormatted = 'Right'
    } else if (result.includes('draw')) {
        resultFormatted = 'Draw'
    } else {
        resultFormatted = 'Undefined'
    }

    log.info('--------------------------------------------------------------------------')
    log.info(`manager: ${bettingData.manager.toString()}`)
    log.info(`referee: ${bettingData.referee.toString()}`)
    log.info(`manager fee: ${bettingData.fee / 10}%`)
    log.info(`name: ${bettingData.name}`)
    log.info(`description: ${bettingData.description}`)
    log.info(`left: ${bettingData.leftOption}`)
    log.info(`right: ${bettingData.rightOption}`)
    log.info(`left votes amount: ${bettingData.leftVotesAmount.toString()}`)
    log.info(`right votes amount: ${bettingData.rightVotesAmount.toString()}`)
    log.info(`left token amount: ${bettingData.leftTokenAmount.toString()}`)
    log.info(`right token amount: ${bettingData.rightTokenAmount.toString()}`)
    log.info(`start time: ${new Date(Number(bettingData.startTime) * 1000)}`)
    log.info(`end time: ${new Date(Number(bettingData.endTime) * 1000)}`)
    log.info(`result: ${resultFormatted}`)
    log.info(`token: ${await getTokenSymbol(provider.connection.rpcEndpoint, bettingData.token == null ? undefined : bettingData.token.toString())}`)
    if (bettingData.token != null) {
        log.info('token address:', bettingData.token.toString())
    }
    log.info('--------------------------------------------------------------------------')
}
