use anchor_lang::prelude::*;
use anchor_lang::system_program;

use crate::{state::{Betting, Bet}, errors::ErrorCode, state};

pub fn handle(ctx: Context<ClaimSol>, _name: String) -> Result<()> {
    let betting = &ctx.accounts.betting;
    let bet = &mut ctx.accounts.bet;
    let betting_key = betting.key();
    let vault_authority_seeds = [betting_key.as_ref(), &[ctx.bumps["betting_vault"]]];

    if bet.claimed == true {
        return Err(ErrorCode::AlreadyClaimed.into());
    };

    let choice = match bet.choice {
        1 => state::Result::Left,
        _ => state::Result::Right
    };

    let amount = match betting.result {
        state::Result::Undefined => {
            return Err(ErrorCode::BettingStillOpened.into());
        }
        _ => {
            if betting.result == state::Result::Draw {
                bet.amount.clone()
            } else if betting.result == choice {
                let (reward_total_amount_with_rent, bet_total_amount) = match choice {
                    state::Result::Left => (betting.right_token_amount.clone(), betting.left_token_amount.clone()),
                    _ => (betting.left_token_amount.clone(), betting.right_token_amount.clone())
                };

                let rent = Rent::get()?;
                let min_balance = rent.minimum_balance(ctx.accounts.betting_vault.to_account_info().data_len());

                if reward_total_amount_with_rent > min_balance {
                    let reward_total_amount = reward_total_amount_with_rent - min_balance;

                    let bet_share_percent = bet.amount.clone() as f64 / bet_total_amount as f64;
                    let reward_amount = (reward_total_amount as f64 * bet_share_percent).floor() as u64;

                    bet.amount.clone() + reward_amount
                } else {
                    bet.amount.clone()
                }
            } else {
                0
            }
        }
    };

    if amount != 0 {
        system_program::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer {
                    from: ctx.accounts.betting_vault.to_account_info(),
                    to: ctx.accounts.authority.to_account_info(),
                },
                &[&vault_authority_seeds]
            ),
            amount,
        ).map_err(|_| ErrorCode::InsufficientFunds)?;
    }

    bet.claimed = true;

    Ok(())
}

#[derive(Accounts)]
#[instruction(name: String)]
pub struct ClaimSol<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    /// CHECK: manager wallet
    pub manager: AccountInfo<'info>,

    #[account(
        seeds = [Betting::SEED, manager.key().as_ref(), name.as_bytes()],
        bump,
        constraint = betting.token == None
    )]
    pub betting: Box<Account<'info, Betting>>,

    #[account(
        mut,
        seeds = [Bet::SEED, authority.key().as_ref(), betting.key().as_ref()],
        bump,
    )]
    pub bet: Box<Account<'info, Bet>>,

    /// CHECK: betting vault
    #[account(mut, seeds = [betting.key().as_ref()], bump)]
    pub betting_vault: AccountInfo<'info>,

    pub system_program: Program<'info, System>,
}
