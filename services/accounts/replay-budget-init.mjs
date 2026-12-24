import { installReplayBudget } from './replay-budget.mjs';

installReplayBudget({
  file: process.env.REPLAY_BUDGET_FILE || './replay-download-budget.json',
  bootstrapClosed: true
});
