use anchor_lang::prelude::*;
use anchor_spl::token;

use crate::{state::Config, errors::ErrorCode};

/// The admin can update config.
pub fn handle(ctx: Context<ClaimTokenPlatformFee>, amount: u64) -> Result<()> {
    let config = &ctx.accounts.config;
    let vault_authority_seeds = [Config::SEED, &[ctx.bumps["config"]]];

    if ctx.accounts.authority.key() != config.admin {
        return Err(ErrorCode::Unauthorized.into());
    }

    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            token::Transfer {
                from: ctx.accounts.source.to_account_info(),
                to: ctx.accounts.destination.to_account_info(),
                authority: ctx.accounts.config.to_account_info(),
            },
            &[&vault_authority_seeds],
        ),
        amount,
    ).map_err(|_| ErrorCode::InsufficientFunds)?;

    Ok(())
}

#[derive(Accounts)]
pub struct ClaimTokenPlatformFee<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        seeds = [Config::SEED],
        bump,
    )]
    pub config: Box<Account<'info, Config>>,

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = config,
    )]
    pub source: Account<'info, token::TokenAccount>,

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = receiver,
    )]
    pub destination: Account<'info, token::TokenAccount>,

    #[account(mut)]
    pub token: Box<Account<'info, token::Mint>>,

    /// CHECK: any wallet
    pub receiver: AccountInfo<'info>,

    pub token_program: Program<'info, token::Token>,
}
