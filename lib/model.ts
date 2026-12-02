// Launch Radar's model: one snapshot of the protocol universe in, one ranked board out.
//
// The board ranks EVERY pre-token protocol the snapshot carries that is not an exchange or a
// versioned pool of another protocol: the 40-protocol watchlist is the floor, and the radar adds
// every rankable pre-token protocol below it (249 more on this snapshot, 289 rows in all). A
// protocol is pre-token when its record carries no token: no market cap, no CoinGecko id, no
// symbol. Protocols whose token already trades are never ranked; the dashboard sets them aside
// with the market's own market caps, so a model's number is never mixed with a market's.
//
// Implied value is one function of the snapshot's own figures, the same for every row:
//
//   base       = tvl_usd x category_multiple      what a token of this kind of protocol has
//                                                 historically been worth per dollar of TVL
//   growth     = 1 + clamp(change_7d, -50, 150) / 100 x 0.55
//   maturity   = 0.55 + 0.45 x sqrt(min(age_days, 1825) / 1825)
//   launchMult = 0.72 + launch_score / 100 x 0.55
//   implied    = max(1, round(base x growth x maturity x launchMult))
//
// The launch score (0..100) is itself computed from the record, never from a name: scale from
// TVL (30), time running with no token (25), seven-day momentum (15), multi-chain reach (10)
// and a category prior for how often this kind of protocol issues a token to its users (20).
//
// One class is never ranked at all, by the same test the house's watchlist states: a wrapped,
// staked or bridged product of a token that already trades (WBTC, Binance staked ETH, USDT0)
// has no launch of its own to farm, whatever its size. The board applies that product test at
// every TVL, not only above the watchlist floor: Bridge, Canonical Bridge, Liquid Staking,
// Liquid Restaking, Restaked BTC and CEX categories, names carrying a whole word wrapped,
// staked or staking, names beginning with an exchange's name, and versioned pools of another
// protocol are set aside with the live-token set instead of ranked.
//
// No protocol name is ever special-cased: the same code scores every row, and the dashboard
// recomputes each row from the same figures, so the page and board.json cannot drift apart.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's version label: the dashboard names it and the board's rows carry it. */
export const MODEL_VERSION = 'launch-radar-2';

/** How many live-token protocols the dashboard's Live token view carries, by market cap. */
export const LIVE_ROWS = 48;

/** The share of a launch's value the dashboard assumes reaches early users, stated as an assumption. */
export const AIRDROP_ALLOCATION_PCT = 6;

/** FDV per dollar of TVL a launched token of this category is modelled at; the default otherwise. */
export const CATEGORY_MULTIPLES: Record<string, number> = {
  'Chain': 0.6, 'Dexs': 0.35, 'Derivatives': 0.32, 'Lending': 0.3, 'Launchpad': 0.3,
  'Prediction Market': 0.3, 'CDP': 0.28, 'Payments': 0.25, 'Privacy': 0.25, 'Synthetics': 0.25,
  'Options': 0.25, 'RWA': 0.25, 'Restaking': 0.22, 'Yield': 0.22, 'Yield Aggregator': 0.2,
  'Risk Curators': 0.2, 'Onchain Capital Allocator': 0.2, 'Basis Trading': 0.18, 'Farm': 0.18,
  'Liquidity Manager': 0.18, 'Leveraged Farming': 0.15, 'Bridge': 0.15, 'Cross Chain Bridge': 0.15,
  'Indexes': 0.15, 'Staking Pool': 0.12, 'Liquid Staking': 0.1, 'Liquid Restaking': 0.1,
  'Insurance': 0.2, 'Decentralized AI': 0.25, 'AI Agents': 0.25, 'Uncollateralized Lending': 0.28,
  'CDP Manager': 0.28, 'Collateral Markets': 0.3, 'Collateral Management': 0.2,
  'Interest Rate Derivatives': 0.3, 'Options Vault': 0.22, 'NFT Marketplace': 0.2,
  'Token Locker': 0.15, 'Governance Incentives': 0.15, 'Crypto Card Issuer': 0.2,
  'OTC Marketplace': 0.2, 'CeDeFi': 0.15, 'Decentralized BTC': 0.1, 'Canonical Bridge': 0.07,
  'Anchor BTC': 0.06, 'Restaked BTC': 0.06, 'Stablecoin Wrapper': 0.06, 'Algo-Stables': 0.12,
  'Dual-Token Stablecoin': 0.12, 'Stablecoin Issuer': 0.12, 'Reserve Currency': 0.12, 'DOR': 0.15,
};
export const DEFAULT_MULTIPLE = 0.22;

