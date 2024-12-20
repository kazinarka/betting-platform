import { BN, web3 } from '@coral-xyz/anchor'
import log from 'loglevel'
import { useContext } from '../context'

interface UpdateConfigOpts {
    admin?: string,
    referralFee?: number,
    platformFee?: number,
}

export async function updateConfig(opts: UpdateConfigOpts) {
    const { provider, client } = useContext()

    const { tx } = await client.updateConfig({
        admin: opts.admin ? new web3.PublicKey(opts.admin) : undefined,
        referralFee: opts.referralFee,
        platformFee: opts.platformFee
    })

    try {
        const signature = await provider.sendAndConfirm(tx)
        log.info(`Signature: ${signature}`)
        log.info('OK')
    } catch (e) {
        log.info('Error')
        console.log(e)
    }

    await showConfigData()
}

export async function showConfigData() {
    const { client } = useContext()
    const [config] = await client.pda.config()
    const configData = await client.fetchConfig(config)
    log.info('--------------------------------------------------------------------------')
    log.info(`admin: ${configData.admin.toString()}`)
    log.info(`referral fee: ${configData.referralFee / 10}%`)
    log.info(`platform fee: ${configData.platformFee / 10}%`)
    log.info('--------------------------------------------------------------------------')
}
