use anchor_lang::{prelude::*, system_program};

use crate::{state::Config, errors::ErrorCode};

/// The admin can update config.
pub fn handle(ctx: Context<ClaimSolPlatformFee>, amount: u64) -> Result<()> {
    let config = &ctx.accounts.config;
    let vault_authority_seeds = [Config::SEED, &[ctx.bumps["config"]]];

    if ctx.accounts.authority.key() != config.admin {
        return Err(ErrorCode::Unauthorized.into());
    }

    system_program::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.config.to_account_info(),
                to: ctx.accounts.receiver.to_account_info(),
            },
            &[&vault_authority_seeds],
        ),
        amount,
    ).map_err(|_| ErrorCode::InsufficientFunds)?;

    Ok(())
}

#[derive(Accounts)]
pub struct ClaimSolPlatformFee<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        seeds = [Config::SEED],
        bump,
    )]
    pub config: Box<Account<'info, Config>>,

    /// CHECK: any wallet
    pub receiver: AccountInfo<'info>,

    pub system_program: Program<'info, System>,
}
