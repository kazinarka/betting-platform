export * from './Bet'
export * from './Betting'
export * from './Config'
export * from './User'

import { Config } from './Config'
import { User } from './User'
import { Betting } from './Betting'
import { Bet } from './Bet'

export const accountProviders = { Config, User, Betting, Bet }
