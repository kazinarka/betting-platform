use anchor_lang::prelude::*;

use crate::{state::Betting, errors::ErrorCode, state};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct CreateBettingArgs {
    name: String,
    description: String,
    left_option: String,
    right_option: String,
    fee: u16,
    start_time: i64,
    end_time: i64,
    token: Option<Pubkey>,
}

pub fn handle(ctx: Context<CreateBetting>, args: CreateBettingArgs) -> Result<()> {
    let betting = &mut ctx.accounts.betting;
    let manager = ctx.accounts.manager.key();
    let referee = ctx.accounts.referee.key();

    if args.fee >= 1000 {
        return Err(ErrorCode::WrongFee.into());
    }

    betting.result = state::Result::Undefined;
    betting.manager = manager;
    betting.fee = args.fee;
    betting.name = args.name;
    betting.description = args.description;
    betting.left_option = args.left_option;
    betting.right_option = args.right_option;
    betting.left_token_amount = 0;
    betting.right_token_amount = 0;
    betting.referee = referee;
    betting.left_votes_amount = 0;
    betting.right_votes_amount = 0;
    betting.start_time = args.start_time;
    betting.end_time = args.end_time;
    betting.token = args.token;

    Ok(())
}

#[derive(Accounts)]
#[instruction(args: CreateBettingArgs)]
pub struct CreateBetting<'info> {
    #[account(mut)]
    pub manager: Signer<'info>,

    #[account(mut)]
    pub referee: Signer<'info>,

    #[account(
        init,
        seeds = [Betting::SEED, manager.key().as_ref(), args.name.as_bytes()],
        bump,
        payer = manager,
        space = Betting::size(args.name.clone(), args.description, args.left_option, args.right_option)
    )]
    pub betting: Box<Account<'info, Betting>>,

    pub system_program: Program<'info, System>,
}
