use anchor_lang::prelude::*;

use crate::{state::Config, errors::ErrorCode};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct UpdateConfigArgs {
    admin: Option<Pubkey>,
    referral_fee: Option<u16>,
    platform_fee: Option<u16>,
}

/// The admin can update config.
pub fn handle(ctx: Context<UpdateConfig>, args: UpdateConfigArgs) -> Result<()> {
    let config = &mut ctx.accounts.config;

    if config.admin != Pubkey::default() && ctx.accounts.authority.key() != config.admin {
        return Err(ErrorCode::Unauthorized.into());
    }

    if let Some(admin) = args.admin {
        config.admin = admin
    }

    if let Some(referral_fee) = args.referral_fee {
        config.referral_fee = referral_fee
    }

    if let Some(platform_fee) = args.platform_fee {
        config.platform_fee = platform_fee
    }

    Ok(())
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init_if_needed,
        seeds = [Config::SEED],
        bump,
        payer = authority,
        space = Config::SIZE
    )]
    pub config: Box<Account<'info, Config>>,

    pub system_program: Program<'info, System>,
}
