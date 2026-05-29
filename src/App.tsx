import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Cursor, Divider, Footer, Input, Modal, Select, Tabs, Time } from 'animal-island-ui';
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  Bus,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Coins,
  Edit3,
  Gamepad2,
  HeartPulse,
  Home,
  LayoutGrid,
  ListChecks,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  Trash2,
  User,
  Users,
  Utensils,
  Wallet,
  WalletCards,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  authService,
  categoryService,
  isSupabaseConfigured,
  ledgerService,
  profileService,
} from './lib/supabaseClient';
import type { AuthSession, Category, DraftRecord, LedgerRecord, LegacyImportState, Profile, RecordKind } from './types';

const DEFAULT_CATEGORY_NAMES = ['餐饮', '饮料', '交通', '购物', '房租', '娱乐', '学习', '医疗', '工资', '副业', '其他'];
const kindOptions = [
  { key: 'expense', label: '支出' },
  { key: 'income', label: '收入' },
];
const iconOptions = [
  { key: 'utensils', label: '餐饮' },
  { key: 'coffee', label: '饮料' },
  { key: 'bus', label: '交通' },
  { key: 'shopping-bag', label: '购物' },
  { key: 'home', label: '房租' },
  { key: 'gamepad', label: '娱乐' },
  { key: 'book-open', label: '学习' },
  { key: 'heart-pulse', label: '医疗' },
  { key: 'wallet', label: '钱包' },
  { key: 'briefcase', label: '工作' },
  { key: 'tag', label: '标签' },
];
const colorOptions = ['#82d5bb', '#f7cd67', '#e59266', '#889df0', '#f8a6b2', '#8ac68a', '#b77dee', '#fc736d', '#c6b493'];
const pieColors = ['#82d5bb', '#f7cd67', '#e59266', '#889df0', '#f8a6b2', '#8ac68a', '#b77dee', '#fc736d'];
const IMPORT_MARKER = 'island-ledger-legacy-imported';

