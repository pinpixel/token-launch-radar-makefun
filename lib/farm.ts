// Launch Radar's farm plans: eight concrete steps per protocol, generated from the protocol's
// own record — its category's playbook, its primary chain's wallet and gas, capital sized from
// its TVL, a hold window from its launch score, a second-chain step when it runs on more than
// one chain, and an exit written for its category. Every step names its action, what it costs
// and how long it takes. No plan is hand-written for a name: change the record and the plan
// re-derives itself.

import { money } from './format.ts';
import { isProductOfTraded } from './model.ts';
import type { SnapshotProtocol } from './types.ts';

/** Chains whose wallets and gas work the EVM way; anything unlisted defaults to EVM. */
const NON_EVM: Record<string, string> = {
  'Solana': 'solana', 'Bitcoin': 'bitcoin', 'Bitcoincash': 'bitcoin', 'Litecoin': 'bitcoin',
  'Doge': 'bitcoin', 'BSV Blockchain': 'bitcoin', 'Dash': 'bitcoin', 'Zcash': 'bitcoin',
  'Sui': 'sui', 'Aptos': 'aptos', 'Near': 'near', 'TON': 'ton', 'Stellar': 'stellar',
  'Ripple': 'xrp', 'Cardano': 'cardano', 'Algorand': 'algorand', 'Tron': 'tron',
  'Stacks': 'stacks', 'Tezos': 'tezos', 'Hedera': 'hedera', 'Polkadot': 'polkadot',
  'Cosmos': 'cosmos', 'Osmosis': 'cosmos', 'Injective': 'cosmos', 'Kujira': 'cosmos',
  'Sei': 'cosmos', 'Celestia': 'cosmos', 'Aleo': 'aleo', 'Mina': 'mina', 'ICP': 'icp',
  'Kaspa': 'kaspa', 'Filecoin': 'filecoin', 'Arweave': 'arweave', 'Flow': 'flow',
};

/** A typical gas cost per on-chain action on a chain, in dollars, for the plan's cost lines. */
const GAS_USD: Record<string, number> = { 'Ethereum': 18, 'Bitcoin': 4, 'Solana': 0.3, 'Polygon': 0.3, 'Binance': 0.6, 'Avalanche': 0.8, 'Tron': 1.2, 'Arbitrum': 1.2, 'Base': 0.9, 'Optimism': 0.9, 'Linea': 1.1, 'zkSync Era': 1.1, 'Scroll': 1.1, 'Mantle': 0.7, 'Blast': 0.9 };
const gasFor = (chain: string): number => GAS_USD[chain] ?? 1.5;

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 500;
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 250_000_000) return 150;
  if (p.tvl_usd >= 50_000_000) return 100;
  if (p.tvl_usd >= 10_000_000) return 75;
  return 50;
}

/** How long to hold: a stronger launch score means the qualifying window can be shorter. */
function holdDaysFor(score: number): number {
  if (score >= 70) return 45;
  if (score >= 50) return 60;
  if (score >= 35) return 75;
  return 90;
}

/** The plan's two headline terms, from the same functions the steps are built with: the
 * dashboard's detail view states them beside the protocol's statistics. */
export function farmTerms(p: SnapshotProtocol, score: number): { capital_usd: number; hold_days: number } {
  return { capital_usd: capitalFor(p), hold_days: holdDaysFor(score) };
}

interface CategoryPlay {
  core: string;
  second: string;
  cadence: string;
  unwind: string;
}

