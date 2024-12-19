use anchor_lang::prelude::*;
mod instructions;
mod state;
mod errors;

use crate::instructions::*;

declare_id!("7etNBa4NoezntPPo9oqUgSKghRBipjXLsSXX5dAohBfQ");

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

    pub fn bet_sol(ctx: Context<BetSol>, name: String, amount: u64, choice: u8) -> Result<()> {
        bet_sol::handle(ctx, name, amount, choice)
    }

    pub fn bet_token(ctx: Context<BetToken>, name: String, amount: u64, choice: u8) -> Result<()> {
        bet_token::handle(ctx, name, amount, choice)
    }

    pub fn update_betting(ctx: Context<UpdateBetting>, name: String, choice: u8) -> Result<()> {
        update_betting::handle(ctx, name, choice)
    }

    pub fn claim_sol(ctx: Context<ClaimSol>, name: String) -> Result<()> {
        claim_sol::handle(ctx, name)
    }

    pub fn claim_token(ctx: Context<ClaimToken>, name: String) -> Result<()> {
        claim_token::handle(ctx, name)
    }
}
