use anchor_lang::prelude::*;

declare_id!("8KMQsQmKVudXYFRkjxm2GtQytrJxhkNUZBXgJ2oYwtCr");

#[program]
pub mod bet_and_win {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        msg!("Greetings from: {:?}", ctx.program_id);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize {}
