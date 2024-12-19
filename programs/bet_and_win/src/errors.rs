use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("Unauthorized action")]
    Unauthorized,
    #[msg("Insufficient funds")]
    InsufficientFunds,
    #[msg("Self referring is not allowed")]
    SelfReferringProhibited,
    #[msg("Fee percent can not be grater or equal to 100%")]
    WrongFee,
    #[msg("Bet amount is lower than 1000000 lamports")]
    UnderMinimumBetAmount,
    #[msg("Betting is closed")]
    BettingClosed,
    #[msg("Betting is still opened")]
    BettingStillOpened,
    #[msg("Wrong referral passed")]
    WrongReferral,
    #[msg("Changing bet choice is not allowed")]
    ChangingChoiceProhibited,
    #[msg("Wrong choice of bet side")]
    WrongChoice,
    #[msg("Bet rewards already claimed")]
    AlreadyClaimed,
}
