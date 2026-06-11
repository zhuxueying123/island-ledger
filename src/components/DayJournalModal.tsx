import { useEffect, useMemo, useState } from 'react';
import type React from 'react';
import { Button, Card, Divider, Input, Modal, Select, Icon } from 'animal-island-ui';
import {
  BookOpen,
  Camera,
  CheckSquare,
  CloudSun,
  Edit3,
  Heart,
  ImagePlus,
  NotebookPen,
  Plus,
  Smile,
  Star,
  Trash2,
  WalletCards,
} from 'lucide-react';
import type {
  Anniversary,
  AnniversaryType,
  Category,
  CategoryTag,
  DiaryEntry,
  DiaryImage,
  DraftAnniversary,
  DraftDiaryEntry,
  DraftRecord,
  DraftTodoItem,
  LedgerRecord,
  RecordKind,
  RepeatRule,
  TodoCategory,
  TodoItem,
  TodoPriority,
} from '../types';
import type { ChinaHoliday } from '../data/chinaHolidays';

type SelectOption = { key: string; label: string };
type JournalTab = 'diary' | 'anniversary' | 'todo' | 'ledger';

const anniversaryTypes: Array<{ key: AnniversaryType; label: string; icon: string; defaultRepeat: RepeatRule }> = [
  { key: 'together', label: '在一起', icon: '💗', defaultRepeat: 'yearly' },
  { key: 'proposal', label: '求婚', icon: '💍', defaultRepeat: 'none' },
  { key: 'wedding', label: '结婚纪念', icon: '👰🏻‍♀️', defaultRepeat: 'yearly' },
  { key: 'birthday', label: '生日', icon: '🎂', defaultRepeat: 'yearly' },
  { key: 'travel', label: '旅行', icon: '🧳', defaultRepeat: 'none' },
  { key: 'other', label: '其他', icon: '⭐', defaultRepeat: 'none' },
];

const todoCategories: Array<{ key: TodoCategory; label: string; icon: string }> = [
  { key: 'work', label: '工作', icon: '☑️' },
  { key: 'study', label: '学习', icon: '📖' },
  { key: 'life', label: '生活', icon: '🌱' },
  { key: 'health', label: '健康', icon: '🏋️' },
  { key: 'other', label: '其他', icon: '•••' },
];

const moodOptions: SelectOption[] = [
  { key: 'happy', label: '开心' },
  { key: 'calm', label: '平静' },
  { key: 'tired', label: '疲惫' },
  { key: 'busy', label: '忙碌' },
  { key: 'sparkle', label: '闪闪发光' },
];

const weatherOptions: SelectOption[] = [
  { key: 'sunny', label: '晴天' },
  { key: 'cloudy', label: '多云' },
  { key: 'rainy', label: '下雨' },
  { key: 'snowy', label: '下雪' },
  { key: 'windy', label: '有风' },
];

const repeatOptions: SelectOption[] = [
  { key: 'yearly', label: '每年' },
  { key: 'none', label: '单次' },
];

const reminderOptions: SelectOption[] = [
  { key: 'none', label: '不提醒' },
  { key: 'same-day', label: '当天' },
  { key: 'before-1-day', label: '提前1天' },
  { key: 'before-1-hour', label: '提前1小时' },
];

const iconChoices = ['💗', '🌸', '🎁', '📷', '🎵', '⭐', '🐱', '🌱'];
const formatCurrency = (value: number) =>
  new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', maximumFractionDigits: 2 }).format(value);

const pad = (value: number) => String(value).padStart(2, '0');
const toDateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const getMonthDay = (date: string) => date.slice(5);

function getDaysUntil(item: Anniversary, fromDate: string) {
  const from = new Date(fromDate);
  const target = new Date(item.date);
  if (item.repeatRule === 'yearly') {
    target.setFullYear(from.getFullYear());
    if (target < from) {
      target.setFullYear(from.getFullYear() + 1);
    }
  }
  return Math.ceil((target.getTime() - from.getTime()) / 86400000);
}

