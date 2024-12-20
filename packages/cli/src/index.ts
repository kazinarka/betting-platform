import type { Command } from 'commander'
import { program as cli } from 'commander'
import log from 'loglevel'
import { version } from '../package.json'
import * as actions from './actions'
import { initContext } from './context'

const DEFAULT_LOG_LEVEL = 'info'
const DEFAULT_CLUSTER = 'devnet' // 'https://devnet.rpcpool.com'
const DEFAULT_KEYPAIR = `${process.env.HOME}/.config/solana/id.json`

cli
    .version(version)
    .allowExcessArguments(false)
    .option('-c, --cluster <CLUSTER>', 'Solana cluster', DEFAULT_CLUSTER)
    .option('-k, --keypair <KEYPAIR>', 'Filepath or URL to a keypair', DEFAULT_KEYPAIR)
    .option('-l, --log-level <LEVEL>', 'Log level', DEFAULT_LOG_LEVEL)  // Remove the setter here
    .hook('preAction', async (command: Command) => {
        const opts = command.opts() as any
        log.setLevel(opts.logLevel)  // Set the log level here
        const { provider, cluster } = initContext(opts)
        log.info(`# CLI version: ${version}`)
        log.info(`# Keypair: ${provider.wallet.publicKey}`)
        log.info(`# Cluster: ${cluster}`)
        log.info(command.opts())
    })

const admin = cli.command('admin')

admin.command('update-config')
    .description('Update platform config')
    .option('-a, --admin <ADMIN>', 'Admin wallet')
    .option('-r, --referral-fee <REFERRAL_FEE>', 'Tx fee payer')
    .option('-p, --platform-fee <PLATFORM_FEE>', 'Tx fee payer')
    .action(actions.updateConfig)

admin.command('show-config')
    .description('Show platform config')
    .action(actions.showConfigData)

cli.parseAsync(process.argv).then(
    () => {},
    (e: unknown) => {
        throw e
    },
)
