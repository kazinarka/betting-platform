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