function matchesDate(item: Anniversary, date: string) {
  return item.repeatRule === 'yearly' ? getMonthDay(item.date) === getMonthDay(date) : item.date === date;
}

function createAnniversaryDraft(date: string): DraftAnniversary {
  return {
    date,
    title: '',
    type: 'together',
    repeatRule: 'yearly',
    reminderOffset: 'before-1-day',
    reminderTime: '09:00',
    iconKey: '💗',
    color: '#f8a6b2',
    note: '',
  };
}

function createTodoDraft(date: string): DraftTodoItem {
  return {
    date,
    title: '',
    category: 'life',
    time: '',
    allDay: false,
    priority: 'medium',
    done: false,
    reminderOffset: 'before-1-hour',
    reminderTime: '09:00',
    iconKey: '⭐',
    note: '',
  };
}

function createDiaryDraft(date: string, entry?: DiaryEntry): DraftDiaryEntry {
  return {
    userId: entry?.userId,
    date,
    mood: entry?.mood ?? 'happy',
    weather: entry?.weather ?? 'sunny',
    summary: entry?.summary ?? '',
    content: entry?.content ?? '',
  };
}

type Props = {
  open: boolean;
  date: string;
  holiday?: ChinaHoliday;
  records: LedgerRecord[];
  anniversaries: Anniversary[];
  todos: TodoItem[];
  diaryEntry?: DiaryEntry;
  diaryImages: DiaryImage[];
  draft: DraftRecord;
  editingId: string | null;
  categories: Category[];
  categoryTags: CategoryTag[];
  categoryOptions: SelectOption[];
  categoryTagOptions: SelectOption[];
  kindOptions: SelectOption[];
  loading: boolean;
  onClose: () => void;
  onSetDraft: React.Dispatch<React.SetStateAction<DraftRecord>>;
  onSaveRecord: () => void;
  onEditRecord: (record: LedgerRecord) => void;
  onRemoveRecord: (id: string) => void;
  onResetRecord: () => void;
  onSaveDiary: (entry: DraftDiaryEntry, id?: string) => Promise<DiaryEntry | undefined> | void;
  onUploadDiaryImage: (file: File, diaryEntryId?: string) => Promise<void> | void;
  onRemoveDiaryImage: (image: DiaryImage) => Promise<void> | void;
  onSaveAnniversary: (item: DraftAnniversary, id?: string) => Promise<void> | void;
  onRemoveAnniversary: (id: string) => Promise<void> | void;
  onSaveTodo: (item: DraftTodoItem, id?: string) => Promise<void> | void;
  onToggleTodo: (id: string, done: boolean) => Promise<void> | void;
  onRemoveTodo: (id: string) => Promise<void> | void;
  onOpenMonthLedger: () => void;
  initialTab?: JournalTab;
};

