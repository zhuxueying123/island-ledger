import { Button, Card, Select } from 'animal-island-ui';
import { Coins, PiggyBank, WalletCards } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Budget, Category, LedgerRecord, SavingsGoal } from '../types';

type DateRange = {
  start: string;
  end: string;
};

type RangeOption = {
  key: string;
  label: string;
};

type AnalysisDashboardProps = {
  records: LedgerRecord[];
  previousRecords: LedgerRecord[];
  categories: Category[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  dateRange: DateRange;
  rangePreset: string;
  rangeOptions: RangeOption[];
  formatCurrency: (value: number) => string;
  onRangePresetChange: (preset: string) => void;
  onOpenBudgetModal: () => void;
  onOpenGoalModal: () => void;
  onOpenCategoryRecords: (categoryId: string) => void;
};

const percent = (value: number, total: number) => {
  if (!total) {
    return 0;
  }
  return Math.round((value / total) * 100);
};

function statusClass(value: number) {
  if (value >= 100) {
    return 'danger';
  }
  if (value >= 80) {
    return 'warning';
  }
  return 'good';
}

function sum(records: LedgerRecord[], kind: 'income' | 'expense') {
  return records.filter((record) => record.kind === kind).reduce((total, record) => total + record.amount, 0);
}

export function AnalysisDashboard({
  records,
  previousRecords,
  categories,
  budgets,
  savingsGoals,
  dateRange,
  rangePreset,
  rangeOptions,
  formatCurrency,
  onRangePresetChange,
  onOpenBudgetModal,
  onOpenGoalModal,
  onOpenCategoryRecords,
}: AnalysisDashboardProps) {
  const income = sum(records, 'income');
  const expense = sum(records, 'expense');
  const balance = income - expense;
  const previousBalance = sum(previousRecords, 'income') - sum(previousRecords, 'expense');
  const periodBudgets = budgets.filter((budget) => budget.periodStart === dateRange.start && budget.periodEnd === dateRange.end);
  const totalBudget = periodBudgets.find((budget) => budget.scope === 'total');
  const totalBudgetPercent = percent(expense, totalBudget?.amount ?? 0);
  const savingsGoalTotal = savingsGoals.reduce((total, goal) => total + goal.targetAmount, 0);
  const savingsGoalSaved = savingsGoals.reduce((total, goal) => total + goal.currentAmount, 0);
  const savingsGoalPercent = percent(savingsGoalSaved, savingsGoalTotal);

  const trendData = records.reduce<Record<string, { date: string; expense: number; income: number }>>((map, record) => {
    map[record.date] ??= { date: record.date.slice(5), expense: 0, income: 0 };
    map[record.date][record.kind] += record.amount;
    return map;
  }, {});
  const trendRows = Object.values(trendData).sort((a, b) => a.date.localeCompare(b.date));

  const rankingRows = categories
    .map((category) => ({
      category,
      value: records
        .filter((record) => record.kind === 'expense' && record.categoryId === category.id)
        .reduce((total, record) => total + record.amount, 0),
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  const maxRankingValue = rankingRows[0]?.value ?? 0;

  const budgetRows = [
    ...(totalBudget ? [{
      key: 'total',
      name: '总预算',
      color: '#82d5bb',
      spent: expense,
      amount: totalBudget.amount,
    }] : []),
    ...periodBudgets
      .filter((budget) => budget.scope === 'category' && budget.categoryId)
      .map((budget) => {
        const category = categories.find((item) => item.id === budget.categoryId);
        const spent = records
          .filter((record) => record.kind === 'expense' && record.categoryId === budget.categoryId)
          .reduce((total, record) => total + record.amount, 0);
        return {
          key: budget.id,
          name: category?.name ?? '分类预算',
          color: category?.color ?? '#82d5bb',
          spent,
          amount: budget.amount,
        };
      }),
  ];

  return (
    <section className="panel analysis-panel">
      <Card type="dashed">
        <div className="analysis-range">
          <div>
            <h2>分析周期</h2>
            <p>{dateRange.start} 至 {dateRange.end}</p>
          </div>
          <Select options={rangeOptions} value={rangePreset} onChange={onRangePresetChange} />
        </div>
      </Card>

      <div className="analysis-kpis">
        <Card color={balance >= 0 ? 'app-green' : 'app-red'}>
          <div className="analysis-kpi-card">
            <WalletCards size={28} />
            <span>本月结余</span>
            <strong>{formatCurrency(balance)}</strong>
            <small>收入 {formatCurrency(income)} · 支出 {formatCurrency(expense)}</small>
          </div>
        </Card>
        <Card color={previousBalance >= 0 ? 'app-teal' : 'app-orange'}>
          <div className="analysis-kpi-card">
            <WalletCards size={28} />
            <span>上月结余</span>
            <strong>{formatCurrency(previousBalance)}</strong>
            <small>上一个工资周期</small>
          </div>
        </Card>
        <Card color="app-yellow">
          <div className="analysis-kpi-card">
            <PiggyBank size={28} />
            <span>存款目标</span>
            <strong>{savingsGoalPercent}%</strong>
            <small>{formatCurrency(savingsGoalSaved)} / {formatCurrency(savingsGoalTotal)}</small>
            <Button size="small" onClick={onOpenGoalModal}>管理目标</Button>
          </div>
        </Card>
      </div>

      <div className="analysis-grid">
        <Card type="dashed">
          <div className="analysis-card-head">
            <div>
              <h2>支出趋势</h2>
              <p>每日支出和收入走势</p>
            </div>
            <Coins size={24} />
          </div>
          {trendRows.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={trendRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d8c8a7" />
                <XAxis dataKey="date" minTickGap={12} tick={{ fontSize: 12 }} />
                <YAxis width={54} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Area type="monotone" dataKey="expense" name="支出" stroke="#e59266" fill="#e5926633" strokeWidth={3} />
                <Area type="monotone" dataKey="income" name="收入" stroke="#82d5bb" fill="#82d5bb33" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-chart">这个周期还没有记录</div>
          )}
        </Card>

        <Card type="dashed">
          <div className="analysis-card-head">
            <div>
              <h2>预算进度</h2>
              <p>{totalBudget ? `总预算 ${formatCurrency(totalBudget.amount)}` : '还没有设置预算'}</p>
            </div>
            <Button size="small" type="primary" onClick={onOpenBudgetModal}>设置预算</Button>
          </div>
          <div className="analysis-progress-list">
            {budgetRows.length > 0 ? (
              budgetRows.map((row) => {
                const rowPercent = percent(row.spent, row.amount);
                return (
                  <div className="analysis-progress-row" key={row.key}>
                    <div>
                      <span className="analysis-icon" style={{ backgroundColor: row.color }}>
                        <PiggyBank size={18} />
                      </span>
                      <strong>{row.name}</strong>
                    </div>
                    <small>{formatCurrency(row.spent)} / {formatCurrency(row.amount)} · {rowPercent}%</small>
                    <span className={`analysis-meter ${statusClass(rowPercent)}`}>
                      <i style={{ width: `${Math.min(rowPercent, 100)}%`, backgroundColor: row.color }} />
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="empty-chart">点“设置预算”添加总预算和分类预算</div>
            )}
          </div>
        </Card>

        <Card type="dashed">
          <div className="analysis-card-head">
            <div>
              <h2>支出排行</h2>
              <p>按分类统计本周期支出</p>
            </div>
            <Coins size={24} />
          </div>
          <div className="analysis-ranking-list">
            {rankingRows.length > 0 ? (
              rankingRows.map((row) => (
                <button
                  className="analysis-ranking-row"
                  key={row.category.id}
                  type="button"
                  onClick={() => onOpenCategoryRecords(row.category.id)}
                >
                  <span>{row.category.name}</span>
                  <i>
                    <b style={{ width: `${percent(row.value, maxRankingValue)}%`, backgroundColor: row.category.color }} />
                  </i>
                  <strong>{formatCurrency(row.value)}</strong>
                </button>
              ))
            ) : (
              <div className="empty-chart">还没有支出排行</div>
            )}
          </div>
        </Card>

        <Card type="dashed">
          <div className="analysis-card-head">
            <div>
              <h2>存款目标</h2>
              <p>看看小目标走到哪一步了</p>
            </div>
            <Button size="small" type="primary" onClick={onOpenGoalModal}>管理目标</Button>
          </div>
          <div className="analysis-goal-list">
            {savingsGoals.length > 0 ? (
              savingsGoals.slice(0, 4).map((goal) => {
                const goalPercent = percent(goal.currentAmount, goal.targetAmount);
                return (
                  <div className="analysis-goal-row" key={goal.id}>
                    <span className="analysis-icon" style={{ backgroundColor: goal.color }}>{goal.name.slice(0, 1)}</span>
                    <div>
                      <strong>{goal.name}</strong>
                      <small>{formatCurrency(goal.currentAmount)} / {formatCurrency(goal.targetAmount)}</small>
                      <span className="analysis-meter good">
                        <i style={{ width: `${Math.min(goalPercent, 100)}%`, backgroundColor: goal.color }} />
                      </span>
                    </div>
                    <em>{goalPercent}%</em>
                  </div>
                );
              })
            ) : (
              <div className="empty-chart">还没有存款目标</div>
            )}
          </div>
        </Card>
      </div>
    </section>
  );
}
