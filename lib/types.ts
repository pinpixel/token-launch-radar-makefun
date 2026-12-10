// Launch Radar: the shared types of the entry — the snapshot's shape, the board's rows, and
// everything the dashboard renders. One definition, used by the model, the farm plans and the
// pipeline, so a field means the same thing in board.json, in data.js and on the page.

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

/** The five parts of the launch score, each with its own cap, all read off the record. */
export interface LaunchParts {
  scale: number;
  age: number;
  momentum: number;
  reach: number;
  category: number;
}

/** The model's working for one row: every multiplier that produced the implied value. */
export interface ModelBreakdown {
  version: string;
  category_multiple: number;
  growth_pct: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  launch_multiplier: number;
  /** 1 for a protocol with a launch of its own; PRODUCT_FACTOR for a product of a traded token. */
  product_factor: number;
  launch_parts: LaunchParts;
  age_days: number | null;
  base_value_usd: number;
  implied_per_tvl: number;
}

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
  /** True when the record reads as a wrapped, staked or bridged product of a token that trades. */
  product_flag: boolean;
  age_days: number | null;
  implied_value_usd: number;
  launch_score: number;
  /** The farm plan's headline terms: the capital it sizes and the hold it asks for. */
  farm_capital_usd: number;
  farm_hold_days: number;
  confidence: 'high' | 'medium' | 'low';
  model: ModelBreakdown;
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
  product_size: number;
  live_size: number;
  universe_size: number;
  pre_token_size: number;
  total_implied_usd: number;
  median_launch_score: number;
  top_category: string | null;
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
