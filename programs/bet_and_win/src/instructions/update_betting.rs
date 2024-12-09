use anchor_lang::prelude::*;

use crate::{state::Betting, errors::ErrorCode, state};

pub fn handle(ctx: Context<UpdateBetting>, _name: String, result: u8) -> Result<()> {
    let betting = &mut ctx.accounts.betting;
    let clock = Clock::get()?;

    if betting.result != state::Result::Undefined {
        return Err(ErrorCode::BettingClosed.into());
    }

    if betting.end_time >= clock.unix_timestamp {
        return Err(ErrorCode::BettingStillOpened.into());
    }

    betting.result = match result {
        1 => state::Result::Left,
        2 => state::Result::Right,
        3 => state::Result::Draw,
        _ => {
            return Err(ErrorCode::WrongChoice.into());
        }
    };

    Ok(())
}

#[derive(Accounts)]
#[instruction(name: String)]
pub struct UpdateBetting<'info> {
    /// CHECK: manager wallet
    pub manager: AccountInfo<'info>,

    #[account(mut)]
    pub referee: Signer<'info>,

    #[account(
        mut,
        seeds = [Betting::SEED, manager.key().as_ref(), name.as_bytes()],
        bump,
        has_one = referee
    )]
    pub betting: Box<Account<'info, Betting>>,
}
