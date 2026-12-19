// JSON-контракты обзора и справочника.
type PeriodBounds = { start: string; end: string }
type Point = { date: string; value: number }
type Month = { month: string; value: number }
type Label = { code: string; name: string; unit: string }
export type Indicator = Label & {
  group: 'macro' | 'currencies' | 'metals'
  available_from: string
  available_to: string
}
export type Metric = Label & {
  updated_at: string
  change_unit: string
  nominal?: number | null
  statistics: {
    date: string
    first: number
    last: number
    min: number
    max: number
    mean: number
    median: number
    change: number
    change_percent: number | null
    last_per_nominal?: number
    min_per_nominal?: number
    max_per_nominal?: number
    change_per_nominal?: number
  } | null
  history: Point[]
  monthly: (Month & { date: string })[]
}
export type Overview = PeriodBounds & { data: Metric[] }

// Банки и группы связаны регистрационным номером.
type Bank = { registration_number: string; name: string; updated_at: string }
type Financials = { assets: number; capital: number; profit: number }
type Report = PeriodBounds & { unit: string; date: string | null }
export type Banks = Report & { data: (Bank & Financials & { rank: number })[] }
export type BankSeries = PeriodBounds & {
  unit: string
  data: (Bank & { history: (Financials & { date: string })[] })[]
}
export type Clusters = Report & {
  k: number
  data: { group: number; count: number; mean_assets: number; mean_profit: number; banks: string[] }[]
}

// Исследования. У неопределённых коэффициентов и Z-оценок сохраняем null.
type Sample = PeriodBounds & { observations: number; excluded: number }
type Index = { index: number; change_percent: number }
export type Settings = { method: 'pearson' | 'spearman'; transform: 'levels' | 'changes' }
export type Comparison = Sample & {
  data: (Label & { statistics: Index & { first: number; last: number }; history: (Month & Index)[] })[]
}
export type Correlation = Sample &
  Settings & {
    codes: string[]
    matrix: (number | null)[][]
    pairs: {
      x: string
      y: string
      coefficient: number | null
      direction: 'positive' | 'negative' | 'near_zero' | 'undefined'
    }[]
    history: ({ month: string } & Record<string, string | number>)[]
  }
export type DistributionResult = Sample &
  Label & {
    statistics: {
      min: number
      q1: number
      median: number
      q3: number
      max: number
      mean: number
      std_dev: number
    }
    histogram: { lower: number; upper: number; count: number }[]
    history: Month[]
  }
export type Lags = PeriodBounds &
  Settings & {
    x: string
    y: string
    max_lag: number
    best_lag: number | null
    lags: {
      lag: number
      observations: number
      coefficient: number | null
      history: { x_month: string; y_month: string; x_value: number; y_value: number; x: number; y: number }[]
    }[]
  }
export type Anomalies = Sample &
  Label & {
    transform: Settings['transform']
    threshold: number
    change_unit: string
    statistics: {
      mean: number
      std_dev: number
      anomaly_count: number | null
      anomaly_percent: number | null
      max_abs_z: number | null
    }
    history: (Month & {
      change: number | null
      z_score: number | null
      is_anomaly: boolean | null
      direction: 'above' | 'below' | 'equal'
    })[]
  }
