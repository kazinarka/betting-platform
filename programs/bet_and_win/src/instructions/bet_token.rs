use anchor_lang::prelude::*;
use anchor_spl::token;

use crate::{state::{Betting, User, Bet, Config, MINIMUM_BET_AMOUNT}, errors::ErrorCode, state};

pub fn handle(ctx: Context<BetToken>, _name: String, amount: u64, choice: u8) -> Result<()> {
    let betting = &mut ctx.accounts.betting;
    let user = &mut ctx.accounts.user;
    let bet = &mut ctx.accounts.bet;
    let config = &ctx.accounts.config;
    let clock = Clock::get()?;

    if bet.choice != 0 && choice != bet.choice {
        return Err(ErrorCode::ChangingChoiceProhibited.into());
    }

    if choice != 1 && choice != 2 {
        return Err(ErrorCode::WrongChoice.into());
    }

    if amount < MINIMUM_BET_AMOUNT {
        return Err(ErrorCode::UnderMinimumBetAmount.into());
    }

    if betting.result != state::Result::Undefined || betting.end_time < clock.unix_timestamp || betting.start_time > clock.unix_timestamp {
        return Err(ErrorCode::BettingClosed.into());
    }

    let fee_amount = amount / 1000 * config.platform_fee.clone() as u64;
    let mut platform_fee_amount = fee_amount.clone();
    let remaining_amount = amount.clone() - fee_amount;
    let manager_fee_amount = remaining_amount.clone() / 1000 * betting.fee.clone() as u64;
    let bet_amount = remaining_amount - manager_fee_amount.clone();

    if user.referral.is_some() {
        if Some(ctx.accounts.referral.key()) != user.referral {
            return Err(ErrorCode::WrongReferral.into());
        }

        let referral_fee_amount = fee_amount.clone() / 1000 * config.referral_fee.clone() as u64;
        platform_fee_amount -= referral_fee_amount.clone();

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                token::Transfer {
                    from: ctx.accounts.source.to_account_info(),
                    to: ctx.accounts.destination_referral.to_account_info(),
                    authority: ctx.accounts.authority.to_account_info(),
                },
            ),
            referral_fee_amount,
        ).map_err(|_| ErrorCode::InsufficientFunds)?;
    }

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            token::Transfer {
                from: ctx.accounts.source.to_account_info(),
                to: ctx.accounts.destination_config.to_account_info(),
                authority: ctx.accounts.authority.to_account_info(),
            },
        ),
        platform_fee_amount,
    ).map_err(|_| ErrorCode::InsufficientFunds)?;

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            token::Transfer {
                from: ctx.accounts.source.to_account_info(),
                to: ctx.accounts.destination_manager.to_account_info(),
                authority: ctx.accounts.authority.to_account_info(),
            },
        ),
        manager_fee_amount,
    ).map_err(|_| ErrorCode::InsufficientFunds)?;

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            token::Transfer {
                from: ctx.accounts.source.to_account_info(),
                to: ctx.accounts.destination.to_account_info(),
                authority: ctx.accounts.authority.to_account_info(),
            },
        ),
        bet_amount,
    ).map_err(|_| ErrorCode::InsufficientFunds)?;

    let mut iterator = 0;
    if bet.amount == 0 {
        iterator = 1;
    }

    user.total_bets += iterator.clone();

    if choice == 1 {
        betting.left_votes_amount += iterator;
        betting.left_token_amount += bet_amount.clone();
    } else if choice == 2 {
        betting.right_votes_amount += iterator;
        betting.right_token_amount += bet_amount.clone();
    }

    bet.user = user.key();
    bet.amount += bet_amount.clone();
    bet.betting = betting.key();
    bet.choice = choice;
    bet.timestamp = clock.unix_timestamp;

    Ok(())
}

#[derive(Accounts)]
#[instruction(name: String)]
pub struct BetToken<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    /// CHECK: manager wallet
    #[account(mut)]
    pub manager: AccountInfo<'info>,

    /// CHECK: referral wallet
    #[account(mut)]
    pub referral: AccountInfo<'info>,

    #[account(
        mut,
        seeds = [Betting::SEED, manager.key().as_ref(), name.as_bytes()],
        bump,
        constraint = betting.token == Some(token.key())
    )]
    pub betting: Box<Account<'info, Betting>>,

    #[account(
        mut,
        seeds = [User::SEED, authority.key().as_ref()],
        bump,
    )]
    pub user: Box<Account<'info, User>>,

    #[account(
        init_if_needed,
        seeds = [Bet::SEED, authority.key().as_ref(), betting.key().as_ref()],
        bump,
        payer = authority,
        space = Bet::SIZE
    )]
    pub bet: Box<Account<'info, Bet>>,

    #[account(
        mut,
        seeds = [Config::SEED],
        bump,
    )]
    pub config: Box<Account<'info, Config>>,

    /// CHECK: fee vault
    #[account(mut, seeds = [config.key().as_ref()], bump)]
    pub fee_vault: AccountInfo<'info>,

    /// CHECK: betting vault
    #[account(mut, seeds = [betting.key().as_ref()], bump)]
    pub betting_vault: AccountInfo<'info>,

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = authority,
    )]
    pub source: Account<'info, token::TokenAccount>,

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = betting_vault,
    )]
    pub destination: Box<Account<'info, token::TokenAccount>>,

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = fee_vault,
    )]
    pub destination_config: Box<Account<'info, token::TokenAccount>>,

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = manager,
    )]
    pub destination_manager: Box<Account<'info, token::TokenAccount>>,

    #[account(
        mut,
        associated_token::mint = token,
        associated_token::authority = referral,
    )]
    pub destination_referral: Box<Account<'info, token::TokenAccount>>,

    #[account(mut)]
    pub token: Box<Account<'info, token::Mint>>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, token::Token>,
}
