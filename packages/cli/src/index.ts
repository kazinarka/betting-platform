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

const manager = cli.command('manager')

manager.command('create-betting')
    .description('Create new betting')
    .requiredOption('-n, --name <NAME>', 'Betting name. Should be unique')
    .requiredOption('-d, --description <DESCRIPTION>', 'Betting description. Should contain the betting type')
    .requiredOption('-L, --left-option <LEFT_OPTION>', 'Left vote option')
    .requiredOption('-R, --right-option <RIGHT_OPTION>', 'Right vote option')
    .requiredOption('-f, --fee <FEE>', 'Manager fee')
    .requiredOption('-rw, --referee-wallet <REFEREE_WALLET_PATH>', 'Referee keypair file path to sigh the transaction')
    .requiredOption('-s, --start-in <START_IN>', 'Amount in hours to start betting from current time')
    .requiredOption('-e, --end-in <END_IN>', 'Amount in hours to end betting from start time')
    .option('-t, --token <TOKEN>', 'Betting currency. If no - default SOL')
    .action(actions.createBetting)

manager.command('show-betting')
    .description('Show betting data')
    .requiredOption('-m, --manager <MANAGER>', 'Manager address')
    .requiredOption('-n, --name <NAME>', 'Betting name. Should be unique')
    .action(actions.showBettingData)

manager.command('show-bettings')
    .description('Show bettings data filtered')
    .option('-m, --manager <MANAGER>', 'Manager address')
    .option('-r, --referee <REFEREE>', 'Referee address')
    .option('-n, --name <NAME>', 'Betting name. Should be unique')
    .option('-t, --type <TYPE>', 'Betting type. Sport, Crypto, Events')
    .option('-o, --opened <OPENED>', 'yes - to show only opened bettings; no - for closed; nothing for all')
    .action(actions.showBettingsData)

const referee = cli.command('referee')

referee.command('update-betting')
    .description('Update betting result')
    .requiredOption('-n, --name <NAME>', 'Betting name. Should be unique')
    .requiredOption('-m, --manager <MANAGER>', 'Manager address')
    .requiredOption('-C, --choice <CHOICE>', 'Betting result. left, right, draw')
    .action(actions.updateBetting)

cli.parseAsync(process.argv).then(
    () => {},
    (e: unknown) => {
        throw e
    },
)
