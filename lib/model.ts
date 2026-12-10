// Launch Radar's value model: one snapshot of the protocol universe in, one implied value per
// pre-token protocol out. The board ranks EVERY protocol whose record carries no token — no
// market cap, no CoinGecko id, no symbol — all 342 of them on this snapshot: the 40-protocol
// watchlist is the floor, and the radar adds every other no-token record, above and below the
// $50M floor alike. Protocols whose token already trades are never ranked; the dashboard sets
// them aside with the market's own market caps, so a model's number is never mixed with a
// market's.
//
// Implied value is one function of the snapshot's own figures, the same for every row:
//
//   base       = tvl_usd x category_multiple        what a token of this kind of protocol has
//                                                     historically been worth per dollar of TVL
//   growth     = 1 + clamp(change_7d, -50, 150) / 100 x 0.55
//   maturity   = 0.55 + 0.45 x sqrt(min(age_days, 1825) / 1825)
//   launchMult = 0.72 + launch_score / 100 x 0.55
//   product    = 0.05 for a product of a token that already trades, else 1
//   implied    = max(1, round(base x growth x maturity x launchMult x product))
//
// The launch score (0..100) is itself computed from the record, never from a name: scale from
// TVL (30), time running with no token (25), seven-day momentum (15), multi-chain reach (10)
// and a category prior for how often this kind of protocol issues a token to its users (20).
//
// One class is marked, not removed: a wrapped, staked or bridged product of a token that
// already trades (the record reads Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking
// or Restaked BTC, or the name carries a whole word wrapped, staked or staking, or begins with
// an exchange's name, or ends in a version marker) may still record no token of its own, so it
// stays on the board — flagged as a product and farmed for the underlying's sake. But it is
// priced as what it is: a product has no launch of its own, and any token value in it would be
// the parent's, whose token already trades. So its implied value carries PRODUCT_FACTOR on top
// of its (already low) category multiple — a service value, the custody-and-routing slice of
// its TVL — which puts the exchanges and wrappers where a launch radar should put them: on
// the board, visible, and nowhere near its head. The house's watchlist applies the same test
// to keep such products off the floor list entirely.
//
// No protocol name is ever special-cased: the same code scores every row, and the dashboard
// recomputes each row from the same figures, so the page and board.json cannot drift apart.

import { ageDays, clamp, round4 } from './format.ts';
import type { LaunchParts, SnapshotProtocol } from './types.ts';

/** The model's version label: the dashboard names it and the board's rows carry it. */
export const MODEL_VERSION = 'launch-radar-3';

/** How many live-token protocols the dashboard's Live token view carries, by market cap. */
export const LIVE_ROWS = 48;

/** The share of a launch's value the dashboard assumes reaches early users, stated as an assumption. */
export const AIRDROP_ALLOCATION_PCT = 6;

/** FDV per dollar of TVL a launched token of this category is modelled at; the default otherwise. */
export const CATEGORY_MULTIPLES: Record<string, number> = {
  'Chain': 0.6, 'Dexs': 0.35, 'Derivatives': 0.32, 'Lending': 0.3, 'Launchpad': 0.3,
  'Prediction Market': 0.3, 'CDP': 0.28, 'Uncollateralized Lending': 0.28, 'CDP Manager': 0.28,
  'Collateral Markets': 0.3, 'Interest Rate Derivatives': 0.3, 'Payments': 0.25, 'Privacy': 0.25,
  'Synthetics': 0.25, 'Decentralized AI': 0.25, 'AI Agents': 0.25, 'RWA': 0.25,
  'Restaking': 0.22, 'Yield': 0.22, 'Options Vault': 0.22, 'Insurance': 0.2,
  'Yield Aggregator': 0.2, 'Risk Curators': 0.2, 'Onchain Capital Allocator': 0.2,
  'Collateral Management': 0.2, 'NFT Marketplace': 0.2, 'Basis Trading': 0.18, 'Farm': 0.18,
  'Liquidity Manager': 0.18, 'Leveraged Farming': 0.15, 'Bridge': 0.15, 'Cross Chain Bridge': 0.15,
  'Indexes': 0.15, 'Token Locker': 0.15, 'Governance Incentives': 0.15, 'Crypto Card Issuer': 0.2,
  'OTC Marketplace': 0.2, 'CeDeFi': 0.15, 'Staking Pool': 0.12, 'Algo-Stables': 0.12,
  'Dual-Token Stablecoin': 0.12, 'Stablecoin Issuer': 0.12, 'Reserve Currency': 0.12,
  'Liquid Staking': 0.1, 'Liquid Restaking': 0.1, 'Decentralized BTC': 0.1, 'DOR': 0.15,
  'CEX': 0.08, 'Canonical Bridge': 0.07, 'Anchor BTC': 0.06, 'Restaked BTC': 0.06,
  'Stablecoin Wrapper': 0.06,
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
  'Liquid Staking': 8, 'Dual-Token Stablecoin': 10, 'Algo-Stables': 10, 'Stablecoin Issuer': 10,
  'Canonical Bridge': 5, 'Anchor BTC': 5, 'Restaked BTC': 5, 'Stablecoin Wrapper': 5, 'CEX': 4,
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
/** The share of a product's modelled value the board credits to a launch of its own: the rest is the parent's. */
export const PRODUCT_FACTOR = 0.05;

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are products of another asset rather than protocols with a launch of their own. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
/** A name carrying a whole word wrapped, staked or staking, in any case. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** Names that begin with an exchange's name: the exchange's own product, not a launch candidate. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** Whether a protocol records no token at all: no market cap, no CoinGecko id, no symbol. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether the record reads as a wrapped, staked or bridged product of a token that already trades. */
export function isProductOfTraded(p: SnapshotProtocol): boolean {
  return (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) || WRAPPED_WORD.test(p.name) || EXCHANGE_PREFIX.test(p.name) || VERSIONED.test(p.name);
}

/** The launch score's five parts and their sum, all from the protocol's own record. */
export function launchScore(p: SnapshotProtocol, age: number | null): { total: number; parts: LaunchParts } {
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

/** The full scoring of one protocol: its age, every multiplier, and the implied value. */
export interface Scored {
  age: number | null;
  categoryMultiple: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  launch: { total: number; parts: LaunchParts };
  launchMult: number;
  productFactor: number;
  base: number;
  implied: number;
}

/** Every multiplier and the implied value one protocol gets. One function scores every row. */
export function scoreProtocol(p: SnapshotProtocol, asOf: string): Scored {
  const age = ageDays(asOf, p.listed_at);
  const categoryMultiple = CATEGORY_MULTIPLES[p.category ?? ''] ?? DEFAULT_MULTIPLE;
  const growthPct = p.change_7d === null ? 0 : clamp(p.change_7d, GROWTH_FLOOR, GROWTH_CAP);
  const growthMult = 1 + (growthPct / 100) * GROWTH_WEIGHT;
  const ageForModel = age ?? UNKNOWN_AGE_DAYS;
  const maturityMult = MATURITY_FLOOR + MATURITY_RANGE * Math.sqrt(clamp(ageForModel, 0, MATURITY_DAYS) / MATURITY_DAYS);
  const launch = launchScore(p, age);
  const launchMult = LAUNCH_FLOOR + (launch.total / 100) * LAUNCH_RANGE;
  const productFactor = isProductOfTraded(p) ? PRODUCT_FACTOR : 1;
  const base = p.tvl_usd * categoryMultiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * launchMult * productFactor));
  return { age, categoryMultiple, growthPct, growthMult, maturityMult, launch, launchMult, productFactor, base, implied };
}
