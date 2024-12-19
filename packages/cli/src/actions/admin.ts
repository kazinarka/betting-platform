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
}