const iconMap = {
  utensils: Utensils,
  coffee: Coffee,
  bus: Bus,
  'shopping-bag': ShoppingBag,
  home: Home,
  gamepad: Gamepad2,
  'book-open': BookOpen,
  'heart-pulse': HeartPulse,
  wallet: Wallet,
  briefcase: Briefcase,
  tag: Tag,
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', maximumFractionDigits: 2 }).format(value);

const pad = (value: number) => String(value).padStart(2, '0');
const toMonthKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
const toDateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const todayKey = toDateKey(new Date());

const localFallbackCategories: Category[] = DEFAULT_CATEGORY_NAMES.map((name, index) => ({
  id: `local-${name}`,
  userId: null,
  name,
  iconKey: name === '饮料' ? 'coffee' : 'tag',
  color: colorOptions[index % colorOptions.length],
  isDefault: true,
}));

function getCategoryByName(categories: Category[], name: string) {
  return categories.find((category) => category.name === name) ?? categories.find((category) => category.name === '其他') ?? categories[0];
}

const createDraft = (date: string, categories: Category[]): DraftRecord => {
  const category = getCategoryByName(categories, '餐饮');
  return {
    date,
    kind: 'expense',
    categoryId: category?.id,
    category: category?.name ?? '餐饮',
    amount: 0,
    note: '',
  };
};

function getMonthDays(monthKey: string) {
  const [year, month] = monthKey.split('-').map(Number);
  const first = new Date(year, month - 1, 1);
  const last = new Date(year, month, 0);
  const leading = first.getDay();
  const days: Array<{ date: string; day: number; inMonth: boolean }> = [];

  for (let i = leading; i > 0; i -= 1) {
    const date = new Date(year, month - 1, 1 - i);
    days.push({ date: toDateKey(date), day: date.getDate(), inMonth: false });
  }

  for (let day = 1; day <= last.getDate(); day += 1) {
    const date = new Date(year, month - 1, day);
    days.push({ date: toDateKey(date), day, inMonth: true });
  }

  while (days.length % 7 !== 0) {
    const date = new Date(year, month - 1, days.length - leading + 1);
    days.push({ date: toDateKey(date), day: date.getDate(), inMonth: false });
  }

  return days;
}

function uniqueLegacyRecords(records: LedgerRecord[]) {
  const seen = new Set<string>();
  return records.filter((record) => {
    const key = [record.date, record.kind, record.category, record.amount, record.note].join('|');
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function categoryIcon(category: Category, size = 18) {
  const Icon = iconMap[category.iconKey as keyof typeof iconMap] ?? Tag;
  return <Icon size={size} />;
}

function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('self');
  const [categories, setCategories] = useState<Category[]>(localFallbackCategories);
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [monthKey, setMonthKey] = useState(toMonthKey(new Date()));
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [draft, setDraft] = useState<DraftRecord>(createDraft(todayKey, localFallbackCategories));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState({ id: '', name: '', iconKey: 'tag', color: colorOptions[0] });
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [legacyImport, setLegacyImport] = useState<LegacyImportState>({ available: false, count: 0, imported: false });

  const isAdmin = profile?.role === 'admin';
  const activeUserId = isAdmin && selectedUserId !== 'self' && selectedUserId !== 'all' ? selectedUserId : undefined;

  const refreshData = async (authSession = session, targetUserId = activeUserId) => {
    if (!authSession) {
      return;
    }

    setLoading(true);
    setMessage('');
    try {
      const nextProfile = await profileService.getCurrent(authSession);
      const nextCategories = await categoryService.list(authSession);
      const nextProfiles = nextProfile.role === 'admin' ? await profileService.listAll(authSession) : [];
      const nextRecords = await ledgerService.list(authSession, nextCategories, targetUserId);
      setProfile(nextProfile);
      setCategories(nextCategories.length > 0 ? nextCategories : localFallbackCategories);
      setProfiles(nextProfiles);
      setRecords(nextRecords);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '加载云端数据失败。');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const stored = authService.getStoredSession();
    if (stored) {
      setSession(stored);
      void refreshData(stored, undefined);
    }
  }, []);

  useEffect(() => {
    const detectLegacy = async () => {
      const imported = localStorage.getItem(IMPORT_MARKER) === 'true';
      const browserRecords = JSON.parse(localStorage.getItem('island-ledger-records') || '[]') as LedgerRecord[];
      const electronRecords = window.ledgerApi ? await window.ledgerApi.load() : [];
      const legacyRecords = uniqueLegacyRecords([...browserRecords, ...electronRecords]);
      setLegacyImport({ available: legacyRecords.length > 0 && !imported, count: legacyRecords.length, imported });
    };

    void detectLegacy();
  }, [session]);

  useEffect(() => {
    if (!session || !isAdmin) {
      return;
    }
    void refreshData(session, activeUserId);
  }, [selectedUserId]);

  const monthRecords = useMemo(() => records.filter((record) => record.date.startsWith(monthKey)), [records, monthKey]);
  const days = useMemo(() => getMonthDays(monthKey), [monthKey]);
  const categoryOptions = categories.map((category) => ({ key: category.id, label: category.name }));
  const userOptions = [
    { key: 'self', label: '我的账本' },
    { key: 'all', label: '全部用户' },
    ...profiles.map((item) => ({ key: item.id, label: item.displayName || item.email })),
  ];

  const totals = useMemo(() => {
    const income = monthRecords.filter((record) => record.kind === 'income').reduce((sum, record) => sum + record.amount, 0);
    const expense = monthRecords.filter((record) => record.kind === 'expense').reduce((sum, record) => sum + record.amount, 0);
    return { income, expense, balance: income - expense };
  }, [monthRecords]);

  const byDay = useMemo(() => {
    return monthRecords.reduce<Record<string, { income: number; expense: number; count: number }>>((acc, record) => {
      acc[record.date] ??= { income: 0, expense: 0, count: 0 };
      acc[record.date][record.kind] += record.amount;
      acc[record.date].count += 1;
      return acc;
    }, {});
  }, [monthRecords]);

  const chartData = useMemo(() => {
    const daily = days
      .filter((day) => day.inMonth)
      .map((day) => ({
        name: `${day.day}日`,
        支出: byDay[day.date]?.expense ?? 0,
        收入: byDay[day.date]?.income ?? 0,
      }));

    const categoryMap = monthRecords.reduce<Record<string, number>>((acc, record) => {
      if (record.kind === 'expense') {
        acc[record.category] = (acc[record.category] ?? 0) + record.amount;
      }
      return acc;
    }, {});

    const groupedCategories = Object.entries(categoryMap).map(([name, value]) => ({ name, value }));
    return { daily, categories: groupedCategories };
  }, [byDay, days, monthRecords]);

  const selectedRecords = records
    .filter((record) => record.date === selectedDate)
    .sort((a, b) => b.id.localeCompare(a.id));

  const handleAuth = async () => {
    setLoading(true);
    setMessage('');
    try {
      const nextSession =
        authMode === 'signin'
          ? await authService.signIn(email.trim(), password)
          : await authService.signUp(email.trim(), password, displayName.trim() || email.trim().split('@')[0]);
      setSession(nextSession);
      await refreshData(nextSession, undefined);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '登录失败，请检查账号信息。');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await authService.signOut(session);
    setSession(null);
    setProfile(null);
    setProfiles([]);
    setRecords([]);
  };

  const changeMonth = (delta: number) => {
    const [year, month] = monthKey.split('-').map(Number);
    setMonthKey(toMonthKey(new Date(year, month - 1 + delta, 1)));
  };

  const openDate = (date: string) => {
    setSelectedDate(date);
    setDraft(createDraft(date, categories));
    setEditingId(null);
    setDialogOpen(true);
  };

  const editRecord = (record: LedgerRecord) => {
    setDraft({
      userId: record.userId,
      date: record.date,
      kind: record.kind,
      categoryId: record.categoryId,
      category: record.category,
      amount: record.amount,
      note: record.note,
    });
    setEditingId(record.id);
  };

  const saveDraft = async () => {
    if (!session || !draft.amount || draft.amount < 0 || !draft.categoryId) {
      return;
    }

    setLoading(true);
    setMessage('');
    const category = categories.find((item) => item.id === draft.categoryId);
    const payload = { ...draft, category: category?.name ?? draft.category };

    try {
      if (editingId) {
        await ledgerService.update(session, editingId, payload);
      } else {
        await ledgerService.create(session, payload);
      }
      await refreshData(session, activeUserId);
      setDraft(createDraft(selectedDate, categories));
      setEditingId(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存记录失败。');
    } finally {
      setLoading(false);
    }
  };

  const removeRecord = async (id: string) => {
    if (!session) {
      return;
    }

    setLoading(true);
    setMessage('');
    try {
      await ledgerService.remove(session, id);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除记录失败。');
    } finally {
      setLoading(false);
    }
  };

  const saveCategory = async () => {
    if (!session || !categoryDraft.name.trim()) {
      return;
    }

    setLoading(true);
    setMessage('');
    try {
      if (categoryDraft.id) {
        await categoryService.update(session, categoryDraft.id, categoryDraft);
      } else {
        await categoryService.create(session, categoryDraft);
      }
      await refreshData(session, activeUserId);
      setCategoryDraft({ id: '', name: '', iconKey: 'tag', color: colorOptions[0] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存分类失败。');
    } finally {
      setLoading(false);
    }
  };

  const removeCategory = async (category: Category) => {
    if (!session || category.isDefault) {
      setMessage('默认分类不能删除。');
      return;
    }
    if (records.some((record) => record.categoryId === category.id)) {
      setMessage('这个分类已经被账目使用，请先修改相关记录。');
      return;
    }

    setLoading(true);
    setMessage('');
    try {
      await categoryService.remove(session, category.id);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除分类失败。');
    } finally {
      setLoading(false);
    }
  };

  const importLegacyRecords = async () => {
    if (!session) {
      return;
    }

    const browserRecords = JSON.parse(localStorage.getItem('island-ledger-records') || '[]') as LedgerRecord[];
    const electronRecords = window.ledgerApi ? await window.ledgerApi.load() : [];
    const legacyRecords = uniqueLegacyRecords([...browserRecords, ...electronRecords]);
    if (legacyRecords.length === 0) {
      setLegacyImport({ available: false, count: 0, imported: true });
      return;
    }

    setLoading(true);
    setMessage('');
    try {
      await ledgerService.importLegacy(session, legacyRecords, categories);
      localStorage.setItem(IMPORT_MARKER, 'true');
      setLegacyImport({ available: false, count: legacyRecords.length, imported: true });
      await refreshData(session, activeUserId);
      setMessage(`已导入 ${legacyRecords.length} 条本机旧记录。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '导入旧数据失败。');
    } finally {
      setLoading(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <Cursor>
        <main className="app-shell auth-shell">
          <Card color="app-orange">
            <div className="setup-card">
              <AlertCircle size={36} />
              <h1>先连接 Supabase 小岛</h1>
              <p>创建 Supabase 项目后，把项目 URL 和 anon key 写入项目根目录的 .env.local。</p>
              <pre>{`VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key`}</pre>
              <p>然后运行 SQL 文件 supabase-schema.sql，再重启应用。</p>
            </div>
          </Card>
        </main>
      </Cursor>
    );
  }

  if (!session || !profile) {
    return (
      <Cursor>
        <main className="app-shell auth-shell">
          <Card color="app-teal">
            <div className="auth-card">
              <p className="eyebrow">Island Ledger Cloud</p>
              <h1>登录你的小岛账本</h1>
              <p>同一个账号在不同电脑登录，就会看到同一份云端数据。</p>
              <div className="auth-grid">
                {authMode === 'signup' && (
                  <Input
                    size="large"
                    value={displayName}
                    placeholder="昵称"
                    onChange={(event) => setDisplayName(event.target.value)}
                  />
                )}
                <Input size="large" value={email} placeholder="邮箱" onChange={(event) => setEmail(event.target.value)} />
                <Input
                  size="large"
                  type="password"
                  value={password}
                  placeholder="密码"
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              {message && <div className="notice error">{message}</div>}
              <div className="auth-actions">
                <Button type="primary" icon={<User size={18} />} loading={loading} onClick={handleAuth}>
                  {authMode === 'signin' ? '登录' : '注册'}
                </Button>
                <Button onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}>
                  {authMode === 'signin' ? '没有账号，去注册' : '已有账号，去登录'}
                </Button>
              </div>
            </div>
          </Card>
        </main>
      </Cursor>
    );
  }

  return (
    <Cursor>
      <main className="app-shell">
        <section className="topbar">
          <div>
            <p className="eyebrow">Island Ledger</p>
            <h1>小岛日常收支簿</h1>
          </div>
          <Time />
        </section>

        <section className="account-bar">
          <Card type="dashed">
            <div className="account-row">
              <span className="avatar-chip"><User size={18} /> {profile.displayName || profile.email}</span>
              <span className="avatar-chip">{isAdmin ? <Shield size={18} /> : <Users size={18} />} {isAdmin ? '管理员' : '普通用户'}</span>
              {isAdmin && (
                <Select options={userOptions} value={selectedUserId} onChange={(value) => setSelectedUserId(value)} />
              )}
              {legacyImport.available && (
                <Button icon={<RefreshCw size={18} />} loading={loading} onClick={importLegacyRecords}>
                  导入本机旧数据（{legacyImport.count}）
                </Button>
              )}
              <Button icon={<Settings size={18} />} onClick={() => setCategoryDialogOpen(true)}>分类管理</Button>
              <Button icon={<RefreshCw size={18} />} loading={loading} onClick={() => refreshData()}>同步</Button>
              <Button icon={<LogOut size={18} />} onClick={handleSignOut}>退出</Button>
            </div>
          </Card>
        </section>

        {message && <div className={`notice ${message.includes('失败') || message.includes('不能') ? 'error' : 'success'}`}>{message}</div>}

        <section className="summary-grid">
          <Card color="app-teal">
            <div className="summary-card">
              <WalletCards size={28} />
              <span>本月收入</span>
              <strong>{formatCurrency(totals.income)}</strong>
            </div>
          </Card>
          <Card color="app-orange">
            <div className="summary-card">
              <Coins size={28} />
              <span>本月支出</span>
              <strong>{formatCurrency(totals.expense)}</strong>
            </div>
          </Card>
          <Card color={totals.balance >= 0 ? 'app-green' : 'app-red'}>
            <div className="summary-card">
              <CalendarDays size={28} />
              <span>本月结余</span>
              <strong>{formatCurrency(totals.balance)}</strong>
            </div>
          </Card>
        </section>

        <Tabs
          items={[
            {
              key: 'calendar',
              label: (
                <span className="tab-label">
                  <LayoutGrid size={18} /> 日历一览
                </span>
              ),
              children: (
                <section className="panel">
                  <div className="month-toolbar">
                    <Button icon={<ChevronLeft size={18} />} onClick={() => changeMonth(-1)} />
                    <h2>{monthKey}</h2>
                    <Button icon={<ChevronRight size={18} />} onClick={() => changeMonth(1)} />
                    <Button type="primary" icon={<Plus size={18} />} onClick={() => openDate(todayKey)}>
                      记一笔
                    </Button>
                  </div>

                  <div className="weekday-grid">
                    {['日', '一', '二', '三', '四', '五', '六'].map((day) => (
                      <span key={day}>{day}</span>
                    ))}
                  </div>
                  <div className="calendar-grid">
                    {days.map((day) => {
                      const total = byDay[day.date];
                      return (
                        <button
                          className={`day-cell ${day.inMonth ? '' : 'muted'} ${day.date === todayKey ? 'today' : ''}`}
                          key={day.date}
                          type="button"
                          onClick={() => openDate(day.date)}
                        >
                          <span className="day-number">{day.day}</span>
                          {total ? (
                            <span className="day-summary">
                              {total.expense > 0 && <em className="expense">-{formatCurrency(total.expense)}</em>}
                              {total.income > 0 && <em className="income">+{formatCurrency(total.income)}</em>}
                              <small>{total.count} 笔</small>
                            </span>
                          ) : (
                            <span className="empty-day">点开记录</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ),
            },
            {
              key: 'data',
              label: (
                <span className="tab-label">
                  <ListChecks size={18} /> 数据视图
                </span>
              ),
              children: (
                <section className="panel data-panel">
                  <Card type="dashed">
                    <div className="chart-block">
                      <h2>每日收支</h2>
                      <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={chartData.daily}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#d8c8a7" />
                          <XAxis dataKey="name" interval={2} />
                          <YAxis />
                          <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                          <Legend />
                          <Bar dataKey="支出" fill="#e59266" radius={[8, 8, 0, 0]} />
                          <Bar dataKey="收入" fill="#82d5bb" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                  <Card type="dashed">
                    <div className="chart-block">
                      <h2>支出分类</h2>
                      {chartData.categories.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                          <PieChart>
                            <Pie data={chartData.categories} dataKey="value" nameKey="name" innerRadius={54} outerRadius={92} paddingAngle={3}>
                              {chartData.categories.map((entry, index) => (
                                <Cell key={entry.name} fill={pieColors[index % pieColors.length]} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="empty-chart">本月还没有支出记录</div>
                      )}
                    </div>
                  </Card>
                  <Card type="dashed">
                    <div className="record-table">
                      <h2>流水列表</h2>
                      {monthRecords.length > 0 ? (
                        monthRecords.map((record) => (
                          <button className="table-row" key={record.id} type="button" onClick={() => openDate(record.date)}>
                            <span>{record.date}</span>
                            <span>{record.category}</span>
                            <span>{record.note || '日常记录'}</span>
                            <strong className={record.kind}>{record.kind === 'income' ? '+' : '-'}{formatCurrency(record.amount)}</strong>
                          </button>
                        ))
                      ) : (
                        <div className="empty-chart">这个月还是一片空白</div>
                      )}
                    </div>
                  </Card>
                </section>
              ),
            },
          ]}
          defaultActiveKey="calendar"
        />

        <Footer type="tree" />

        <Modal
          open={dialogOpen}
          title={`${selectedDate} 的小账本`}
          width={780}
          onClose={() => setDialogOpen(false)}
          footer={<Button onClick={() => setDialogOpen(false)}>关闭</Button>}
          typewriter={false}
        >
          <div className="modal-layout">
            <div className="record-form">
              <div className="form-row">
                <label>类型</label>
                <Select
                  options={kindOptions}
                  value={draft.kind}
                  onChange={(kind) => setDraft((current) => ({ ...current, kind: kind as RecordKind }))}
                />
              </div>
              <div className="form-row">
                <label>分类</label>
                <Select
                  options={categoryOptions}
                  value={draft.categoryId ?? ''}
                  onChange={(categoryId) => {
                    const category = categories.find((item) => item.id === categoryId);
                    setDraft((current) => ({ ...current, categoryId, category: category?.name ?? current.category }));
                  }}
                />
              </div>
              <div className="form-row">
                <label>金额</label>
                <Input
                  size="large"
                  type="number"
                  min="0"
                  value={draft.amount || ''}
                  prefix="¥"
                  onChange={(event) => setDraft((current) => ({ ...current, amount: Number(event.target.value) }))}
                />
              </div>
              <div className="form-row">
                <label>备注</label>
                <Input
                  size="large"
                  value={draft.note}
                  allowClear
                  placeholder="例如：午饭、地铁、奶茶"
                  onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
                  onClear={() => setDraft((current) => ({ ...current, note: '' }))}
                />
              </div>
              <div className="form-actions">
                <Button type="primary" icon={editingId ? <Edit3 size={18} /> : <Plus size={18} />} loading={loading} onClick={saveDraft}>
                  {editingId ? '保存修改' : '添加记录'}
                </Button>
                {editingId && (
                  <Button onClick={() => {
                    setDraft(createDraft(selectedDate, categories));
                    setEditingId(null);
                  }}>
                    取消编辑
                  </Button>
                )}
              </div>
            </div>

            <Divider type="line-teal" />

            <div className="record-list">
              {selectedRecords.length > 0 ? (
                selectedRecords.map((record) => (
                  <Card key={record.id} color={record.kind === 'income' ? 'app-teal' : 'default'}>
                    <div className="record-item">
                      <div>
                        <span className="record-kind">{record.kind === 'income' ? '收入' : '支出'} · {record.category}</span>
                        <strong className={record.kind}>{record.kind === 'income' ? '+' : '-'}{formatCurrency(record.amount)}</strong>
                        <p>{record.note || '没有备注'}</p>
                      </div>
                      <div className="record-actions">
                        <Button icon={<Edit3 size={16} />} onClick={() => editRecord(record)} />
                        <Button danger icon={<Trash2 size={16} />} loading={loading} onClick={() => removeRecord(record.id)} />
                      </div>
                    </div>
                  </Card>
                ))
              ) : (
                <div className="empty-chart">这一天还没有记录，来添一笔吧</div>
              )}
            </div>
          </div>
        </Modal>

        <Modal
          open={categoryDialogOpen}
          title="分类标签管理"
          width={760}
          onClose={() => setCategoryDialogOpen(false)}
          footer={<Button onClick={() => setCategoryDialogOpen(false)}>关闭</Button>}
          typewriter={false}
        >
          <div className="category-manager">
            <div className="category-form">
              <Input
                size="large"
                value={categoryDraft.name}
                placeholder="分类名称，例如：甜品"
                onChange={(event) => setCategoryDraft((current) => ({ ...current, name: event.target.value }))}
              />
              <Select
                options={iconOptions}
                value={categoryDraft.iconKey}
                onChange={(iconKey) => setCategoryDraft((current) => ({ ...current, iconKey }))}
              />
              <div className="swatch-row">
                {colorOptions.map((color) => (
                  <button
                    className={`color-swatch ${categoryDraft.color === color ? 'selected' : ''}`}
                    key={color}
                    type="button"
                    style={{ backgroundColor: color }}
                    onClick={() => setCategoryDraft((current) => ({ ...current, color }))}
                    aria-label={color}
                  />
                ))}
              </div>
              <Button type="primary" icon={<Plus size={18} />} loading={loading} onClick={saveCategory}>
                {categoryDraft.id ? '保存分类' : '新增分类'}
              </Button>
            </div>
            <div className="category-list">
              {categories.map((category) => (
                <Card key={category.id} color={category.isDefault ? 'default' : 'app-teal'}>
                  <div className="category-item">
                    <span className="category-badge" style={{ backgroundColor: category.color }}>
                      {categoryIcon(category)}
                    </span>
                    <strong>{category.name}</strong>
                    <small>{category.isDefault ? '默认分类' : '自定义'}</small>
                    {!category.isDefault && (
                      <div className="record-actions">
                        <Button icon={<Edit3 size={16} />} onClick={() => setCategoryDraft({
                          id: category.id,
                          name: category.name,
                          iconKey: category.iconKey,
                          color: category.color,
                        })} />
                        <Button danger icon={<Trash2 size={16} />} onClick={() => removeCategory(category)} />
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </Modal>
      </main>
    </Cursor>
  );
}

export default App;