export function DayJournalModal({
  open,
  date,
  holiday,
  records,
  anniversaries,
  todos,
  diaryEntry,
  diaryImages,
  draft,
  editingId,
  categories,
  categoryTags,
  categoryOptions,
  categoryTagOptions,
  kindOptions,
  loading,
  onClose,
  onSetDraft,
  onSaveRecord,
  onEditRecord,
  onRemoveRecord,
  onResetRecord,
  onSaveDiary,
  onUploadDiaryImage,
  onRemoveDiaryImage,
  onSaveAnniversary,
  onRemoveAnniversary,
  onSaveTodo,
  onToggleTodo,
  onRemoveTodo,
  onOpenMonthLedger,
  initialTab,
}: Props) {
  const [activeTab, setActiveTab] = useState<JournalTab>('diary');
  const [diaryDraft, setDiaryDraft] = useState<DraftDiaryEntry>(createDiaryDraft(date, diaryEntry));
  const [anniversaryModalOpen, setAnniversaryModalOpen] = useState(false);
  const [todoModalOpen, setTodoModalOpen] = useState(false);
  const [anniversaryDraft, setAnniversaryDraft] = useState<DraftAnniversary>(createAnniversaryDraft(date));
  const [editingAnniversaryId, setEditingAnniversaryId] = useState<string | undefined>();
  const [todoDraft, setTodoDraft] = useState<DraftTodoItem>(createTodoDraft(date));
  const [editingTodoId, setEditingTodoId] = useState<string | undefined>();

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab ?? 'diary');
    }
  }, [open, date, initialTab]);

  useEffect(() => {
    setDiaryDraft(createDiaryDraft(date, diaryEntry));
  }, [date, diaryEntry]);

  const selectedDate = new Date(date);
  const weekday = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][selectedDate.getDay()];
  const todayAnniversaries = anniversaries.filter((item) => matchesDate(item, date));
  const sortedAnniversaries = [...anniversaries].sort((a, b) => getDaysUntil(a, date) - getDaysUntil(b, date));
  const todayTodos = todos.filter((item) => item.date === date && !item.done);
  const allTodos = todos.filter((item) => !item.done);
  const doneTodos = todos.filter((item) => item.done);
  const todayExpense = records.filter((record) => record.kind === 'expense').reduce((sum, record) => sum + record.amount, 0);
  const hasDiary = Boolean((diaryEntry?.content || diaryEntry?.summary || diaryImages.length > 0));

  const ledgerSummary = useMemo(() => {
    const income = records.filter((record) => record.kind === 'income').reduce((sum, record) => sum + record.amount, 0);
    return { income, expense: todayExpense };
  }, [records, todayExpense]);

  const saveDiary = async () => {
    const saved = await onSaveDiary(diaryDraft, diaryEntry?.id);
    if (saved) {
      setDiaryDraft(createDiaryDraft(date, saved));
    }
  };

  const openAnniversaryForm = (item?: Anniversary) => {
    setEditingAnniversaryId(item?.id);
    setAnniversaryDraft(item ? { ...item } : createAnniversaryDraft(date));
    setAnniversaryModalOpen(true);
  };

  const openTodoForm = (item?: TodoItem) => {
    setEditingTodoId(item?.id);
    setTodoDraft(item ? { ...item } : createTodoDraft(date));
    setTodoModalOpen(true);
  };

  const saveAnniversary = async () => {
    if (!anniversaryDraft.title.trim()) {
      return;
    }
    await onSaveAnniversary(anniversaryDraft, editingAnniversaryId);
    setAnniversaryModalOpen(false);
    setEditingAnniversaryId(undefined);
    setAnniversaryDraft(createAnniversaryDraft(date));
  };

  const saveTodo = async () => {
    if (!todoDraft.title.trim()) {
      return;
    }
    await onSaveTodo(todoDraft, editingTodoId);
    setTodoModalOpen(false);
    setEditingTodoId(undefined);
    setTodoDraft(createTodoDraft(date));
  };

  return (
    <>
      <Modal
        open={open}
        width={1120}
        className="app-modal day-journal-modal"
        onClose={onClose}
        footer={null}
        typewriter={false}
      >
        <div className="journal-shell">
          {/* <BinderRings count={8} /> */}
          <div className={`journal-page journal-page-${activeTab}`}>
            <div className="journal-ribbon">
              {activeTab === 'diary' && '我的日记'}
              {activeTab === 'anniversary' && '纪念日'}
              {activeTab === 'todo' && '待办'}
              {activeTab === 'ledger' && '记账'}
            </div>

            {activeTab === 'diary' && (
              <section className="journal-tab-panel diary-tab">
                <div className="journal-date-row">
                  <div>
                    <strong>{selectedDate.getMonth() + 1}月{selectedDate.getDate()}日</strong>
                    <span>{weekday}</span>
                  </div>
                  <CloudSun size={42} />
                </div>
                <div className="journal-stickers">
                  {holiday && <span className={`calendar-chip holiday-chip ${holiday.kind}`}>{holiday.name} · {holiday.label}</span>}
                  {todayAnniversaries.map((item) => <span className="calendar-chip anniversary-chip" key={item.id}>{item.iconKey} {item.title}</span>)}
                  {hasDiary && <span className="calendar-chip diary-chip">📖 日记已写</span>}
                </div>

                <div className="diary-photo-strip">
                  {diaryImages.length > 0 ? (
                    diaryImages.map((image) => (
                      <figure key={image.id}>
                        <img src={image.url} alt="日记图片" />
                        <button type="button" onClick={() => onRemoveDiaryImage(image)} aria-label="删除图片">×</button>
                      </figure>
                    ))
                  ) : (
                    <div className="diary-empty-photo">
                      <Camera size={34} />
                      <span>今天还没有照片</span>
                    </div>
                  )}
                </div>

                <div className="diary-editor-grid">
                  <Select
                    options={weatherOptions}
                    value={diaryDraft.weather}
                    onChange={(weather) => setDiaryDraft((current) => ({ ...current, weather }))}
                  />
                  <Select
                    options={moodOptions}
                    value={diaryDraft.mood}
                    onChange={(mood) => setDiaryDraft((current) => ({ ...current, mood }))}
                  />
                  <Input
                    size="large"
                    value={diaryDraft.summary}
                    placeholder="今日小结"
                    maxLength={40}
                    onChange={(event) => setDiaryDraft((current) => ({ ...current, summary: event.target.value }))}
                  />
                  <label className="file-button">
                    <ImagePlus size={18} />
                    上传图片
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) {
                          void onUploadDiaryImage(file, diaryEntry?.id);
                          event.currentTarget.value = '';
                        }
                      }}
                    />
                  </label>
                </div>

                <textarea
                  className="journal-textarea diary-lines"
                  value={diaryDraft.content}
                  maxLength={1000}
                  placeholder="写下今天的小岛日记..."
                  onChange={(event) => setDiaryDraft((current) => ({ ...current, content: event.target.value }))}
                />

                <div className="diary-bottom-cards">
                  <Card type="dashed">
                    <div className="mood-card">
                      <Smile size={28} />
                      <span>{moodOptions.find((item) => item.key === diaryDraft.mood)?.label ?? '开心'}</span>
                    </div>
                  </Card>
                  <Card color="app-orange">
                    <div className="spending-card">
                      <span>今日支出</span>
                      <strong>{formatCurrency(todayExpense)}</strong>
                      <Button size="small" onClick={() => setActiveTab('ledger')}>查看明细</Button>
                    </div>
                  </Card>
                </div>
                <div className="journal-actions">
                  <Button type="primary" icon={<NotebookPen size={18} />} loading={loading} onClick={saveDiary}>保存日记</Button>
                </div>
              </section>
            )}

            {activeTab === 'anniversary' && (
              <section className="journal-tab-panel">
                <div className="journal-section-head">
                  <h3>今日纪念日</h3>
                  <Button type='primary' ghost icon={<Plus size={18} />} onClick={() => openAnniversaryForm()}>新建纪念日</Button>
                </div>
                <div className="journal-list">
                  {(todayAnniversaries.length ? todayAnniversaries : []).map((item) => (
                    <AnniversaryCard key={item.id} item={item} date={date} onEdit={openAnniversaryForm} onRemove={onRemoveAnniversary} />
                  ))}
                  {todayAnniversaries.length === 0 && <div className="journal-empty">今天还没有纪念日贴纸。</div>}
                </div>

                <Divider type="line-teal" />
                <div className="journal-section-head">
                  <h3>全部纪念日</h3>
                </div>
                <div className="journal-list">
                  {sortedAnniversaries.length > 0 ? (
                    sortedAnniversaries.map((item) => (
                      <AnniversaryCard key={item.id} item={item} date={date} onEdit={openAnniversaryForm} onRemove={onRemoveAnniversary} />
                    ))
                  ) : (
                    <div className="journal-empty">还没有保存纪念日。</div>
                  )}
                </div>
              </section>
            )}

            {activeTab === 'todo' && (
              <section className="journal-tab-panel">
                <div className="journal-section-head">
                  <h3>今日待办</h3>
                  <Button type='primary' ghost icon={<Plus size={18} />} onClick={() => openTodoForm()}>新建待办</Button>
                </div>
                <TodoList items={todayTodos} onEdit={openTodoForm} onToggle={onToggleTodo} onRemove={onRemoveTodo} />
                <Divider type="line-teal" />
                <div className="journal-section-head"><h3>全部待办</h3></div>
                <TodoList items={allTodos} onEdit={openTodoForm} onToggle={onToggleTodo} onRemove={onRemoveTodo} emptyText="待办清单空空的。" />
                <div className="journal-section-head"><h3>已完成</h3></div>
                <TodoList items={doneTodos} onEdit={openTodoForm} onToggle={onToggleTodo} onRemove={onRemoveTodo} emptyText="还没有完成项。" />
              </section>
            )}

            {activeTab === 'ledger' && (
              <section className="journal-tab-panel ledger-tab">
                <Card type="dashed">
                  <div className="ledger-day-total">
                    <span>今日支出</span>
                    <strong>{formatCurrency(ledgerSummary.expense)}</strong>
                    {ledgerSummary.income > 0 && <small>收入 +{formatCurrency(ledgerSummary.income)}</small>}
                  </div>
                </Card>
                <div className="modal-layout">
                  <div className="record-form">
                    <div className="form-row kind-row">
                      <label>类型</label>
                      <Select options={kindOptions} value={draft.kind} onChange={(kind) => onSetDraft((current) => ({ ...current, kind: kind as RecordKind }))} />
                    </div>
                    <div className="form-row category-row">
                      <label>分类</label>
                      <Select
                        options={categoryOptions}
                        value={draft.categoryId ?? ''}
                        onChange={(categoryId) => {
                          const category = categories.find((item) => item.id === categoryId);
                          onSetDraft((current) => ({
                            ...current,
                            categoryId,
                            category: category?.name ?? current.category,
                            categoryTagId: undefined,
                            categoryTag: undefined,
                          }));
                        }}
                      />
                    </div>
                    <div className="form-row tag-row">
                      <label>子标签</label>
                      <Select
                        options={categoryTagOptions}
                        value={draft.categoryTagId ?? ''}
                        onChange={(categoryTagId) => {
                          const categoryTag = categoryTags.find((item) => item.id === categoryTagId && item.categoryId === draft.categoryId);
                          onSetDraft((current) => ({ ...current, categoryTagId: categoryTag?.id, categoryTag: categoryTag?.name }));
                        }}
                      />
                    </div>
                    <div className="form-row">
                      <label>金额<Icon item={476} size={20}></Icon></label>
                      <Input size="large" type="number" min="0" value={draft.amount || ''} prefix="¥" onChange={(event) => onSetDraft((current) => ({ ...current, amount: Number(event.target.value) }))} />
                    </div>
                    <div className="form-row">
                      <label>备注</label>
                      <Input size="large" value={draft.note} allowClear placeholder="例如：午饭、地铁、奶茶" onChange={(event) => onSetDraft((current) => ({ ...current, note: event.target.value }))} onClear={() => onSetDraft((current) => ({ ...current, note: '' }))} />
                    </div>
                    <div className="form-actions record-form-actions">
                      <Button type="primary" icon={editingId ? <Edit3 size={18} /> : <Plus size={18} />} loading={loading} onClick={onSaveRecord}>
                        {editingId ? '保存修改' : '添加记录'}
                      </Button>
                      {editingId && <Button type="primary" onClick={onResetRecord}>取消编辑</Button>}
                    </div>
                  </div>

                  <Divider type="line-teal" />

                  <div className="record-list">
                    {records.length > 0 ? (
                      records.map((record) => (
                        <Card key={record.id} color={record.kind === 'income' ? 'app-teal' : 'default'}>
                          <div className="record-item">
                            <div>
                              <span className="record-kind">{record.kind === 'income' ? '收入' : '支出'} · {record.category}{record.categoryTag ? ` · ${record.categoryTag}` : ''}</span>
                              <strong className={record.kind}>{record.kind === 'income' ? '+' : '-'}{formatCurrency(record.amount)}</strong>
                              <p>{record.note || '没有备注'}</p>
                            </div>
                            <div className="record-actions">
                              <Button type="primary" icon={<Edit3 size={16} />} onClick={() => onEditRecord(record)} />
                              <Button type="primary" danger icon={<Trash2 size={16} />} loading={loading} onClick={() => onRemoveRecord(record.id)} />
                            </div>
                          </div>
                        </Card>
                      ))
                    ) : (
                      <div className="journal-empty">这一天还没有记账。</div>
                    )}
                  </div>
                </div>
                <div className="journal-actions">
                  <Button onClick={onOpenMonthLedger}>查看月账单</Button>
                </div>
              </section>
            )}
          </div>

          <nav className="journal-side-tabs" aria-label="日期详情标签">
            <button className={activeTab === 'diary' ? 'active diary' : 'diary'} type="button" onClick={() => setActiveTab('diary')}><BookOpen size={20} />日记</button>
            <button className={activeTab === 'anniversary' ? 'active anniversary' : 'anniversary'} type="button" onClick={() => setActiveTab('anniversary')}><Heart size={20} />纪念日</button>
            <button className={activeTab === 'todo' ? 'active todo' : 'todo'} type="button" onClick={() => setActiveTab('todo')}><CheckSquare size={20} />待办</button>
            <button className={activeTab === 'ledger' ? 'active ledger' : 'ledger'} type="button" onClick={() => setActiveTab('ledger')}><WalletCards size={20} />记账</button>
          </nav>
        </div>
      </Modal>

      <Modal
        open={anniversaryModalOpen}
        width={760}
        className="app-modal paper-form-modal anniversary-form-modal"
        onClose={() => setAnniversaryModalOpen(false)}
        footer={null}
        typewriter={false}
      >
        <PaperFormShell title={editingAnniversaryId ? '编辑纪念日' : '新建纪念日'} tone="pink">
          <div className="paper-form-row">
            <label>🌸 纪念日名称</label>
            <Input
              size="large"
              value={anniversaryDraft.title}
              maxLength={20}
              placeholder="请输入纪念日名称"
              suffix={`${anniversaryDraft.title.length}/20`}
              onChange={(event) => setAnniversaryDraft((current) => ({ ...current, title: event.target.value }))}
            />
          </div>
          <IconCardGroup
            label="🌸 纪念日类型"
            value={anniversaryDraft.type}
            options={anniversaryTypes}
            onChange={(type) => {
              const nextType = type as AnniversaryType;
              const meta = anniversaryTypes.find((item) => item.key === nextType);
              setAnniversaryDraft((current) => ({
                ...current,
                type: nextType,
                repeatRule: meta?.defaultRepeat ?? current.repeatRule,
                iconKey: meta?.icon ?? current.iconKey,
              }));
            }}
          />
          <div className="paper-form-grid">
            <label>📅 日期<Input size="large" type="date" value={anniversaryDraft.date} onChange={(event) => setAnniversaryDraft((current) => ({ ...current, date: event.target.value }))} /></label>
            <label>🔁 重复<Select options={repeatOptions} value={anniversaryDraft.repeatRule} onChange={(repeatRule) => setAnniversaryDraft((current) => ({ ...current, repeatRule: repeatRule as RepeatRule }))} /></label>
            <label>🔔 提醒我<Select options={reminderOptions} value={anniversaryDraft.reminderOffset} onChange={(reminderOffset) => setAnniversaryDraft((current) => ({ ...current, reminderOffset }))} /></label>
            <label>⏰ 时间<Input size="large" type="time" value={anniversaryDraft.reminderTime} onChange={(event) => setAnniversaryDraft((current) => ({ ...current, reminderTime: event.target.value }))} /></label>
          </div>
          <div className="paper-form-row">
            <label>📝 备注（可选）</label>
            <textarea className="journal-textarea" maxLength={200} value={anniversaryDraft.note} placeholder="写下关于这一天的特别回忆吧..." onChange={(event) => setAnniversaryDraft((current) => ({ ...current, note: event.target.value }))} />
            <span className="char-count">{anniversaryDraft.note.length}/200</span>
          </div>
          <StickerPicker value={anniversaryDraft.iconKey} onChange={(iconKey) => setAnniversaryDraft((current) => ({ ...current, iconKey }))} />
          <div className="paper-form-actions">
            <Button onClick={() => setAnniversaryModalOpen(false)}>取消</Button>
            <Button type="primary" loading={loading} onClick={saveAnniversary}>保存</Button>
          </div>
        </PaperFormShell>
      </Modal>

      <Modal
        open={todoModalOpen}
        width={760}
        className="app-modal paper-form-modal todo-form-modal"
        onClose={() => setTodoModalOpen(false)}
        footer={null}
        typewriter={false}
      >
        <PaperFormShell title={editingTodoId ? '编辑待办' : '新建待办'} tone="yellow">
          <div className="paper-form-row">
            <label>⭐ 待办事项</label>
            <Input
              size="large"
              value={todoDraft.title}
              maxLength={50}
              placeholder="请输入待办事项"
              suffix={`${todoDraft.title.length}/50`}
              onChange={(event) => setTodoDraft((current) => ({ ...current, title: event.target.value }))}
            />
          </div>
          <IconCardGroup label="⭐ 分类" value={todoDraft.category} options={todoCategories} onChange={(category) => setTodoDraft((current) => ({ ...current, category: category as TodoCategory }))} />
          <div className="paper-form-grid">
            <label>📅 日期<Input size="large" type="date" value={todoDraft.date} onChange={(event) => setTodoDraft((current) => ({ ...current, date: event.target.value }))} /></label>
            <label>🕒 时间<Input size="large" type="time" value={todoDraft.time ?? ''} disabled={todoDraft.allDay} onChange={(event) => setTodoDraft((current) => ({ ...current, time: event.target.value }))} /></label>
            <label className="paper-check"><input type="checkbox" checked={todoDraft.allDay} onChange={(event) => setTodoDraft((current) => ({ ...current, allDay: event.target.checked, time: event.target.checked ? '' : current.time }))} /> 全天</label>
            <label>🔔 提醒我<Select options={reminderOptions} value={todoDraft.reminderOffset} onChange={(reminderOffset) => setTodoDraft((current) => ({ ...current, reminderOffset }))} /></label>
          </div>
          <div className="priority-row">
            {(['high', 'medium', 'low'] as TodoPriority[]).map((priority) => (
              <button className={todoDraft.priority === priority ? 'active' : ''} key={priority} type="button" onClick={() => setTodoDraft((current) => ({ ...current, priority }))}>
                🚩 {priority === 'high' ? '高' : priority === 'medium' ? '中' : '低'}
              </button>
            ))}
          </div>
          <div className="paper-form-row">
            <label>📝 备注（可选）</label>
            <textarea className="journal-textarea" maxLength={200} value={todoDraft.note} placeholder="补充说明..." onChange={(event) => setTodoDraft((current) => ({ ...current, note: event.target.value }))} />
            <span className="char-count">{todoDraft.note.length}/200</span>
          </div>
          <div className="paper-form-actions">
            <Button onClick={() => setTodoModalOpen(false)}>取消</Button>
            <Button type="primary" loading={loading} onClick={saveTodo}>保存</Button>
          </div>
        </PaperFormShell>
      </Modal>
    </>
  );
}

