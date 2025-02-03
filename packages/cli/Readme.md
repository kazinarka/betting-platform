# bet-and-win CLI v.0.0.1

CLI for bet-and-win program.

# Commands

```bash
pnpm cli -c <CLUSTER> -k <PATH_TO_PRIVATE_KEY> -l <LOG_LEVEL> <COMMAND>
```

CLUSTER: mainnet-beta, testnet or devnet; devnet is the default value

PATH_TO_PRIVATE_KEY: the default value is ${process.env.HOME}/.config/solana/id.json

LOG_LEVEL: info, error or warn

COMMAND: the main command that determines the request that will be sent to the smart-converter contract

### Example

Running the command (admin show-config) for the Testnet cluster:

```bash
pnpm cli -c testnet admin show-config
```

Running the command (admin show-config) for the default Devnet cluster:

```bash
pnpm cli admin show-config
```

> NOTE: The command takes required and optional arguments. To view them, run it with -h or --help.

```bash
pnpm cli admin show-config -h
```

-------------------------------------------------------
Admin
-------------------------------------------------------

> NOTE: The parentheses at the end specify a role that can call the instruction.

Update config: (admin)

```bash
pnpm cli admin update-config
```

Show config info:

```bash
pnpm cli admin show-config
```

-------------------------------------------------------
Manager
-------------------------------------------------------

Create betting:

```bash
pnpm cli manager create-betting
```

Show betting:

```bash
pnpm cli manager show-betting
```

Show bettings filtered:

```bash
pnpm cli manager show-bettings
```

-------------------------------------------------------
Referee
-------------------------------------------------------

Update betting result: (referee)

```bash
pnpm cli referee update-betting
```
