use anchor_lang::prelude::*;
mod instructions;
mod state;
mod errors;

use crate::instructions::*;

declare_id!("8KMQsQmKVudXYFRkjxm2GtQytrJxhkNUZBXgJ2oYwtCr");

#[program]
pub mod bet_and_win {
    use super::*;

    pub fn update_config(ctx: Context<UpdateConfig>, args: UpdateConfigArgs) -> Result<()> {
        update_config::handle(ctx, args)
    }

    pub fn claim_sol_platform_fee(ctx: Context<ClaimSolPlatformFee>, amount: u64) -> Result<()> {
        claim_sol_platform_fee::handle(ctx, amount)
    }

    pub fn claim_token_platform_fee(ctx: Context<ClaimTokenPlatformFee>, amount: u64) -> Result<()> {
        claim_token_platform_fee::handle(ctx, amount)
    }

    pub fn registrate_user(ctx: Context<RegistrateUser>, referral: Option<Pubkey>) -> Result<()> {
        registrate_user::handle(ctx, referral)
    }

    pub fn create_betting(ctx: Context<CreateBetting>, args: CreateBettingArgs) -> Result<()> {
        create_betting::handle(ctx, args)
    }
}
