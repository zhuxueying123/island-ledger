import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Cursor, Divider, Footer, Input, Loading, Modal, Select, Table, Tabs, Time, Title, Icon } from 'animal-island-ui';
import type { TableColumn } from 'animal-island-ui';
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
  PiggyBank,
  Plus,
  RefreshCw,
  Search,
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
import { AnalysisDashboard } from './components/AnalysisDashboard';
import { BudgetModal } from './components/BudgetModal';
import { DayJournalModal } from './components/DayJournalModal';
import { IslandPagination } from './components/IslandPagination';
import { SavingsGoalModal } from './components/SavingsGoalModal';
import { getChinaHoliday } from './data/chinaHolidays';
import {
  anniversaryService,
  authService,
  budgetService,
  categoryService,
  categoryTagService,
  diaryImageService,
  diaryService,
  isSupabaseConfigured,
  ledgerService,
  profileService,
  savingsGoalService,
  savingsService,
  todoService,
} from './lib/supabaseClient';
import type {
  Anniversary,
  AuthSession,
  Budget,
  Category,
  CategoryTag,
  DiaryEntry,
  DiaryImage,
  DraftAnniversary,
  DraftDiaryEntry,
  DraftRecord,
  DraftTodoItem,
  DraftSavingsAccount,
  LedgerRecord,
  Profile,
  RecordKind,
  SavingsAccount,
  SavingsGoal,
  SavingType,
  TodoItem,
} from './types';

type RangePreset = 'salary' | 'previous-salary' | 'month' | 'last30' | 'custom';
type LedgerFilters = {
  kind: 'all' | RecordKind;
  categoryId: string;
  categoryTagId: string;
  keyword: string;
  minAmount: string;
  maxAmount: string;
  sort: 'newest' | 'oldest' | 'amount-desc';
};

const DEFAULT_CATEGORY_NAMES = [
  '\u9910\u996e',
  '\u996e\u6599',
  '\u4ea4\u901a',
  '\u8d2d\u7269',
  '\u623f\u79df',
  '\u5a31\u4e50',
  '\u5b66\u4e60',
  '\u533b\u7597',
  '\u5de5\u8d44',
  '\u526f\u4e1a',
  'IT',
  '\u8f66\u8d37',
  '\u5176\u4ed6',
];
const kindOptions = [
  { key: 'expense', label: '支出' },
  { key: 'income', label: '收入' },
];
const filterKindOptions = [
  { key: 'all', label: '全部' },
  ...kindOptions,
];
const rangeOptions = [
  { key: 'salary', label: '本工资周期' },
  { key: 'previous-salary', label: '上个工资周期' },
  { key: 'month', label: '本月' },
  { key: 'last30', label: '近 30 天' },
  { key: 'custom', label: '自定义' },
];
const sortOptions = [
  { key: 'newest', label: '最新优先' },
  { key: 'oldest', label: '最旧优先' },
  { key: 'amount-desc', label: '金额高到低' },
];
const savingTypeOptions = [
  { key: 'liquid', label: '流动存款' },
  { key: 'fixed', label: '固定存款' },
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
const PAGE_SIZE = 10;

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
  iconKey: name === '\u9910\u996e' ? 'utensils' : name === '\u996e\u6599' ? 'coffee' : name === '\u4ea4\u901a' ? 'bus' : name === '\u8d2d\u7269' ? 'shopping-bag' : name === '\u623f\u79df' ? 'home' : name === '\u5a31\u4e50' ? 'gamepad' : name === '\u5b66\u4e60' ? 'book-open' : name === '\u533b\u7597' ? 'heart-pulse' : name === '\u5de5\u8d44' ? 'wallet' : name === '\u526f\u4e1a' ? 'briefcase' : 'tag',
  color: colorOptions[index % colorOptions.length],
  isDefault: true,
}));

function getCategoryByName(categories: Category[], name: string) {
  return categories.find((category) => category.name === name) ?? categories.find((category) => category.name === '\u5176\u4ed6') ?? categories[0];
}

const createDraft = (date: string, categories: Category[]): DraftRecord => {
  const category = getCategoryByName(categories, '\u9910\u996e');
  return {
    date,
    kind: 'expense',
    categoryId: category?.id,
    category: category?.name ?? '\u9910\u996e',
    categoryTagId: undefined,
    categoryTag: undefined,
    amount: 0,
    note: '',
  };
};

const createSavingsDraft = (): DraftSavingsAccount => ({
  name: '',
  type: 'liquid',
  amount: 0,
  note: '',
});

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

function previousWorkday(date: Date) {
  const result = new Date(date);
  while (result.getDay() === 0 || result.getDay() === 6) {
    result.setDate(result.getDate() - 1);
  }
  return result;
}

function getPayday(year: number, monthIndex: number) {
  return previousWorkday(new Date(year, monthIndex, 25));
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function getSalaryRange(reference: Date, offset = 0) {
  const base = new Date(reference);
  base.setMonth(base.getMonth() + offset);
  const currentPayday = getPayday(base.getFullYear(), base.getMonth());
  const startsThisCycle = base >= currentPayday;
  const start = startsThisCycle ? currentPayday : getPayday(base.getFullYear(), base.getMonth() - 1);
  const nextStart = startsThisCycle ? getPayday(base.getFullYear(), base.getMonth() + 1) : currentPayday;
  return { start: toDateKey(start), end: toDateKey(addDays(nextStart, -1)) };
}

function getRangeForPreset(preset: RangePreset) {
  const now = new Date();
  if (preset === 'salary') {
    return getSalaryRange(now);
  }
  if (preset === 'previous-salary') {
    const current = getSalaryRange(now);
    return getSalaryRange(addDays(new Date(current.start), -1));
  }
  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { start: toDateKey(start), end: toDateKey(end) };
  }
  if (preset === 'last30') {
    return { start: toDateKey(addDays(now, -29)), end: toDateKey(now) };
  }
  return getSalaryRange(now);
}

function categoryIcon(category: { iconKey: string }, size = 18) {
  const Icon = iconMap[category.iconKey as keyof typeof iconMap] ?? Tag;
  return <Icon size={size} />;
}

function pieTooltipContent({ active, payload }: { active?: boolean; payload?: Array<{ name?: string; value?: number; color?: string }> }) {
  if (!active || !payload?.length) {
    return null;
  }

  const item = payload[0];
  return (
    <div className="animal-chart-tooltip default">
      <strong>{item.name}</strong>
      <span>{formatCurrency(Number(item.value))}</span>
    </div>
  );
}