/** How likely this kind of protocol is to issue a token to its users, 0..20 of the launch score. */
export const CATEGORY_PRIORS: Record<string, number> = {
  'Restaking': 20, 'Lending': 18, 'Dexs': 18, 'Yield': 16, 'Derivatives': 16, 'Launchpad': 16,
  'CDP': 16, 'Risk Curators': 15, 'Onchain Capital Allocator': 15, 'Basis Trading': 14,
  'RWA': 14, 'Payments': 14, 'Prediction Market': 14, 'Farm': 14, 'Yield Aggregator': 14,
  'Privacy': 13, 'AI Agents': 13, 'Decentralized AI': 13, 'Options': 13, 'Synthetics': 13,
  'Indexes': 12, 'Liquidity Manager': 12, 'Leveraged Farming': 12, 'Chain': 12, 'Insurance': 12,
  'Liquid Restaking': 12, 'Bridge': 11, 'Cross Chain Bridge': 11, 'Staking Pool': 10,
  'Liquid Staking': 8, 'Canonical Bridge': 5, 'Anchor BTC': 5, 'Restaked BTC': 5,
  'Stablecoin Wrapper': 5, 'Dual-Token Stablecoin': 10, 'Algo-Stables': 10, 'Stablecoin Issuer': 10,
};
export const DEFAULT_PRIOR = 10;

export const GROWTH_WEIGHT = 0.55;
export const GROWTH_FLOOR = -50;
export const GROWTH_CAP = 150;
export const MATURITY_FLOOR = 0.55;
export const MATURITY_RANGE = 0.45;
export const MATURITY_DAYS = 1825;
export const UNKNOWN_AGE_DAYS = 365;
export const LAUNCH_FLOOR = 0.72;
export const LAUNCH_RANGE = 0.55;

/** One row of board.json: the ranked board's row, with the model's working shown. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  on_watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  launch_score: number;
  confidence: 'high' | 'medium' | 'low';
  model: {
    version: string;
    category_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    launch_multiplier: number;
    launch_parts: { scale: number; age: number; momentum: number; reach: number; category: number };
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's view of one board row: the row itself, farm plan included. */
export interface RadarRow extends BoardRow {}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  symbol: string | null;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_per_tvl: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  airdrop_allocation_pct: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  universe_size: number;
  total_implied_usd: number;
  median_launch_score: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A whole day count from `listed_at` to `as_of`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are products of another asset rather than protocols with a launch of their own. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
/** A name carrying a whole word wrapped, staked or staking, in any case. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** Names that begin with an exchange's name: the exchange's own product, not a launch candidate. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is a wrapped, staked or bridged product of a token that already trades. */
export function isProductOfTraded(p: SnapshotProtocol): boolean {
  return (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) || WRAPPED_WORD.test(p.name) || EXCHANGE_PREFIX.test(p.name) || VERSIONED.test(p.name);
}

/** Whether a protocol is one the board may rank: pre-token, and not a product of one that trades. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && !isProductOfTraded(p);
}

/** The launch score's five parts and their sum, all from the protocol's own record. */
export function launchScore(p: SnapshotProtocol, age: number | null): { total: number; parts: { scale: number; age: number; momentum: number; reach: number; category: number } } {
  const scale = clamp(Math.round(((Math.log10(Math.max(p.tvl_usd, 1)) - Math.log10(5_000_000)) / 3) * 30), 0, 30);
  const agePts = age === null ? 8 : clamp(Math.round(25 * Math.sqrt(Math.min(age, MATURITY_DAYS) / MATURITY_DAYS)), 0, 25);
  const momentum = p.change_7d === null ? 6 : clamp(Math.round((p.change_7d + 10) / 4), 0, 15);
  const reach = clamp(p.chains.length * 3, 0, 10);
  const category = CATEGORY_PRIORS[p.category ?? ''] ?? DEFAULT_PRIOR;
  return { total: scale + agePts + momentum + reach + category, parts: { scale, age: agePts, momentum, reach, category } };
}

/** How much of the record the model could actually see: the dashboard shows it beside the score. */
export function confidenceOf(p: SnapshotProtocol, age: number | null): 'high' | 'medium' | 'low' {
  let seen = 0;
  if (p.change_7d !== null) seen++;
  if (age !== null) seen++;
  if (p.chains.length >= 2) seen++;
  if (p.category !== null) seen++;
  return seen >= 4 ? 'high' : seen >= 2 ? 'medium' : 'low';
}

