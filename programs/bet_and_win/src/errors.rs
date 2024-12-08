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
}