function App() {
  const initialRange = useMemo(() => getRangeForPreset('salary'), []);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('self');
  const [categories, setCategories] = useState<Category[]>(localFallbackCategories);
  const [categoryTags, setCategoryTags] = useState<CategoryTag[]>([]);
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [savingsAccounts, setSavingsAccounts] = useState<SavingsAccount[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [anniversaries, setAnniversaries] = useState<Anniversary[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [diaryImages, setDiaryImages] = useState<DiaryImage[]>([]);
  const [activeTab, setActiveTab] = useState('calendar');
  const [monthKey, setMonthKey] = useState(toMonthKey(new Date()));
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [budgetDialogOpen, setBudgetDialogOpen] = useState(false);
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [draft, setDraft] = useState<DraftRecord>(createDraft(todayKey, localFallbackCategories));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState({ id: '', name: '', iconKey: 'tag', color: colorOptions[0] });
  const [selectedCategoryForTags, setSelectedCategoryForTags] = useState('');
  const [categoryTagDraft, setCategoryTagDraft] = useState({ id: '', categoryId: '', name: '', iconKey: 'tag', color: colorOptions[0] });
  const [savingsDraft, setSavingsDraft] = useState<DraftSavingsAccount>(createSavingsDraft());
  const [editingSavingsId, setEditingSavingsId] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('正在同步小岛账本...');
  const [message, setMessage] = useState('');
  const [authErrorShake, setAuthErrorShake] = useState(false);
  const [rangePreset, setRangePreset] = useState<RangePreset>('salary');
  const [dateRange, setDateRange] = useState(initialRange);
  const [filters, setFilters] = useState<LedgerFilters>({
    kind: 'all',
    categoryId: 'all',
    categoryTagId: 'all',
    keyword: '',
    minAmount: '',
    maxAmount: '',
    sort: 'newest',
  });
  const [ledgerPage, setLedgerPage] = useState(1);

  const isAdmin = profile?.role === 'admin';
  const activeUserId = isAdmin && selectedUserId !== 'self' && selectedUserId !== 'all' ? selectedUserId : undefined;

  const refreshData = async (authSession = session, targetUserId = activeUserId) => {
    if (!authSession) {
      return;
    }

    setLoadingText('正在同步小岛账本...');
    setLoading(true);
    setMessage('');
    try {
      const nextProfile = await profileService.getCurrent(authSession);
      const nextCategories = await categoryService.list(authSession);
      const nextProfiles = nextProfile.role === 'admin' ? await profileService.listAll(authSession) : [];
      let nextCategoryTags: CategoryTag[] = [];
      try {
        nextCategoryTags = await categoryTagService.list(authSession);
      } catch {
        nextCategoryTags = [];
      }
      const nextRecords = await ledgerService.list(authSession, nextCategories, nextCategoryTags, targetUserId);
      setProfile(nextProfile);
      setCategories(nextCategories.length > 0 ? nextCategories : localFallbackCategories);
      setCategoryTags(nextCategoryTags);
      setProfiles(nextProfiles);
      setRecords(nextRecords);

      try {
        const nextSavings = await savingsService.list(authSession, targetUserId);
        setSavingsAccounts(nextSavings);
      } catch {
        setSavingsAccounts([]);
      }

      try {
        const nextBudgets = await budgetService.list(authSession, targetUserId);
        setBudgets(nextBudgets);
      } catch {
        setBudgets([]);
      }

      try {
        const nextSavingsGoals = await savingsGoalService.list(authSession, targetUserId);
        setSavingsGoals(nextSavingsGoals);
      } catch {
        setSavingsGoals([]);
      }

      try {
        const nextAnniversaries = await anniversaryService.list(authSession, targetUserId);
        setAnniversaries(nextAnniversaries);
      } catch {
        setAnniversaries([]);
      }

      try {
        const nextTodos = await todoService.list(authSession, targetUserId);
        setTodos(nextTodos);
      } catch {
        setTodos([]);
      }

      try {
        const nextDiaryEntries = await diaryService.list(authSession, targetUserId);
        setDiaryEntries(nextDiaryEntries);
      } catch {
        setDiaryEntries([]);
      }

      try {
        const nextDiaryImages = await diaryImageService.list(authSession, targetUserId);
        setDiaryImages(nextDiaryImages);
      } catch {
        setDiaryImages([]);
      }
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
    if (!session || !isAdmin) {
      return;
    }
    void refreshData(session, activeUserId);
  }, [selectedUserId]);

  useEffect(() => {
    setLedgerPage(1);
  }, [dateRange.start, dateRange.end, filters.kind, filters.categoryId, filters.categoryTagId, filters.keyword, filters.minAmount, filters.maxAmount, filters.sort]);

  useEffect(() => {
    if (categories.length === 0) {
      setSelectedCategoryForTags('');
      return;
    }
    if (!selectedCategoryForTags || !categories.some((category) => category.id === selectedCategoryForTags)) {
      const shopping = categories.find((category) => category.name === '\u8d2d\u7269');
      setSelectedCategoryForTags(shopping?.id ?? categories[0].id);
    }
  }, [categories, selectedCategoryForTags]);

  useEffect(() => {
    if (!selectedCategoryForTags || categoryTagDraft.id) {
      return;
    }
    setCategoryTagDraft((current) => (
      current.categoryId === selectedCategoryForTags ? current : { ...current, categoryId: selectedCategoryForTags }
    ));
  }, [selectedCategoryForTags, categoryTagDraft.id]);

  const monthRecords = useMemo(() => records.filter((record) => record.date.startsWith(monthKey)), [records, monthKey]);
  const days = useMemo(() => getMonthDays(monthKey), [monthKey]);
  const categoryOptions = categories.map((category) => ({ key: category.id, label: category.name }));
  const currentCategoryTags = categoryTags.filter((tag) => tag.categoryId === draft.categoryId);
  const categoryTagOptions = currentCategoryTags.map((tag) => ({ key: tag.id, label: tag.name }));
  const filteredTagPool = filters.categoryId === 'all' ? categoryTags : categoryTags.filter((tag) => tag.categoryId === filters.categoryId);
  const filterCategoryTagOptions = [{ key: 'all', label: '全部子标签' }, ...filteredTagPool.map((tag) => ({ key: tag.id, label: tag.name }))];
  const selectedTagCategory = selectedCategoryForTags || categories[0]?.id || '';
  const selectedCategoryTags = categoryTags.filter((tag) => tag.categoryId === selectedTagCategory);
  const filterCategoryOptions = [{ key: 'all', label: '全部分类' }, ...categoryOptions];
  const userOptions = [
    { key: 'self', label: '我的账本' },
    { key: 'all', label: '全部用户' },
    ...profiles.map((item) => ({ key: item.id, label: item.displayName || item.email })),
  ];

  const periodRecords = useMemo(() => {
    return records.filter((record) => record.date >= dateRange.start && record.date <= dateRange.end);
  }, [records, dateRange]);

  const previousSalaryRange = useMemo(() => getRangeForPreset('previous-salary'), []);
  const previousPeriodRecords = useMemo(() => {
    return records.filter((record) => record.date >= previousSalaryRange.start && record.date <= previousSalaryRange.end);
  }, [records, previousSalaryRange]);

  const filteredLedgerRecords = useMemo(() => {
    const minAmount = filters.minAmount ? Number(filters.minAmount) : null;
    const maxAmount = filters.maxAmount ? Number(filters.maxAmount) : null;
    const keyword = filters.keyword.trim().toLowerCase();
    const filtered = periodRecords.filter((record) => {
      if (filters.kind !== 'all' && record.kind !== filters.kind) {
        return false;
      }
      if (filters.categoryId !== 'all' && record.categoryId !== filters.categoryId) {
        return false;
      }
      if (filters.categoryTagId !== 'all' && record.categoryTagId !== filters.categoryTagId) {
        return false;
      }
      if (minAmount !== null && record.amount < minAmount) {
        return false;
      }
      if (maxAmount !== null && record.amount > maxAmount) {
        return false;
      }
      if (keyword && !`${record.category} ${record.categoryTag ?? ''} ${record.note} ${record.date}`.toLowerCase().includes(keyword)) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (filters.sort === 'amount-desc') {
        return b.amount - a.amount;
      }
      if (filters.sort === 'oldest') {
        return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
      }
      return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
    });
  }, [filters, periodRecords]);

  const ledgerPageCount = Math.max(1, Math.ceil(filteredLedgerRecords.length / PAGE_SIZE));
  const pagedLedgerRecords = filteredLedgerRecords.slice((ledgerPage - 1) * PAGE_SIZE, ledgerPage * PAGE_SIZE);
  const ledgerColumns = useMemo<TableColumn[]>(() => [
    {
      title: '日期',
      dataIndex: 'date',
      width: 124,
    },
    {
      title: '分类',
      dataIndex: 'category',
      width: 120,
      render: (value, row) => {
        const record = row as unknown as LedgerRecord;
        return <span className="table-cell-ellipsis">{record.categoryTag ? `${String(value ?? '')} \u00b7 ${record.categoryTag}` : String(value ?? '')}</span>;
      },
    },
    {
      title: '备注',
      dataIndex: 'note',
      render: (value) => <span className="table-cell-ellipsis">{value ? String(value) : '日常记录'}</span>,
    },
    {
      title: '金额',
      dataIndex: 'amount',
      width: 154,
      align: 'right',
      render: (_value, row) => {
        const record = row as unknown as LedgerRecord;
        return (
          <strong className={`table-amount ${record.kind}`}>
            {record.kind === 'income' ? '+' : '-'}{formatCurrency(record.amount)}
          </strong>
        );
      },
    },
  ], []);

  const totals = useMemo(() => {
    const income = periodRecords.filter((record) => record.kind === 'income').reduce((sum, record) => sum + record.amount, 0);
    const expense = periodRecords.filter((record) => record.kind === 'expense').reduce((sum, record) => sum + record.amount, 0);
    return { income, expense, balance: income - expense };
  }, [periodRecords]);

  const byDay = useMemo(() => {
    return monthRecords.reduce<Record<string, { income: number; expense: number; count: number }>>((acc, record) => {
      acc[record.date] ??= { income: 0, expense: 0, count: 0 };
      acc[record.date][record.kind] += record.amount;
      acc[record.date].count += 1;
      return acc;
    }, {});
  }, [monthRecords]);

  const chartData = useMemo(() => {
    const start = new Date(dateRange.start);
    const end = new Date(dateRange.end);
    const daily: Array<{ name: string; 支出: number; 收入: number }> = [];
    for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
      const key = toDateKey(cursor);
      const dayRecords = periodRecords.filter((record) => record.date === key);
      daily.push({
        name: `${cursor.getMonth() + 1}/${cursor.getDate()}`,
        支出: dayRecords.filter((record) => record.kind === 'expense').reduce((sum, record) => sum + record.amount, 0),
        收入: dayRecords.filter((record) => record.kind === 'income').reduce((sum, record) => sum + record.amount, 0),
      });
    }

    const categoryMap = periodRecords.reduce<Record<string, number>>((acc, record) => {
      if (record.kind === 'expense') {
        acc[record.category] = (acc[record.category] ?? 0) + record.amount;
      }
      return acc;
    }, {});

    const groupedCategories = Object.entries(categoryMap).map(([name, value]) => ({ name, value }));
    return { daily, categories: groupedCategories };
  }, [dateRange, periodRecords]);

  const selectedRecords = records
    .filter((record) => record.date === selectedDate && (!selectedRecordId || record.id === selectedRecordId))
    .sort((a, b) => b.id.localeCompare(a.id));
  const selectedDateRecords = records
    .filter((record) => record.date === selectedDate)
    .sort((a, b) => b.id.localeCompare(a.id));
  const selectedDiaryEntry = diaryEntries.find((entry) => entry.date === selectedDate);
  const selectedDiaryImages = diaryImages.filter((image) => image.date === selectedDate);

  const calendarBadges = useMemo(() => {
    return days.reduce<Record<string, { anniversaries: Anniversary[]; todos: TodoItem[]; hasDiary: boolean }>>((acc, day) => {
      const dayMonth = day.date.slice(5);
      acc[day.date] = {
        anniversaries: anniversaries.filter((item) => item.repeatRule === 'yearly' ? item.date.slice(5) === dayMonth : item.date === day.date),
        todos: todos.filter((item) => item.date === day.date && !item.done),
        hasDiary: diaryEntries.some((entry) => entry.date === day.date && (entry.content || entry.summary)),
      };
      return acc;
    }, {});
  }, [anniversaries, diaryEntries, days, todos]);

  const savingsTotals = useMemo(() => {
    const fixed = savingsAccounts.filter((account) => account.type === 'fixed').reduce((sum, account) => sum + account.amount, 0);
    const liquid = savingsAccounts.filter((account) => account.type === 'liquid').reduce((sum, account) => sum + account.amount, 0);
    return { fixed, liquid, total: fixed + liquid };
  }, [savingsAccounts]);

  const handleRangePreset = (preset: string) => {
    const nextPreset = preset as RangePreset;
    setRangePreset(nextPreset);
    if (nextPreset !== 'custom') {
      setDateRange(getRangeForPreset(nextPreset));
    }
  };

  const handleAuth = async () => {
    setLoadingText(authMode === 'signin' ? '正在登岛...' : '正在建造你的账本小屋...');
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
      setAuthErrorShake(true);
      window.setTimeout(() => setAuthErrorShake(false), 420);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await authService.signOut(session);
    setSession(null);
    setProfile(null);
    setProfiles([]);
    setCategoryTags([]);
    setRecords([]);
    setSavingsAccounts([]);
    setBudgets([]);
    setSavingsGoals([]);
    setAnniversaries([]);
    setTodos([]);
    setDiaryEntries([]);
    setDiaryImages([]);
  };

  const changeMonth = (delta: number) => {
    const [year, month] = monthKey.split('-').map(Number);
    setMonthKey(toMonthKey(new Date(year, month - 1 + delta, 1)));
  };

  const openDate = (date: string) => {
    setSelectedDate(date);
    setSelectedRecordId(null);
    setDraft(createDraft(date, categories));
    setEditingId(null);
    setDialogOpen(true);
  };

  const openRecord = (record: LedgerRecord) => {
    setSelectedDate(record.date);
    setSelectedRecordId(record.id);
    editRecord(record);
    setDialogOpen(true);
  };

  const editRecord = (record: LedgerRecord) => {
    setDraft({
      userId: record.userId,
      date: record.date,
      kind: record.kind,
      categoryId: record.categoryId,
      category: record.category,
      categoryTagId: record.categoryTagId,
      categoryTag: record.categoryTag,
      amount: record.amount,
      note: record.note,
    });
    setEditingId(record.id);
  };

  const saveDraft = async () => {
    if (!session || !draft.amount || draft.amount < 0 || !draft.categoryId) {
      return;
    }

    setLoadingText('正在保存这一笔...');
    setLoading(true);
    setMessage('');
    const category = categories.find((item) => item.id === draft.categoryId);
    const categoryTag = categoryTags.find((item) => item.id === draft.categoryTagId && item.categoryId === draft.categoryId);
    const payload = { ...draft, category: category?.name ?? draft.category, categoryTagId: categoryTag?.id, categoryTag: categoryTag?.name };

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

    setLoadingText('正在删除记录...');
    setLoading(true);
    setMessage('');
    try {
      await ledgerService.remove(session, id);
      await refreshData(session, activeUserId);
      if (selectedRecordId === id) {
        setSelectedRecordId(null);
        setDraft(createDraft(selectedDate, categories));
        setEditingId(null);
      }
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

    setLoadingText('正在保存分类...');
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

    setLoadingText('正在删除分类...');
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

  const saveCategoryTag = async () => {
    const categoryId = selectedTagCategory || categoryTagDraft.categoryId;
    if (!session || !categoryId || !categoryTagDraft.name.trim()) {
      return;
    }

    setLoadingText('正在保存子标签...');
    setLoading(true);
    setMessage('');
    try {
      const payload = { ...categoryTagDraft, categoryId };
      if (categoryTagDraft.id) {
        await categoryTagService.update(session, categoryTagDraft.id, payload);
      } else {
        await categoryTagService.create(session, payload);
      }
      await refreshData(session, activeUserId);
      setCategoryTagDraft({ id: '', categoryId, name: '', iconKey: 'tag', color: colorOptions[0] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存子标签失败。');
    } finally {
      setLoading(false);
    }
  };

  const removeCategoryTag = async (tag: CategoryTag) => {
    if (!session || tag.isDefault) {
      setMessage('默认子标签不能删除。');
      return;
    }
    if (records.some((record) => record.categoryTagId === tag.id)) {
      setMessage('这个子标签已经被账目使用，请先修改相关记录。');
      return;
    }

    setLoadingText('正在删除子标签...');
    setLoading(true);
    setMessage('');
    try {
      await categoryTagService.remove(session, tag.id);
      await refreshData(session, activeUserId);
      if (categoryTagDraft.id === tag.id) {
        setCategoryTagDraft({ id: '', categoryId: tag.categoryId, name: '', iconKey: 'tag', color: colorOptions[0] });
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除子标签失败。');
    } finally {
      setLoading(false);
    }
  };

  const editSavings = (account: SavingsAccount) => {
    setSavingsDraft({
      userId: account.userId,
      name: account.name,
      type: account.type,
      amount: account.amount,
      note: account.note,
    });
    setEditingSavingsId(account.id);
  };

  const saveSavings = async () => {
    if (!session || !savingsDraft.name.trim() || savingsDraft.amount < 0) {
      return;
    }

    setLoadingText('正在保存存款项目...');
    setLoading(true);
    setMessage('');
    try {
      if (editingSavingsId) {
        await savingsService.update(session, editingSavingsId, savingsDraft);
      } else {
        await savingsService.create(session, savingsDraft);
      }
      await refreshData(session, activeUserId);
      setSavingsDraft(createSavingsDraft());
      setEditingSavingsId(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存存款项目失败，请确认已经运行新版 supabase-schema.sql。');
    } finally {
      setLoading(false);
    }
  };

  const removeSavings = async (id: string) => {
    if (!session) {
      return;
    }

    setLoadingText('正在删除存款项目...');
    setLoading(true);
    setMessage('');
    try {
      await savingsService.remove(session, id);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除存款项目失败。');
    } finally {
      setLoading(false);
    }
  };

  const saveBudget = async (budget: Omit<Budget, 'id'>, id?: string) => {
    if (!session || budget.amount < 0) {
      return;
    }

    setLoadingText('正在保存预算...');
    setLoading(true);
    setMessage('');
    try {
      if (id) {
        await budgetService.update(session, id, budget);
      } else {
        await budgetService.create(session, budget);
      }
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存预算失败，请确认已运行 supabase-analysis-migration.sql。');
    } finally {
      setLoading(false);
    }
  };

  const removeBudget = async (id: string) => {
    if (!session) {
      return;
    }

    setLoadingText('正在删除预算...');
    setLoading(true);
    setMessage('');
    try {
      await budgetService.remove(session, id);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除预算失败。');
    } finally {
      setLoading(false);
    }
  };

  const saveSavingsGoal = async (goal: Omit<SavingsGoal, 'id'>, id?: string) => {
    if (!session || !goal.name.trim() || goal.targetAmount < 0 || goal.currentAmount < 0) {
      return;
    }

    setLoadingText('正在保存存款目标...');
    setLoading(true);
    setMessage('');
    try {
      if (id) {
        await savingsGoalService.update(session, id, goal);
      } else {
        await savingsGoalService.create(session, goal);
      }
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存存款目标失败，请确认已运行 supabase-analysis-migration.sql。');
    } finally {
      setLoading(false);
    }
  };

  const removeSavingsGoal = async (id: string) => {
    if (!session) {
      return;
    }

    setLoadingText('正在删除存款目标...');
    setLoading(true);
    setMessage('');
    try {
      await savingsGoalService.remove(session, id);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除存款目标失败。');
    } finally {
      setLoading(false);
    }
  };

  const saveDiaryEntry = async (entry: DraftDiaryEntry, id?: string) => {
    if (!session) {
      return undefined;
    }

    setLoadingText('正在保存小岛日记...');
    setLoading(true);
    setMessage('');
    try {
      const saved = await diaryService.save(session, entry, id);
      await refreshData(session, activeUserId);
      return saved;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存日记失败，请确认已运行 supabase-calendar-migration.sql。');
      return undefined;
    } finally {
      setLoading(false);
    }
  };

  const uploadDiaryImage = async (file: File, diaryEntryId?: string) => {
    if (!session) {
      return;
    }

    setLoadingText('正在上传日记图片...');
    setLoading(true);
    setMessage('');
    try {
      let entryId = diaryEntryId ?? selectedDiaryEntry?.id;
      if (!entryId) {
        const saved = await diaryService.save(session, {
          date: selectedDate,
          mood: 'happy',
          weather: 'sunny',
          summary: '',
          content: '',
        });
        entryId = saved.id;
      }
      await diaryImageService.upload(session, selectedDate, file, entryId);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '上传图片失败，请确认 Supabase Storage 已创建 diary-images bucket。');
    } finally {
      setLoading(false);
    }
  };

  const removeDiaryImage = async (image: DiaryImage) => {
    if (!session) {
      return;
    }

    setLoadingText('正在删除日记图片...');
    setLoading(true);
    setMessage('');
    try {
      await diaryImageService.remove(session, image);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除日记图片失败。');
    } finally {
      setLoading(false);
    }
  };

  const saveAnniversary = async (item: DraftAnniversary, id?: string) => {
    if (!session || !item.title.trim()) {
      return;
    }

    setLoadingText('正在保存纪念日...');
    setLoading(true);
    setMessage('');
    try {
      if (id) {
        await anniversaryService.update(session, id, item);
      } else {
        await anniversaryService.create(session, item);
      }
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存纪念日失败，请确认已运行 supabase-calendar-migration.sql。');
    } finally {
      setLoading(false);
    }
  };

  const removeAnniversary = async (id: string) => {
    if (!session) {
      return;
    }

    setLoadingText('正在删除纪念日...');
    setLoading(true);
    setMessage('');
    try {
      await anniversaryService.remove(session, id);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除纪念日失败。');
    } finally {
      setLoading(false);
    }
  };

  const saveTodo = async (item: DraftTodoItem, id?: string) => {
    if (!session || !item.title.trim()) {
      return;
    }

    setLoadingText('正在保存待办...');
    setLoading(true);
    setMessage('');
    try {
      if (id) {
        await todoService.update(session, id, item);
      } else {
        await todoService.create(session, item);
      }
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存待办失败，请确认已运行 supabase-calendar-migration.sql。');
    } finally {
      setLoading(false);
    }
  };

  const toggleTodo = async (id: string, done: boolean) => {
    if (!session) {
      return;
    }

    setLoadingText('正在更新待办...');
    setLoading(true);
    setMessage('');
    try {
      await todoService.toggleDone(session, id, done);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '更新待办失败。');
    } finally {
      setLoading(false);
    }
  };

  const removeTodo = async (id: string) => {
    if (!session) {
      return;
    }

    setLoadingText('正在删除待办...');
    setLoading(true);
    setMessage('');
    try {
      await todoService.remove(session, id);
      await refreshData(session, activeUserId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '删除待办失败。');
    } finally {
      setLoading(false);
    }
  };

  const openCategoryRecords = (categoryId: string) => {
    setFilters((current) => ({ ...current, kind: 'expense', categoryId }));
    setActiveTab('data');
  };

  const openSelectedMonthLedger = () => {
    const date = new Date(selectedDate);
    const start = toDateKey(new Date(date.getFullYear(), date.getMonth(), 1));
    const end = toDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0));
    setRangePreset('custom');
    setDateRange({ start, end });
    setDialogOpen(false);
    setActiveTab('data');
  };


  const loadingOverlay = (
    <div className={`loading-mask ${loading ? 'is-active' : 'is-idle'}`} aria-live="polite">
      <Loading active={loading} style={{ position: 'absolute', inset: 0, height: '100%' }} />
      <strong className="loading-text">{loadingText}</strong>
    </div>
  );

  if (!isSupabaseConfigured) {
    return (
      <Cursor>
        {loadingOverlay}
        <main className="app-shell auth-shell">
          <Card color="app-orange">
            <div className="setup-card">
              <AlertCircle size={36} />
              <h1>先连接 Supabase 小岛</h1>
              <p>请在项目根目录创建 .env.local，并写入 Supabase URL 和 anon key。</p>
              <pre>{`VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key`}</pre>
              <p>然后在 Supabase SQL Editor 运行 supabase-schema.sql。</p>
            </div>
          </Card>
        </main>
      </Cursor>
    );
  }

  if (!session || !profile) {
    return (
      <Cursor>
        {loadingOverlay}
        <main className="app-shell auth-shell">
          <Card color="app-teal">
            <div className="auth-card">
              <p className="eyebrow">Island Ledger Cloud</p>
              <h1>进入小岛</h1>
              <p>开启你的计划之旅!</p>
              <div className={`auth-grid ${authErrorShake ? 'is-shaking' : ''}`}>
                {authMode === 'signup' && (
                  <Input
                    size="large"
                    value={displayName}
                    placeholder="昵称"
                    status={message ? 'error' : undefined}
                    onChange={(event) => {
                      setDisplayName(event.target.value);
                      setMessage('');
                    }}
                  />
                )}
                <Input
                  size="large"
                  value={email}
                  placeholder="邮箱"
                  status={message ? 'error' : undefined}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setMessage('');
                  }}
                />
                <Input
                  size="large"
                  type="password"
                  value={password}
                  placeholder="密码"
                  status={message ? 'error' : undefined}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setMessage('');
                  }}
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
      {loadingOverlay}
      <main className="app-shell">
        <section className="topbar">
          <div>
            <p className="eyebrow">Island Ledger</p>
            <Title size='large' color='warm-peach-pink'>岛民日常收支记录</Title>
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
              <Button icon={<Settings size={18} />} onClick={() => setCategoryDialogOpen(true)}>分类管理</Button>
              <Button icon={<RefreshCw size={18} />} loading={loading} onClick={() => refreshData()}>同步</Button>
              <Button icon={<LogOut size={18} />} onClick={handleSignOut}>退出</Button>
            </div>
          </Card>
        </section>

        {message && <div className={`notice ${message.includes('失败') || message.includes('不能') || message.includes('请先') ? 'error' : 'success'}`}>{message}</div>}

        <section className="summary-grid">
          <Card color="app-teal">
            <div className="summary-card">
              <WalletCards size={28} />
              <span>周期收入</span>
              <strong>{formatCurrency(totals.income)}</strong>
            </div>
          </Card>
          <Card color="app-orange">
            <div className="summary-card">
              <Coins size={28} />
              <span>周期支出</span>
              <strong>{formatCurrency(totals.expense)}</strong>
            </div>
          </Card>
          <Card color={totals.balance >= 0 ? 'app-green' : 'app-red'}>
            <div className="summary-card">
              <CalendarDays size={28} />
              <span>周期结余</span>
              <strong>{formatCurrency(totals.balance)}</strong>
            </div>
          </Card>
        </section>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'calendar',
              label: (
                <span className="tab-label">
                  {/* <LayoutGrid size={18} /> 日历一览 */}
                  📅 日历一览
                </span>
              ),
              children: (
                <section className="panel">
                  <div className="month-toolbar">
                    <div className="month-switcher">
                      <Button icon={<ChevronLeft size={18} />} onClick={() => changeMonth(-1)} />
                      <h2>{monthKey}</h2>
                      <Button icon={<ChevronRight size={18} />} onClick={() => changeMonth(1)} />
                    </div>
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
                      const holiday = getChinaHoliday(day.date);
                      const badges = calendarBadges[day.date];
                      return (
                        <button
                          className={`day-cell ${day.inMonth ? '' : 'muted'} ${day.date === todayKey ? 'today' : ''} ${holiday ? `holiday-${holiday.kind}` : ''}`}
                          key={day.date}
                          type="button"
                          onClick={() => openDate(day.date)}
                        >
                          <span className="day-number">{day.day}</span>
                          <span className="calendar-badges">
                            {holiday && <span className={`calendar-chip holiday-chip ${holiday.kind}`}>{holiday.label === '调休' ? '调休' : holiday.name}</span>}
                            {badges?.anniversaries.slice(0, 1).map((item) => (
                              <span className="calendar-chip anniversary-chip" key={item.id}>{item.iconKey} {item.title}</span>
                            ))}
                            {badges?.todos.length ? <span className="calendar-chip todo-chip">⭐ 待办</span> : null}
                            {badges?.hasDiary ? <span className="calendar-dot diary-dot" aria-label="日记已写" /> : null}
                          </span>
                          {total ? (
                            <span className="day-summary">
                              {total.expense > 0 && <em className="expense">-{formatCurrency(total.expense)}</em>}
                              {total.income > 0 && <em className="income">+{formatCurrency(total.income)}</em>}
                              <small>{total.count} 笔</small>
                            </span>
                          ) : (
                            <span className="empty-day">点开记账</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ),
            },
            {
              key: 'analysis',
              label: (
                <span className="tab-label">
                  📈 分析
                </span>
              ),
              children: (
                <AnalysisDashboard
                  records={periodRecords}
                  previousRecords={previousPeriodRecords}
                  categories={categories}
                  budgets={budgets}
                  savingsGoals={savingsGoals}
                  dateRange={dateRange}
                  rangePreset={rangePreset}
                  rangeOptions={rangeOptions}
                  formatCurrency={formatCurrency}
                  onRangePresetChange={handleRangePreset}
                  onOpenBudgetModal={() => setBudgetDialogOpen(true)}
                  onOpenGoalModal={() => setGoalDialogOpen(true)}
                  onOpenCategoryRecords={openCategoryRecords}
                />
              ),
            },
            {
              key: 'data',
              label: (
                <span className="tab-label">
                  📊 数据视图
                </span>
              ),
              children: (
                <section className="panel data-panel">
                  <Card type="dashed">
                    <div className="range-filter">
                      <div>
                        <h2>统计周期</h2>
                        <p>{dateRange.start} 至 {dateRange.end}</p>
                      </div>
                      <Select options={rangeOptions} value={rangePreset} onChange={handleRangePreset} />
                      <Input
                        size="large"
                        type="date"
                        value={dateRange.start}
                        disabled={rangePreset !== 'custom'}
                        onChange={(event) => setDateRange((current) => ({ ...current, start: event.target.value }))}
                      />
                      <Input
                        size="large"
                        type="date"
                        value={dateRange.end}
                        disabled={rangePreset !== 'custom'}
                        onChange={(event) => setDateRange((current) => ({ ...current, end: event.target.value }))}
                      />
                    </div>
                  </Card>

                  <Card type="dashed">
                    <div className="chart-block">
                      <h2>每日收支</h2>
                      <div className="mobile-chart-scroll">
                        <div className="chart-canvas">
                          <ResponsiveContainer width="100%" height={260}>
                            <BarChart data={chartData.daily}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#d8c8a7" />
                              <XAxis dataKey="name" interval={chartData.daily.length > 18 ? 5 : 1} minTickGap={10} tick={{ fontSize: 12 }} />
                              <YAxis width={54} tick={{ fontSize: 12 }} />
                              <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                              <Legend />
                              <Bar dataKey="支出" fill="#e59266" radius={[8, 8, 0, 0]} />
                              <Bar dataKey="收入" fill="#82d5bb" radius={[8, 8, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>
                  </Card>

                  <Card type="dashed">
                    <div className="chart-block">
                      <h2>支出分类</h2>
                      {chartData.categories.length > 0 ? (
                        <ResponsiveContainer width="100%" height={260}>
                          <PieChart>
                            <Pie
                              data={chartData.categories}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={54}
                              outerRadius={92}
                              paddingAngle={3}
                              isAnimationActive={false}
                            >
                              {chartData.categories.map((entry, index) => (
                                <Cell key={entry.name} fill={pieColors[index % pieColors.length]} />
                              ))}
                            </Pie>
                            <Tooltip content={pieTooltipContent} />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="empty-chart">这个周期还没有支出记录</div>
                      )}
                    </div>
                  </Card>

                  <Card type="dashed">
                    <div className="record-table">
                      <div className="table-title-row">
                        <h2>流水列表</h2>
                        <span>共 {filteredLedgerRecords.length} 条</span>
                      </div>
                      <div className="ledger-filters">
                        <Select options={filterKindOptions} value={filters.kind} onChange={(kind) => setFilters((current) => ({ ...current, kind: kind as LedgerFilters['kind'] }))} />
                        <Select
                          options={filterCategoryOptions}
                          value={filters.categoryId}
                          onChange={(categoryId) => setFilters((current) => ({
                            ...current,
                            categoryId,
                            categoryTagId: categoryId === 'all' || categoryTags.some((tag) => tag.id === current.categoryTagId && tag.categoryId === categoryId) ? current.categoryTagId : 'all',
                          }))}
                        />
                        <Select
                          options={filterCategoryTagOptions}
                          value={filters.categoryTagId}
                          onChange={(categoryTagId) => setFilters((current) => ({ ...current, categoryTagId }))}
                        />
                        <Input
                          size="small"
                          value={filters.keyword}
                          placeholder="搜索备注/分类"
                          prefix={<Search size={16} />}
                          allowClear
                          onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
                          onClear={() => setFilters((current) => ({ ...current, keyword: '' }))}
                        />
                        <Input
                          size="small"
                          type="number"
                          value={filters.minAmount}
                          placeholder="最小金额"
                          onChange={(event) => setFilters((current) => ({ ...current, minAmount: event.target.value }))}
                        />
                        <Input
                          size="small"
                          type="number"
                          value={filters.maxAmount}
                          placeholder="最大金额"
                          onChange={(event) => setFilters((current) => ({ ...current, maxAmount: event.target.value }))}
                        />
                        <Select options={sortOptions} value={filters.sort} onChange={(sort) => setFilters((current) => ({ ...current, sort: sort as LedgerFilters['sort'] }))} />
                      </div>
                      <Table
                        className="ledger-table"
                        columns={ledgerColumns}
                        dataSource={pagedLedgerRecords as unknown as Record<string, unknown>[]}
                        rowKey="id"
                        striped
                        emptyText="当前筛选条件下没有流水"
                        onRow={(row) => ({
                          role: 'button',
                          tabIndex: 0,
                          onClick: () => openRecord(row as unknown as LedgerRecord),
                          onKeyDown: (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              openRecord(row as unknown as LedgerRecord);
                            }
                          },
                        })}
                      />
                      <IslandPagination
                        current={ledgerPage}
                        total={ledgerPageCount}
                        pageSize={PAGE_SIZE}
                        totalItems={filteredLedgerRecords.length}
                        onChange={setLedgerPage}
                      />
                    </div>
                  </Card>
                </section>
              ),
            },
            {
              key: 'savings',
              label: (
                <span className="tab-label">
                  <Icon item={22} size={18} bounce />理财分析
                </span>
              ),
              children: (
                <section className="panel savings-panel">
                  <div className="savings-summary">
                    <Card color="app-green">
                      <div className="summary-card">
                        <PiggyBank size={28} />
                        <span>存款总额</span>
                        <strong>{formatCurrency(savingsTotals.total)}</strong>
                      </div>
                    </Card>
                    <Card color="app-teal">
                      <div className="summary-card">
                        <WalletCards size={28} />
                        <span>流动存款</span>
                        <strong>{formatCurrency(savingsTotals.liquid)}</strong>
                      </div>
                    </Card>
                    <Card color="app-orange">
                      <div className="summary-card">
                        <Coins size={28} />
                        <span>固定存款</span>
                        <strong>{formatCurrency(savingsTotals.fixed)}</strong>
                      </div>
                    </Card>
                  </div>

                  <Card type="dashed">
                    <div className="savings-form">
                      <Input
                        size="large"
                        value={savingsDraft.name}
                        placeholder="项目名称，例如活期、定期、零钱通"
                        onChange={(event) => setSavingsDraft((current) => ({ ...current, name: event.target.value }))}
                      />
                      <Select
                        options={savingTypeOptions}
                        value={savingsDraft.type}
                        onChange={(type) => setSavingsDraft((current) => ({ ...current, type: type as SavingType }))}
                      />
                      <Input
                        size="large"
                        type="number"
                        min="0"
                        value={savingsDraft.amount || ''}
                        prefix="¥"
                        placeholder="金额"
                        onChange={(event) => setSavingsDraft((current) => ({ ...current, amount: Number(event.target.value) }))}
                      />
                      <Input
                        size="large"
                        value={savingsDraft.note}
                        placeholder="备注"
                        allowClear
                        onChange={(event) => setSavingsDraft((current) => ({ ...current, note: event.target.value }))}
                        onClear={() => setSavingsDraft((current) => ({ ...current, note: '' }))}
                      />
                      <div className="savings-actions">
                        <Button icon={editingSavingsId ? <Edit3 size={18} /> : <Plus size={18} />} loading={loading} onClick={saveSavings}>
                          {editingSavingsId ? '保存修改' : '添加项目'}
                        </Button>
                        {editingSavingsId && (
                          <Button
                            onClick={() => {
                              setSavingsDraft(createSavingsDraft());
                              setEditingSavingsId(null);
                            }}
                          >
                            取消修改
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>

                  <div className="savings-list">
                    {savingsAccounts.length > 0 ? (
                      savingsAccounts.map((account) => (
                        <Card key={account.id} color={account.type === 'fixed' ? 'app-orange' : 'app-teal'}>
                          <div className="savings-item">
                            <div>
                              <span>{account.type === 'fixed' ? '固定存款' : '流动存款'}</span>
                              <strong>{account.name}</strong>
                              <p>{account.note || '暂未填写备注'}</p>
                            </div>
                            <strong>{formatCurrency(account.amount)}</strong>
                            <div className="record-actions">
                              <Button type="primary" icon={<Edit3 size={16} />} onClick={() => editSavings(account)} />
                              <Button type="primary" danger icon={<Trash2 size={16} />} onClick={() => removeSavings(account.id)} />
                            </div>
                          </div>
                        </Card>
                      ))
                    ) : (
                      <div className="empty-chart">还没有存款项目，先添加一个流动存款或固定存款吧</div>
                    )}
                  </div>
                </section>
              ),
            },
          ]}
        />

        <Footer type="tree" />

        <DayJournalModal
          open={dialogOpen}
          date={selectedDate}
          holiday={getChinaHoliday(selectedDate)}
          records={selectedDateRecords}
          anniversaries={anniversaries}
          todos={todos}
          diaryEntry={selectedDiaryEntry}
          diaryImages={selectedDiaryImages}
          draft={draft}
          editingId={editingId}
          categories={categories}
          categoryTags={categoryTags}
          categoryOptions={categoryOptions}
          categoryTagOptions={categoryTagOptions}
          kindOptions={kindOptions}
          loading={loading}
          onClose={() => setDialogOpen(false)}
          onSetDraft={setDraft}
          onSaveRecord={saveDraft}
          onEditRecord={editRecord}
          onRemoveRecord={removeRecord}
          onResetRecord={() => {
            setDraft(createDraft(selectedDate, categories));
            setEditingId(null);
          }}
          onSaveDiary={saveDiaryEntry}
          onUploadDiaryImage={uploadDiaryImage}
          onRemoveDiaryImage={removeDiaryImage}
          onSaveAnniversary={saveAnniversary}
          onRemoveAnniversary={removeAnniversary}
          onSaveTodo={saveTodo}
          onToggleTodo={toggleTodo}
          onRemoveTodo={removeTodo}
          onOpenMonthLedger={openSelectedMonthLedger}
          initialTab={selectedRecordId ? 'ledger' : undefined}
        />

        <Modal
          open={false}
          title={`${selectedDate} 的小账本`}
          width={780}
          className="app-modal record-modal"
          onClose={() => setDialogOpen(false)}
          footer={<Button type="primary" onClick={() => setDialogOpen(false)}>关闭</Button>}
          typewriter={false}
          typeSpeed={24}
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
                    setDraft((current) => ({
                      ...current,
                      categoryId,
                      category: category?.name ?? current.category,
                      categoryTagId: undefined,
                      categoryTag: undefined,
                    }));
                  }}
                />
              </div>
              <div className="form-row">
                <label>{'\u5b50\u6807\u7b7e'}</label>
                <Select
                  options={categoryTagOptions}
                  value={draft.categoryTagId ?? ''}
                  onChange={(categoryTagId) => {
                    const categoryTag = categoryTags.find((item) => item.id === categoryTagId && item.categoryId === draft.categoryId);
                    setDraft((current) => ({ ...current, categoryTagId: categoryTag?.id, categoryTag: categoryTag?.name }));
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
                  <Button type="primary" onClick={() => {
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
                        <span className="record-kind">{record.kind === 'income' ? '\u6536\u5165' : '\u652f\u51fa'} {'\u00b7'} {record.category}{record.categoryTag ? ` \u00b7 ${record.categoryTag}` : ''}</span>
                        <strong className={record.kind}>{record.kind === 'income' ? '+' : '-'}{formatCurrency(record.amount)}</strong>
                        <p>{record.note || '没有备注'}</p>
                      </div>
                      <div className="record-actions">
                        <Button type="primary" icon={<Edit3 size={16} />} onClick={() => editRecord(record)} />
                        <Button type="primary" danger icon={<Trash2 size={16} color='white' />} loading={loading} onClick={() => removeRecord(record.id)} />
                      </div>
                    </div>
                  </Card>
                ))
              ) : (
                <div className="empty-chart">这一天还没有记录，来添加一笔吧</div>
              )}
            </div>
          </div>
        </Modal>

        <BudgetModal
          open={budgetDialogOpen}
          categories={categories}
          budgets={budgets}
          periodStart={dateRange.start}
          periodEnd={dateRange.end}
          loading={loading}
          onClose={() => setBudgetDialogOpen(false)}
          onSaveBudget={saveBudget}
          onRemoveBudget={removeBudget}
        />

        <SavingsGoalModal
          open={goalDialogOpen}
          goals={savingsGoals}
          loading={loading}
          colorOptions={colorOptions}
          onClose={() => setGoalDialogOpen(false)}
          onSaveGoal={saveSavingsGoal}
          onRemoveGoal={removeSavingsGoal}
        />

        <Modal
          open={categoryDialogOpen}
          title="分类标签管理"
          width={1080}
          className="app-modal category-modal"
          onClose={() => setCategoryDialogOpen(false)}
          footer={<Button type="primary" onClick={() => setCategoryDialogOpen(false)}>关闭</Button>}
          typewriter={false}
          typeSpeed={24}
        >
          <div className="category-manager two-level-category-manager">
            <section className="category-panel">
              <div className="category-panel-title">
                <h3>{'\u4e00\u7ea7\u5206\u7c7b'}</h3>
                <span>{'\u4f1a\u663e\u793a\u5728\u8bb0\u4e00\u7b14\u7684\u5206\u7c7b\u91cc'}</span>
              </div>
              <div className="category-editor-form">
                <Input
                  size="large"
                  value={categoryDraft.name}
                  placeholder={'\u5206\u7c7b\u540d\u79f0\uff0c\u4f8b\u5982\uff1a\u8d2d\u7269'}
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
                  {categoryDraft.id ? '\u4fdd\u5b58\u5206\u7c7b' : '\u65b0\u589e\u5206\u7c7b'}
                </Button>
              </div>
              <div className="category-list category-level-list">
                {categories.map((category) => (
                  <Card key={category.id} color={category.isDefault ? 'default' : 'app-teal'}>
                    <div
                      className={`category-item ${selectedTagCategory === category.id ? 'selected' : ''}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedCategoryForTags(category.id);
                        setCategoryTagDraft({ id: '', categoryId: category.id, name: '', iconKey: 'tag', color: colorOptions[0] });
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedCategoryForTags(category.id);
                          setCategoryTagDraft({ id: '', categoryId: category.id, name: '', iconKey: 'tag', color: colorOptions[0] });
                        }
                      }}
                    >
                      <span className="category-badge" style={{ backgroundColor: category.color }}>
                        {categoryIcon(category)}
                      </span>
                      <div className="category-item-main">
                        <strong>{category.name}</strong>
                        <small>{category.isDefault ? '\u9ed8\u8ba4\u5206\u7c7b' : '\u81ea\u5b9a\u4e49'}</small>
                      </div>
                      {!category.isDefault && (
                        <div className="record-actions">
                          <Button icon={<Edit3 size={16} />} onClick={(event) => {
                            event.stopPropagation();
                            setCategoryDraft({
                              id: category.id,
                              name: category.name,
                              iconKey: category.iconKey,
                              color: category.color,
                            });
                          }} />
                          <Button type="primary" danger icon={<Trash2 size={16} />} onClick={(event) => {
                            event.stopPropagation();
                            removeCategory(category);
                          }} />
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </section>

            <section className="category-panel">
              <div className="category-panel-title">
                <h3>{'\u5b50\u6807\u7b7e'}</h3>
                <span>{categories.find((category) => category.id === selectedTagCategory)?.name ?? '\u8bf7\u9009\u62e9\u4e00\u7ea7\u5206\u7c7b'}</span>
              </div>
              <div className="category-editor-form">
                <Input
                  size="large"
                  value={categoryTagDraft.name}
                  placeholder={'\u5b50\u6807\u7b7e\u540d\u79f0\uff0c\u4f8b\u5982\uff1a\u6dd8\u5b9d'}
                  onChange={(event) => setCategoryTagDraft((current) => ({ ...current, name: event.target.value, categoryId: selectedTagCategory }))}
                />
                <Select
                  options={iconOptions}
                  value={categoryTagDraft.iconKey}
                  onChange={(iconKey) => setCategoryTagDraft((current) => ({ ...current, iconKey, categoryId: selectedTagCategory }))}
                />
                <div className="swatch-row">
                  {colorOptions.map((color) => (
                    <button
                      className={`color-swatch ${categoryTagDraft.color === color ? 'selected' : ''}`}
                      key={color}
                      type="button"
                      style={{ backgroundColor: color }}
                      onClick={() => setCategoryTagDraft((current) => ({ ...current, color, categoryId: selectedTagCategory }))}
                      aria-label={color}
                    />
                  ))}
                </div>
                <Button type="primary" icon={<Plus size={18} />} loading={loading} onClick={saveCategoryTag}>
                  {categoryTagDraft.id ? '\u4fdd\u5b58\u5b50\u6807\u7b7e' : '\u65b0\u589e\u5b50\u6807\u7b7e'}
                </Button>
              </div>
              <div className="category-list category-tag-list">
                {selectedCategoryTags.length > 0 ? (
                  selectedCategoryTags.map((tag) => (
                    <Card key={tag.id} color={tag.isDefault ? 'default' : 'app-teal'}>
                      <div className="category-item">
                        <span className="category-badge" style={{ backgroundColor: tag.color }}>
                          {categoryIcon(tag)}
                        </span>
                        <div className="category-item-main">
                          <strong>{tag.name}</strong>
                          <small>{tag.isDefault ? '\u9ed8\u8ba4\u5b50\u6807\u7b7e' : '\u81ea\u5b9a\u4e49'}</small>
                        </div>
                        {!tag.isDefault && (
                          <div className="record-actions">
                            <Button icon={<Edit3 size={16} />} onClick={() => setCategoryTagDraft({
                              id: tag.id,
                              categoryId: tag.categoryId,
                              name: tag.name,
                              iconKey: tag.iconKey,
                              color: tag.color,
                            })} />
                            <Button type="primary" danger icon={<Trash2 size={16} />} onClick={() => removeCategoryTag(tag)} />
                          </div>
                        )}
                      </div>
                    </Card>
                  ))
                ) : (
                  <div className="empty-chart">{'\u8fd9\u4e2a\u5206\u7c7b\u8fd8\u6ca1\u6709\u5b50\u6807\u7b7e\uff0c\u4e5f\u53ef\u4ee5\u76f4\u63a5\u8bb0\u8d26\u3002'}</div>
                )}
              </div>
            </section>
          </div>
        </Modal>
      </main>
    </Cursor>
  );
}

export default App;
