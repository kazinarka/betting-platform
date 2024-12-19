use anchor_lang::prelude::*;

pub const MINIMUM_BET_AMOUNT: u64 = 1000000;

#[account]
pub struct Config {
    /// Admin address
    pub admin: Pubkey,
    /// Referral share percent
    pub referral_fee: u16,
    /// Fee that takes platform for each bet
    pub platform_fee: u16,
}

impl Config {
    pub const SEED: &'static [u8] = b"config";
    pub const SIZE: usize = 8 + 32 + 2 + 2;
}

#[account]
pub struct User {
    /// User wallet address
    pub wallet: Pubkey,
    /// Referral wallet address
    pub referral: Option<Pubkey>,
    /// Total amount of bets made by the user
    pub total_bets: u64,
}

impl User {
    pub const SEED: &'static [u8] = b"user";
    pub const SIZE: usize = 8 + 32 + (1 + 32) + 8;
}

#[account]
pub struct Betting {
    /// Manager wallet address
    pub manager: Pubkey,
    /// Referee wallet address
    pub referee: Pubkey,
    /// Manager fee
    pub fee: u16,
    /// Betting name
    pub name: String,
    /// Betting description
    pub description: String,
    /// Left option name
    pub left_option: String,
    /// Right option name
    pub right_option: String,
    /// Amount of votes for left option
    pub left_votes_amount: u64,
    /// Amount of votes for right option
    pub right_votes_amount: u64,
    /// Total amount of tokens locked by left option
    pub left_token_amount: u64,
    /// Total amount of tokens locked by right option
    pub right_token_amount: u64,
    /// The unix timestamp at which the betting starts
    pub start_time: i64,
    /// The unix timestamp at which the betting ends
    pub end_time: i64,
    /// Result of betting
    pub result: Result,
    /// Bet currency, if None -> SOL
    pub token: Option<Pubkey>
}

impl Betting {
    pub const SEED: &'static [u8] = b"betting";
    pub fn size(name: String, description: String, left_option: String, right_option: String) -> usize {
        let fixed_size = 8 + 32 + 32 + 2 + 8 + 8 + 8 + 8 + 8 + 8 + 1 + (1 + 32);

        let name_size = 4 + name.len();
        let description_size = 4 + description.len();
        let left_option_size = 4 + left_option.len();
        let right_option_size = 4 + right_option.len();

        fixed_size + name_size + description_size + left_option_size + right_option_size
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum Result {
    Undefined,
    Left,
    Right,
    Draw
}

#[account]
pub struct Bet {
    /// User account address
    pub user: Pubkey,
    /// Betting account address
    pub betting: Pubkey,
    /// Bet amount locked
    pub amount: u64,
    /// Index of choice (1 - left option, 2 - right option)
    pub choice: u8,
    /// Bet time
    pub timestamp: i64,
    /// Is bet claimed
    pub claimed: bool
}

impl Bet {
    pub const SEED: &'static [u8] = b"bet";
    pub const SIZE: usize = 8 + 32 + 32 + 8 + 1 + 8 + 1;
}
