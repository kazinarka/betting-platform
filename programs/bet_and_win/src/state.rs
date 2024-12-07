use anchor_lang::prelude::*;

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
