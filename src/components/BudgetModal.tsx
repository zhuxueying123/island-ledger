import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Input, Modal } from 'animal-island-ui';
import { Plus } from 'lucide-react';
import type { Budget, Category } from '../types';

type BudgetModalProps = {
  open: boolean;
  categories: Category[];
  budgets: Budget[];
  periodStart: string;
  periodEnd: string;
  loading: boolean;
  onClose: () => void;
  onSaveBudget: (budget: Omit<Budget, 'id'>, id?: string) => Promise<void>;
  onRemoveBudget: (id: string) => Promise<void>;
};

type BudgetFormState = {
  total: string;
  categories: Record<string, string>;
};

export function BudgetModal({
  open,
  categories,
  budgets,
  periodStart,
  periodEnd,
  loading,
  onClose,
  onSaveBudget,
  onRemoveBudget,
}: BudgetModalProps) {
  const periodBudgets = useMemo(
    () => budgets.filter((budget) => budget.periodStart === periodStart && budget.periodEnd === periodEnd),
    [budgets, periodEnd, periodStart],
  );
  const totalBudget = periodBudgets.find((budget) => budget.scope === 'total');
  const categoryBudgetMap = useMemo(() => {
    return periodBudgets.reduce<Record<string, Budget>>((map, budget) => {
      if (budget.scope === 'category' && budget.categoryId) {
        map[budget.categoryId] = budget;
      }
      return map;
    }, {});
  }, [periodBudgets]);

  const [form, setForm] = useState<BudgetFormState>({ total: '', categories: {} });

  useEffect(() => {
    if (!open) {
      return;
    }

    setForm({
      total: totalBudget?.amount ? String(totalBudget.amount) : '',
      categories: categories.reduce<Record<string, string>>((next, category) => {
        next[category.id] = categoryBudgetMap[category.id]?.amount ? String(categoryBudgetMap[category.id].amount) : '';
        return next;
      }, {}),
    });
  }, [categoryBudgetMap, categories, open, totalBudget]);

  const saveAll = async () => {
    const totalAmount = Number(form.total || 0);
    if (totalAmount > 0) {
      await onSaveBudget({
        periodStart,
        periodEnd,
        scope: 'total',
        amount: totalAmount,
      }, totalBudget?.id);
    } else if (totalBudget) {
      await onRemoveBudget(totalBudget.id);
    }

    for (const category of categories) {
      const existing = categoryBudgetMap[category.id];
      const amount = Number(form.categories[category.id] || 0);
      if (amount > 0) {
        await onSaveBudget({
          periodStart,
          periodEnd,
          scope: 'category',
          categoryId: category.id,
          amount,
        }, existing?.id);
      } else if (existing) {
        await onRemoveBudget(existing.id);
      }
    }
  };

  return (
    <Modal
      open={open}
      title="设置预算"
      width={860}
      className="app-modal analysis-modal"
      onClose={onClose}
      footer={<Button type="primary" onClick={onClose}>关闭</Button>}
      typewriter={false}
    >
      <div className="analysis-editor">
        <Card type="dashed">
          <div className="budget-editor-row total">
            <div>
              <strong>总预算</strong>
              <span>{periodStart} 至 {periodEnd}</span>
            </div>
            <Input
              size="large"
              type="number"
              min="0"
              prefix="¥"
              value={form.total}
              placeholder="本周期总预算"
              onChange={(event) => setForm((current) => ({ ...current, total: event.target.value }))}
            />
          </div>
        </Card>

        <div className="budget-category-editor">
          {categories.map((category) => (
            <Card key={category.id} color={category.isDefault ? 'default' : 'app-teal'}>
              <div className="budget-editor-row">
                <div>
                  <strong>{category.name}</strong>
                  <span>分类预算</span>
                </div>
                <Input
                  size="large"
                  type="number"
                  min="0"
                  prefix="¥"
                  value={form.categories[category.id] ?? ''}
                  placeholder="0"
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    categories: { ...current.categories, [category.id]: event.target.value },
                  }))}
                />
              </div>
            </Card>
          ))}
        </div>

        <Button type="primary" icon={<Plus size={18} />} loading={loading} onClick={saveAll}>
          保存预算
        </Button>
      </div>
    </Modal>
  );
}