/** Every multiplier and the implied value one protocol gets. One function scores every row. */
export function scoreProtocol(p: SnapshotProtocol, asOf: string) {
  const age = ageDays(asOf, p.listed_at);
  const categoryMultiple = CATEGORY_MULTIPLES[p.category ?? ''] ?? DEFAULT_MULTIPLE;
  const growthPct = p.change_7d === null ? 0 : clamp(p.change_7d, GROWTH_FLOOR, GROWTH_CAP);
  const growthMult = 1 + (growthPct / 100) * GROWTH_WEIGHT;
  const ageForModel = age ?? UNKNOWN_AGE_DAYS;
  const maturityMult = MATURITY_FLOOR + MATURITY_RANGE * Math.sqrt(clamp(ageForModel, 0, MATURITY_DAYS) / MATURITY_DAYS);
  const launch = launchScore(p, age);
  const launchMult = LAUNCH_FLOOR + (launch.total / 100) * LAUNCH_RANGE;
  const implied = Math.max(1, Math.round(p.tvl_usd * categoryMultiple * growthMult * maturityMult * launchMult));
  return { age, categoryMultiple, growthPct, growthMult, maturityMult, launch, launchMult, implied };
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest implied value first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const watch = new Set(snapshot.watchlist);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The radar proper: every rankable pre-token protocol, not a TVL-capped sample of them.
  for (const p of snapshot.protocols) if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => ({ p, s: scoreProtocol(p, snapshot.as_of) }));
  scored.sort((a, b) => b.s.implied - a.s.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map(({ p, s }, i) => ({
    rank: i + 1,
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    listed_at: p.listed_at,
    gecko_id: p.gecko_id,
    symbol: p.symbol,
    token_status: 'pre-token' as const,
    on_watchlist: watch.has(p.slug),
    age_days: s.age,
    implied_value_usd: s.implied,
    launch_score: s.launch.total,
    confidence: confidenceOf(p, s.age),
    model: {
      version: MODEL_VERSION,
      category_multiple: s.categoryMultiple,
      growth_pct: round4(s.growthPct),
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      launch_multiplier: round4(s.launchMult),
      launch_parts: s.launch.parts,
      age_days: s.age,
    },
    farm_steps: farmSteps(p, s.age, s.launch.total),
  }));
}

// ------------------------------------------------------------------ farm plans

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
const money = (n: number): string => (n >= 100 ? `$${Math.round(n)}` : `$${n.toFixed(2).replace(/\.?0+$/, '')}`);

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
 * A protocol's farm plan: seven steps derived from its own record — category playbook, primary
 * chain's wallet and gas, capital from its TVL, hold from its launch score, a second-chain step
 * when it runs on more than one chain. Never a hand-written list of names.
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
  const steps: { text: string; cost: string; time: string }[] = [
    {
      text: `Set up ${wallet} that holds only the funds you farm ${p.name} with, keep its seed phrase offline, and fund it with $${capital} plus about ${money(gas * 3)} for gas on ${chain}.`,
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

// ------------------------------------------------------------------ the radar

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      symbol: p.symbol,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_per_tvl: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot);
  const live = liveRows(snapshot);
  const watch = new Set(snapshot.watchlist);
  const scores = board.map((r) => r.launch_score).sort((a, b) => a - b);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    airdrop_allocation_pct: AIRDROP_ALLOCATION_PCT,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: board.filter((r) => !watch.has(r.slug)).length,
    live_size: live.length,
    universe_size: snapshot.protocols.length,
    total_implied_usd: board.reduce((sum, r) => sum + r.implied_value_usd, 0),
    median_launch_score: scores.length > 0 ? scores[Math.floor(scores.length / 2)]! : 0,
    rows: board,
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, values, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows, outside 100..4000`;
  const slugs = new Set(board.map((r) => r.slug));
  if (slugs.size !== board.length) return 'a slug appears on the board twice';
  const known = new Set(snapshot.protocols.map((p) => p.slug));
  for (const r of board) if (!known.has(r.slug)) return `${r.slug} is not one of the snapshot's protocols`;
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.trim().length < 20 || s.trim().length > 600) return `${r.slug} has a farm step of ${s.trim().length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
