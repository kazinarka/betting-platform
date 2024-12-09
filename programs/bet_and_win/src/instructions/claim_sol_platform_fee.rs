use anchor_lang::{prelude::*, system_program};

use crate::{state::Config, errors::ErrorCode};

pub fn handle(ctx: Context<ClaimSolPlatformFee>, amount: u64) -> Result<()> {
    let config = &ctx.accounts.config;
    let config_key = config.key();
    let vault_authority_seeds = [config_key.as_ref(), &[ctx.bumps["fee_vault"]]];

    if ctx.accounts.authority.key() != config.admin {
        return Err(ErrorCode::Unauthorized.into());
    }

    system_program::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.fee_vault.to_account_info(),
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
        mut,
        seeds = [Config::SEED],
        bump,
    )]
    pub config: Box<Account<'info, Config>>,

    /// CHECK: fee vault
    #[account(mut, seeds = [config.key().as_ref()], bump)]
    pub fee_vault: AccountInfo<'info>,

    /// CHECK: any wallet
    #[account(mut)]
    pub receiver: AccountInfo<'info>,

    pub system_program: Program<'info, System>,
}
