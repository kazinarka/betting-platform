use anchor_lang::prelude::*;

use crate::{state::User, errors::ErrorCode};

/// The admin can update config.
pub fn handle(ctx: Context<RegistrateUser>, referral: Option<Pubkey>) -> Result<()> {
    let user = &mut ctx.accounts.user;
    let authority = ctx.accounts.authority.key();

    if referral == Some(authority) {
        return Err(ErrorCode::SelfReferringProhibited.into());
    }

    user.wallet = ctx.accounts.authority.key();
    user.referral = referral;
    user.total_bets = 0;

    Ok(())
}

#[derive(Accounts)]
pub struct RegistrateUser<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        seeds = [User::SEED, authority.key().as_ref()],
        bump,
        payer = authority,
        space = User::SIZE
    )]
    pub user: Box<Account<'info, User>>,

    pub system_program: Program<'info, System>,
}