/** The category's playbook: the core position, the second action, the weekly habit, the exit. */
function playFor(p: SnapshotProtocol, capital: number, chain: string, asset: string): CategoryPlay {
  const c = (p.category ?? '').toLowerCase();
  const n = p.name;
  const cap = `$${capital}`;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('uncollateralized'))
    return {
      core: `Supply ${cap} of ${asset} to ${n} on ${chain} as collateral and leave the supply position open.`,
      second: `Borrow a small amount against the supply (keep the health factor above 2.0) and repay it a week later, so the wallet shows both sides of the market.`,
      cadence: `Add or move a small amount of collateral once a week and claim any supply rewards into the same position.`,
      unwind: `Repay any open borrow in full first, check the health factor, then withdraw the collateral in one transaction.`,
    };
  if (c.includes('dex') || c.includes('liquidity'))
    return {
      core: `Provide ${cap} of liquidity to ${n}'s highest-volume ${asset} pool on ${chain} and keep the LP position open.`,
      second: `Make two modest swaps a week through ${n}'s own interface so the wallet reads as a trader, not only a liquidity provider.`,
      cadence: `Rebalance the position into range once a week and compound the fees back into the pool.`,
      unwind: `Remove the liquidity in one transaction and swap the proceeds back to ${asset} through the same interface.`,
    };
  if (c.includes('bridge'))
    return {
      core: `Bridge ${cap} of ${asset} to ${chain} through ${n}, then put the bridged funds to work in one app on the far side instead of bridging straight back.`,
      second: `Bridge a second, smaller amount on a different day and from a second source chain if ${n} supports one, so the history is not a single round trip.`,
      cadence: `Make one crossing a week in alternating directions and keep a balance on the far chain between crossings.`,
      unwind: `Bridge the funds back over ${n} in one crossing and keep the transaction hashes from both directions.`,
    };
  if (c.includes('staking') || c.includes('restak'))
    return {
      core: `Stake ${cap} of the chain's staking asset through ${n} on ${chain} and keep the staking receipt token in the same wallet.`,
      second: `Delegate or allocate a slice of the position to a second operator or vault inside ${n} so the wallet is not tied to one operator.`,
      cadence: `Claim staking rewards once a week and restake them into the same position rather than selling.`,
      unwind: `Start the unstake early: unbonding can take days, so request the exit at least two weeks before you need the funds.`,
    };
  if (c.includes('derivative') || c.includes('perpetual') || c.includes('options') || c.includes('synthetic'))
    return {
      core: `Deposit ${cap} of ${asset} as margin on ${n} and open one small hedged position, sized so a full loss of the trade is a few dollars.`,
      second: `Place and cancel a few limit orders and close one trade a week, so the wallet shows ordinary trading rather than one deposit.`,
      cadence: `Trade small size once a week and keep the margin account funded between sessions.`,
      unwind: `Close every open position, wait for settlement, then withdraw the margin in one transaction.`,
    };
  if (c.includes('yield') || c.includes('farm') || c.includes('leveraged'))
    return {
      core: `Deposit ${cap} of ${asset} into ${n}'s main vault on ${chain} and keep the vault shares in the wallet.`,
      second: `Split a second, smaller deposit into a different vault or pool of ${n} so the wallet is not riding on one strategy.`,
      cadence: `Claim the yield once a week and redeposit it into the same vault instead of withdrawing.`,
      unwind: `Withdraw the shares in one transaction during a calm market, not during a depeg or a pool imbalance.`,
    };
  if (c.includes('curator') || c.includes('allocator') || c.includes('collateral management'))
    return {
      core: `Deposit ${cap} of ${asset} into one curated vault of ${n} on ${chain} and keep the vault shares.`,
      second: `Add a smaller deposit to a second vault with a different curator or risk profile inside ${n}.`,
      cadence: `Review the vault's allocation once a week and move the position only if the curator changes strategy.`,
      unwind: `Withdraw from the vault in one transaction and note any withdrawal queue before you start it.`,
    };
  if (c.includes('rwa') || c.includes('stable') || c.includes('reserve'))
    return {
      core: `Mint or deposit ${cap} of the protocol's yield-bearing asset through ${n} on ${chain} and hold it in the wallet.`,
      second: `Use the minted asset once inside ${n}'s own app (hold it through one full rewards period) so the position is not a same-day round trip.`,
      cadence: `Check the asset's backing report once a week and top the position up only while it stays fully backed.`,
      unwind: `Redeem the asset through ${n}'s own redemption path and allow for any settlement window it names.`,
    };
  if (c.includes('prediction'))
    return {
      core: `Fund ${cap} on ${n} and place one position in its most liquid market, sized so a total loss is acceptable.`,
      second: `Place a second position in a different market category so the wallet is not a single bet.`,
      cadence: `Trade once a week in active markets and let one position settle rather than closing everything early.`,
      unwind: `Let open positions settle, then withdraw the balance in one transaction.`,
    };
  if (c.includes('insurance'))
    return {
      core: `Buy ${cap} of cover from ${n} on ${chain} for a protocol you actually use, and keep the policy for its full term.`,
      second: `Stake a smaller amount into ${n}'s capital pool if it offers one, so the wallet appears on both sides of the market.`,
      cadence: `Renew or extend the cover before it lapses so the coverage history has no gaps.`,
      unwind: `Let the policy expire naturally; cancelling early usually forfeits the premium.`,
    };
  if (c.includes('launchpad'))
    return {
      core: `Register the wallet on ${n} and complete its participation steps with ${cap} of ${asset} ready on ${chain}.`,
      second: `Take part in one smaller sale or staking round so the wallet has a participation history before any large launch.`,
      cadence: `Check the launch calendar once a week and keep the wallet's eligibility requirements (holdings, registrations) in place.`,
      unwind: `Withdraw any unallocated funds after each sale settles and keep the allocation records.`,
    };
  if (c.includes('index'))
    return {
      core: `Mint ${cap} of ${n}'s main index token on ${chain} and hold it in the wallet.`,
      second: `Add a smaller amount to a second index so the wallet holds more than one basket.`,
      cadence: `Top the position up once a week by a small amount rather than one lump sum.`,
      unwind: `Redeem the index token through ${n} in one transaction and note the redemption fee first.`,
    };
  if (c.includes('cex') || c.includes('cedefi'))
    return {
      core: `Open an account on ${n}, complete its verification, and keep a ${cap} balance of ${asset} in the account rather than moving it out the same day.`,
      second: `Use one earning or staking product inside ${n} with a smaller amount so the account shows product use, not only a deposit.`,
      cadence: `Make one small trade or transfer a week inside the account so the activity history is continuous.`,
      unwind: `Close open product positions first, then withdraw the balance to your own wallet in one transfer.`,
    };
  if (c.includes('chain'))
    return {
      core: `Bridge ${cap} of ${asset} to ${n} and use two native apps there (a swap and a lend, say) so the wallet is active on the chain itself.`,
      second: `Hold a small balance of the chain's gas asset and pay gas from the same wallet across several days.`,
      cadence: `Make two or three transactions a week on the chain, spread across different apps and days.`,
      unwind: `Bridge the funds back in one crossing and keep the hashes from both directions.`,
    };
  return {
    core: `Deposit ${cap} of ${asset} into ${n} on ${chain} through its own app and keep the position open.`,
    second: `Use a second feature of ${n} (a vote, a claim, a smaller second deposit) so the wallet shows more than one kind of activity.`,
    cadence: `Repeat one small qualifying action once a week from the same wallet.`,
    unwind: `Withdraw the position through ${n}'s own app in one transaction and keep the hashes.`,
  };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: { text: string; cost: string; time: string }): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/**
 * A protocol's farm plan: eight steps derived from its own record — a safety check, the
 * category playbook on the primary chain, a second action, the weekly cadence, a second-chain
 * or tranching step, the hold, and the claim-and-exit. A product of a traded token gets one
 * extra caution woven into its first step instead of the generic setup. Never a hand-written
 * list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, score: number): string[] {
  const chain = p.chains.length > 0 ? p.chains[0]! : 'its main chain';
  const family = NON_EVM[chain] ?? 'evm';
  const gas = gasFor(chain);
  const capital = capitalFor(p);
  const hold = holdDaysFor(score);
  const asset = family === 'solana' ? 'USDC or SOL' : family === 'bitcoin' ? 'BTC' : 'USDC';
  const wallet =
    family === 'solana' ? 'a fresh Solana wallet (Phantom or Solflare)'
    : family === 'bitcoin' ? 'a fresh Bitcoin wallet'
    : family === 'evm' ? 'a fresh EVM wallet (Rabby or MetaMask)'
    : `a fresh wallet for ${chain}`;
  const play = playFor(p, capital, chain, asset);
  const weeks = Math.max(4, Math.round(hold / 7));
  const product = isProductOfTraded(p);
  const steps: { text: string; cost: string; time: string }[] = [
    {
      text: `Verify ${p.name} before any funds move: open it only from its official site or verified socials, and check the contract or program address against the one its own documentation names.`,
      cost: 'nothing',
      time: '10 minutes',
    },
    {
      text: `Set up ${wallet} that holds only the funds you farm ${p.name} with, keep its seed phrase offline, and fund it with $${capital} plus about ${money(gas * 3)} for gas on ${chain}.${product ? ` Note: ${p.name} reads as a product of a token that already trades, so farm it for the underlying position and any points program, not for a launch of its own.` : ''}`,
      cost: `about ${money(gas * 3)} of gas to fund and make the first moves`,
      time: '10 minutes',
    },
    { text: play.core, cost: `$${capital} of capital and about ${money(gas)} of gas`, time: '15 minutes to set up' },
    { text: play.second, cost: `about ${money(gas * 2)} of gas`, time: '15 minutes' },
    {
      text: `${play.cadence} Do this for ${weeks} weeks so the activity spans more than one weekly snapshot of the protocol.`,
      cost: `about ${money(gas)} of gas a week`,
      time: '10 minutes a week',
    },
    p.chains.length >= 2
      ? {
          text: `${p.name} also runs on ${p.chains[1]}: repeat the core position there with about a quarter of the capital, because multi-chain activity is the pattern points programs most often reward.`,
          cost: `about $${Math.max(25, Math.round(capital / 4))} of capital and ${money(gasFor(p.chains[1]!))} of gas`,
          time: '20 minutes',
        }
      : {
          text: `Deepen the ${chain} position in two tranches a fortnight apart instead of one lump sum, so the wallet's balance history is not a single day.`,
          cost: `the same $${capital} position, split in two, plus about ${money(gas)} of gas`,
          time: '10 minutes, twice',
        },
    {
      text: `Hold the position for at least ${hold} days${age !== null && age >= 730 ? `; ${p.name} has run ${Math.floor(age / 365)} years with no token on record, so patience is the position` : ''} and check its points or rewards page once a month, screenshotting your balance each time.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `When a claim opens, claim only from the link on ${p.name}'s own site or verified socials — never pay a fee to claim. Then exit: ${play.unwind}`,
      cost: 'no fee to claim; about ' + money(gas) + ' of gas to unwind',
      time: '20 minutes',
    },
  ];
  return steps.map(stepText);
}