function PaperFormShell({ title, tone, children }: { title: string; tone: 'pink' | 'yellow'; children: React.ReactNode }) {
  return (
    <div className={`paper-form-shell ${tone}`}>
      {/* <BinderRings count={8} /> */}
      <div className="paper-ribbon">{title}</div>
      <div className="paper-clip" />
      {children}
    </div>
  );
}

function BinderRings({ count }: { count: number }) {
  return (
    <div className="binder-rings" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span className="binder-unit" key={index}>
          <span className="binder-hole" />
          <span className="binder-paper-lip" />
          <svg className="binder-ring-svg" viewBox="0 0 70 44" focusable="false">
            <defs>
              <linearGradient id={`binder-metal-${index}`} x1="0%" x2="100%" y1="20%" y2="80%">
                <stop offset="0%" stopColor="#b9aa8f" />
                <stop offset="34%" stopColor="#fff2cf" />
                <stop offset="68%" stopColor="#d4c19c" />
                <stop offset="100%" stopColor="#f7e7c2" />
              </linearGradient>
            </defs>
            <path
              className="binder-ring-shadow"
              d="M55 10 C31 7 13 12 10 22 C13 32 31 37 55 34"
            />
            <path
              className="binder-ring-metal"
              d="M55 10 C31 7 13 12 10 22 C13 32 31 37 55 34"
              stroke={`url(#binder-metal-${index})`}
            />
            <path
              className="binder-ring-highlight"
              d="M50 14 C30 12 17 16 15 22"
            />
          </svg>
        </span>
      ))}
    </div>
  );
}

function IconCardGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ key: T; label: string; icon: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="paper-form-row">
      <label>{label}</label>
      <div className="icon-card-grid">
        {options.map((option) => (
          <button className={value === option.key ? 'selected' : ''} type="button" key={option.key} onClick={() => onChange(option.key)}>
            <span>{option.icon}</span>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function StickerPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="paper-form-row">
      <label>🌸 选择图标</label>
      <div className="sticker-picker">
        {iconChoices.map((icon) => (
          <button className={value === icon ? 'selected' : ''} key={icon} type="button" onClick={() => onChange(icon)}>
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}

function AnniversaryCard({ item, date, onEdit, onRemove }: { item: Anniversary; date: string; onEdit: (item: Anniversary) => void; onRemove: (id: string) => void }) {
  const days = getDaysUntil(item, date);
  return (
    <Card type="dashed">
      <div className="anniversary-card-row">
        <span className="journal-icon" style={{ backgroundColor: item.color }}>{item.iconKey}</span>
        <div>
          <strong>{item.title}</strong>
          <small>{item.repeatRule === 'yearly' ? `每年 ${item.date.slice(5)}` : item.date} · {item.note || '没有备注'}</small>
        </div>
        <span className="repeat-badge">{item.repeatRule === 'yearly' ? '每年' : '单次'}</span>
        <strong className="countdown">{days === 0 ? '今天' : `还有 ${days} 天`}</strong>
        <div className="record-actions">
          <Button type="text" icon={<Edit3 size={16} />} onClick={() => onEdit(item)} />
          <Button type="primary" danger icon={<Icon item={490} size={16} />} onClick={() => onRemove(item.id)} />
        </div>
      </div>
    </Card>
  );
}

function TodoList({
  items,
  emptyText = '今天没有待办。',
  onEdit,
  onToggle,
  onRemove,
}: {
  items: TodoItem[];
  emptyText?: string;
  onEdit: (item: TodoItem) => void;
  onToggle: (id: string, done: boolean) => void;
  onRemove: (id: string) => void;
}) {
  if (items.length === 0) {
    return <div className="journal-empty">{emptyText}</div>;
  }

  return (
    <div className="journal-list todo-list">
      {items.map((item) => (
        <Card key={item.id} type="dashed">
          <div className={`todo-row ${item.done ? 'done' : ''}`}>
            <input type="checkbox" checked={item.done} onChange={(event) => onToggle(item.id, event.target.checked)} />
            <span className="journal-icon">{todoCategories.find((category) => category.key === item.category)?.icon ?? '⭐'}</span>
            <div>
              <strong>{item.title}</strong>
              <small>{item.allDay ? '全天' : item.time || '未设时间'} · {item.date} · {item.note || '没有备注'}</small>
            </div>
            <span className={`priority-dot ${item.priority}`}><Star size={16} /></span>
            <div className="record-actions">
              <Button type='text' icon={<Edit3 size={16} />} onClick={() => onEdit(item)} />
              {/* <Button type="primary" danger icon={<Trash2 size={16} />} onClick={() => onRemove(item.id)} /> */}
              <Button type="primary" danger icon={<Icon item={490} size={16} />} onClick={() => onRemove(item.id)} />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
