use anchor_lang::prelude::*;
use anchor_spl::token;

use crate::{state::{Betting, Bet}, errors::ErrorCode, state};

pub fn handle(ctx: Context<ClaimToken>, _name: String) -> Result<()> {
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
                let (reward_total_amount, bet_total_amount) = match choice {
                    state::Result::Left => (betting.right_token_amount.clone(), betting.left_token_amount.clone()),
                    _ => (betting.left_token_amount.clone(), betting.right_token_amount.clone())
                };

                let bet_share_percent = bet.amount.clone() as f64 / bet_total_amount as f64;
                let reward_amount = (reward_total_amount as f64 * bet_share_percent).floor() as u64;

                bet.amount.clone() + reward_amount
            } else {
                0
            }
        }
    };

    if amount != 0 {
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                token::Transfer {
                    from: ctx.accounts.source.to_account_info(),
                    to: ctx.accounts.destination.to_account_info(),
                    authority: ctx.accounts.betting_vault.to_account_info(),
                },
                &[&vault_authority_seeds],
            ),
            amount,
        ).map_err(|_| ErrorCode::InsufficientFunds)?;
    }

    bet.claimed = true;

    Ok(())
}

#[derive(Accounts)]
#[instruction(name: String)]
pub struct ClaimToken<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    /// CHECK: manager wallet
    pub manager: AccountInfo<'info>,

    #[account(
        seeds = [Betting::SEED, manager.key().as_ref(), name.as_bytes()],
        bump,
        constraint = betting.token == Some(token.key())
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

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = betting_vault,
    )]
    pub source: Account<'info, token::TokenAccount>,

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = authority,
    )]
    pub destination: Account<'info, token::TokenAccount>,

    #[account(mut)]
    pub token: Box<Account<'info, token::Mint>>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, token::Token>,
}
