import { useState } from 'react';
import { Button, Card, Input, Modal, Select } from 'animal-island-ui';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import type { SavingsGoal } from '../types';

type SavingsGoalModalProps = {
  open: boolean;
  goals: SavingsGoal[];
  loading: boolean;
  colorOptions: string[];
  onClose: () => void;
  onSaveGoal: (goal: Omit<SavingsGoal, 'id'>, id?: string) => Promise<void>;
  onRemoveGoal: (id: string) => Promise<void>;
};

const iconOptions = [
  { key: 'piggy-bank', label: '存钱罐' },
  { key: 'wallet', label: '钱包' },
  { key: 'plane', label: '旅行' },
  { key: 'shield', label: '备用金' },
  { key: 'home', label: '房子' },
  { key: 'star', label: '愿望' },
];

const createGoalDraft = (): Omit<SavingsGoal, 'id'> => ({
  name: '',
  targetAmount: 0,
  currentAmount: 0,
  iconKey: 'piggy-bank',
  color: '#82d5bb',
  note: '',
  dueDate: '',
});

export function SavingsGoalModal({
  open,
  goals,
  loading,
  colorOptions,
  onClose,
  onSaveGoal,
  onRemoveGoal,
}: SavingsGoalModalProps) {
  const [draft, setDraft] = useState<Omit<SavingsGoal, 'id'>>(createGoalDraft());
  const [editingId, setEditingId] = useState<string | undefined>();

  const editGoal = (goal: SavingsGoal) => {
    setEditingId(goal.id);
    setDraft({
      userId: goal.userId,
      name: goal.name,
      targetAmount: goal.targetAmount,
      currentAmount: goal.currentAmount,
      iconKey: goal.iconKey,
      color: goal.color,
      note: goal.note,
      dueDate: goal.dueDate ?? '',
    });
  };

  const saveGoal = async () => {
    if (!draft.name.trim() || draft.targetAmount < 0 || draft.currentAmount < 0) {
      return;
    }

    await onSaveGoal(draft, editingId);
    setDraft(createGoalDraft());
    setEditingId(undefined);
  };

  return (
    <Modal
      open={open}
      title="管理存款目标"
      width={920}
      className="app-modal analysis-modal"
      onClose={onClose}
      footer={<Button type="primary" onClick={onClose}>关闭</Button>}
      typewriter={false}
    >
      <div className="analysis-editor">
        <Card type="dashed">
          <div className="goal-editor-form">
            <Input
              size="large"
              value={draft.name}
              placeholder="目标名称"
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            />
            <Input
              size="large"
              type="number"
              min="0"
              prefix="¥"
              value={draft.targetAmount || ''}
              placeholder="目标金额"
              onChange={(event) => setDraft((current) => ({ ...current, targetAmount: Number(event.target.value) }))}
            />
            <Input
              size="large"
              type="number"
              min="0"
              prefix="¥"
              value={draft.currentAmount || ''}
              placeholder="已存金额"
              onChange={(event) => setDraft((current) => ({ ...current, currentAmount: Number(event.target.value) }))}
            />
            <Select
              options={iconOptions}
              value={draft.iconKey}
              onChange={(iconKey) => setDraft((current) => ({ ...current, iconKey }))}
            />
            <Input
              size="large"
              type="date"
              value={draft.dueDate ?? ''}
              onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value }))}
            />
            <Input
              size="large"
              value={draft.note}
              placeholder="备注"
              allowClear
              onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
              onClear={() => setDraft((current) => ({ ...current, note: '' }))}
            />
            <div className="swatch-row">
              {colorOptions.map((color) => (
                <button
                  className={`color-swatch ${draft.color === color ? 'selected' : ''}`}
                  key={color}
                  type="button"
                  style={{ backgroundColor: color }}
                  onClick={() => setDraft((current) => ({ ...current, color }))}
                  aria-label={color}
                />
              ))}
            </div>
            <div className="savings-actions">
              <Button type="primary" icon={editingId ? <Edit3 size={18} /> : <Plus size={18} />} loading={loading} onClick={saveGoal}>
                {editingId ? '保存目标' : '添加目标'}
              </Button>
              {editingId && (
                <Button onClick={() => {
                  setDraft(createGoalDraft());
                  setEditingId(undefined);
                }}>
                  取消修改
                </Button>
              )}
            </div>
          </div>
        </Card>

        <div className="goal-manager-list">
          {goals.length > 0 ? (
            goals.map((goal) => (
              <Card key={goal.id} color="app-teal">
                <div className="goal-manager-item">
                  <span className="analysis-icon" style={{ backgroundColor: goal.color }}>{goal.name.slice(0, 1)}</span>
                  <div>
                    <strong>{goal.name}</strong>
                    <p>{goal.note || '还没有备注'}</p>
                  </div>
                  <strong>{goal.currentAmount} / {goal.targetAmount}</strong>
                  <div className="record-actions">
                    <Button type="primary" icon={<Edit3 size={16} />} onClick={() => editGoal(goal)} />
                    <Button type="primary" danger icon={<Trash2 size={16} />} onClick={() => onRemoveGoal(goal.id)} />
                  </div>
                </div>
              </Card>
            ))
          ) : (
            <div className="empty-chart">还没有存款目标，先添加一个小目标吧</div>
          )}
        </div>
      </div>
    </Modal>
  );
}
