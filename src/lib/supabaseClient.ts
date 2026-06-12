import type {
  Anniversary,
  AuthSession,
  Budget,
  Category,
  CategoryTag,
  DiaryEntry,
  DiaryImage,
  LedgerRecord,
  Profile,
  RecordKind,
  SavingsAccount,
  SavingsGoal,
  SavingType,
  TodoItem,
} from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const SESSION_KEY = 'island-ledger-session';
const DIARY_BUCKET = 'diary-images';

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('your-project-ref') &&
    !SUPABASE_ANON_KEY.includes('your-supabase-anon-key'),
);

class SupabaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SupabaseError';
  }
}

function assertConfigured() {
  if (!isSupabaseConfigured || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new SupabaseError('请先在 .env.local 中填写 Supabase URL 和 anon key。');
  }
}

function getStoredSession(): AuthSession | null {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function storeSession(session: AuthSession | null) {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

async function request<T>(path: string, init: RequestInit = {}, session?: AuthSession | null): Promise<T> {
  assertConfigured();
  const authSession = session ?? getStoredSession();
  const headers = new Headers(init.headers);
  headers.set('apikey', SUPABASE_ANON_KEY!);
  headers.set('Content-Type', 'application/json');
  headers.set('Authorization', `Bearer ${authSession?.accessToken ?? SUPABASE_ANON_KEY}`);

  const response = await fetch(`${SUPABASE_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = response.statusText;
    try {
      const body = await response.json();
      message = body.msg || body.message || body.error_description || body.error || message;
    } catch {
      // Keep status text when there is no JSON response.
    }
    throw new SupabaseError(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

async function storageRequest<T>(path: string, init: RequestInit = {}, session?: AuthSession | null): Promise<T> {
  assertConfigured();
  const authSession = session ?? getStoredSession();
  const headers = new Headers(init.headers);
  headers.set('apikey', SUPABASE_ANON_KEY!);
  headers.set('Authorization', `Bearer ${authSession?.accessToken ?? SUPABASE_ANON_KEY}`);

  const response = await fetch(`${SUPABASE_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = response.statusText;
    try {
      const body = await response.json();
      message = body.msg || body.message || body.error_description || body.error || message;
    } catch {
      // Keep status text when there is no JSON response.
    }
    throw new SupabaseError(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    email: String(row.email ?? ''),
    displayName: String(row.display_name ?? row.email ?? '岛民'),
    role: row.role === 'admin' ? 'admin' : 'user',
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

function mapCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : null,
    name: String(row.name),
    iconKey: String(row.icon_key ?? 'tag'),
    color: String(row.color ?? '#82d5bb'),
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

function mapCategoryTag(row: Record<string, unknown>): CategoryTag {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : null,
    categoryId: String(row.category_id),
    name: String(row.name),
    iconKey: String(row.icon_key ?? 'tag'),
    color: String(row.color ?? '#82d5bb'),
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

function mapRecord(row: Record<string, unknown>, categories: Category[], categoryTags: CategoryTag[] = []): LedgerRecord {
  const categoryId = row.category_id ? String(row.category_id) : undefined;
  const category = categories.find((item) => item.id === categoryId);
  const categoryTagId = row.category_tag_id ? String(row.category_tag_id) : undefined;
  const categoryTag = categoryTags.find((item) => item.id === categoryTagId);
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    date: String(row.date),
    kind: (row.kind === 'income' ? 'income' : 'expense') as RecordKind,
    categoryId,
    categoryTagId,
    categoryTag: categoryTag?.name,
    category: category?.name ?? '其他',
    amount: Number(row.amount),
    note: String(row.note ?? ''),
  };
}

function mapSavingsAccount(row: Record<string, unknown>): SavingsAccount {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    name: String(row.name),
    type: row.type === 'fixed' ? 'fixed' : 'liquid',
    amount: Number(row.amount),
    note: String(row.note ?? ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapBudget(row: Record<string, unknown>): Budget {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    periodStart: String(row.period_start),
    periodEnd: String(row.period_end),
    scope: row.scope === 'category' ? 'category' : 'total',
    categoryId: row.category_id ? String(row.category_id) : undefined,
    amount: Number(row.amount),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapSavingsGoal(row: Record<string, unknown>): SavingsGoal {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    name: String(row.name),
    targetAmount: Number(row.target_amount),
    currentAmount: Number(row.current_amount),
    iconKey: String(row.icon_key ?? 'piggy-bank'),
    color: String(row.color ?? '#82d5bb'),
    note: String(row.note ?? ''),
    dueDate: row.due_date ? String(row.due_date) : undefined,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapAnniversary(row: Record<string, unknown>): Anniversary {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    date: String(row.date),
    title: String(row.title ?? ''),
    type: ['together', 'wedding', 'birthday', 'travel', 'proposal'].includes(String(row.type)) ? String(row.type) as Anniversary['type'] : 'other',
    repeatRule: row.repeat_rule === 'yearly' ? 'yearly' : 'none',
    reminderOffset: String(row.reminder_offset ?? 'none'),
    reminderTime: String(row.reminder_time ?? '09:00'),
    iconKey: String(row.icon_key ?? 'heart'),
    color: String(row.color ?? '#f8a6b2'),
    note: String(row.note ?? ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapTodo(row: Record<string, unknown>): TodoItem {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    date: String(row.date),
    title: String(row.title ?? ''),
    category: ['work', 'study', 'life', 'health'].includes(String(row.category)) ? String(row.category) as TodoItem['category'] : 'other',
    time: row.time ? String(row.time).slice(0, 5) : undefined,
    allDay: Boolean(row.all_day),
    priority: ['high', 'low'].includes(String(row.priority)) ? String(row.priority) as TodoItem['priority'] : 'medium',
    done: Boolean(row.done),
    reminderOffset: String(row.reminder_offset ?? 'none'),
    reminderTime: String(row.reminder_time ?? '09:00'),
    note: String(row.note ?? ''),
    iconKey: String(row.icon_key ?? 'star'),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapDiaryEntry(row: Record<string, unknown>): DiaryEntry {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    date: String(row.date),
    mood: String(row.mood ?? 'happy'),
    weather: String(row.weather ?? 'sunny'),
    summary: String(row.summary ?? ''),
    content: String(row.content ?? ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapDiaryImage(row: Record<string, unknown>): DiaryImage {
  const path = String(row.path);
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    diaryEntryId: row.diary_entry_id ? String(row.diary_entry_id) : undefined,
    date: String(row.date),
    path,
    url: `${SUPABASE_URL}/storage/v1/object/public/${DIARY_BUCKET}/${path}`,
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

function toRecordPayload(record: Omit<LedgerRecord, 'id' | 'category'>, userId: string) {
  return {
    user_id: userId,
    date: record.date,
    kind: record.kind,
    category_id: record.categoryId,
    category_tag_id: record.categoryTagId || null,
    amount: record.amount,
    note: record.note ?? '',
  };
}

function toSavingsPayload(account: Omit<SavingsAccount, 'id'>, userId: string) {
  return {
    user_id: account.userId ?? userId,
    name: account.name,
    type: account.type,
    amount: account.amount,
    note: account.note ?? '',
  };
}

function toBudgetPayload(budget: Omit<Budget, 'id'>, userId: string) {
  return {
    user_id: budget.userId ?? userId,
    period_start: budget.periodStart,
    period_end: budget.periodEnd,
    scope: budget.scope,
    category_id: budget.scope === 'category' ? budget.categoryId : null,
    amount: budget.amount,
  };
}

function toSavingsGoalPayload(goal: Omit<SavingsGoal, 'id'>, userId: string) {
  return {
    user_id: goal.userId ?? userId,
    name: goal.name,
    target_amount: goal.targetAmount,
    current_amount: goal.currentAmount,
    icon_key: goal.iconKey,
    color: goal.color,
    note: goal.note ?? '',
    due_date: goal.dueDate || null,
  };
}

function toAnniversaryPayload(item: Omit<Anniversary, 'id'>, userId: string) {
  return {
    user_id: item.userId ?? userId,
    date: item.date,
    title: item.title,
    type: item.type,
    repeat_rule: item.repeatRule,
    reminder_offset: item.reminderOffset,
    reminder_time: item.reminderTime,
    icon_key: item.iconKey,
    color: item.color,
    note: item.note ?? '',
  };
}

function toTodoPayload(item: Omit<TodoItem, 'id'>, userId: string) {
  return {
    user_id: item.userId ?? userId,
    date: item.date,
    title: item.title,
    category: item.category,
    time: item.allDay || !item.time ? null : item.time,
    all_day: item.allDay,
    priority: item.priority,
    done: item.done,
    reminder_offset: item.reminderOffset,
    reminder_time: item.reminderTime,
    note: item.note ?? '',
    icon_key: item.iconKey,
  };
}

function toDiaryPayload(entry: Omit<DiaryEntry, 'id'>, userId: string) {
  return {
    user_id: entry.userId ?? userId,
    date: entry.date,
    mood: entry.mood,
    weather: entry.weather,
    summary: entry.summary ?? '',
    content: entry.content ?? '',
  };
}

export const authService = {
  getStoredSession,

  async signUp(email: string, password: string, displayName: string) {
    const data = await request<{
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id: string; email?: string };
    }>(
      '/auth/v1/signup',
      {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          data: { display_name: displayName },
        }),
      },
      null,
    );

    if (!data.access_token || !data.user) {
      throw new SupabaseError('注册成功后需要先去邮箱确认，再回来登录。');
    }

    const session: AuthSession = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
      user: { id: data.user.id, email: data.user.email ?? email },
    };
    storeSession(session);
    return session;
  },

  async signIn(email: string, password: string) {
    const data = await request<{
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      user: { id: string; email?: string };
    }>(
      '/auth/v1/token?grant_type=password',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      null,
    );

    const session: AuthSession = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
      user: { id: data.user.id, email: data.user.email ?? email },
    };
    storeSession(session);
    return session;
  },

  async signOut(session: AuthSession | null) {
    if (session) {
      try {
        await request('/auth/v1/logout', { method: 'POST' }, session);
      } catch {
        // Local sign-out should still work when the network is unavailable.
      }
    }
    storeSession(null);
  },
};

export const profileService = {
  async getCurrent(session: AuthSession) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/profiles?id=eq.${session.user.id}&select=*`,
      undefined,
      session,
    );
    if (rows[0]) {
      return mapProfile(rows[0]);
    }

    const created = await request<Record<string, unknown>[]>(
      '/rest/v1/profiles',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          id: session.user.id,
          email: session.user.email,
          display_name: session.user.email.split('@')[0],
          role: 'user',
        }),
      },
      session,
    );
    return mapProfile(created[0]);
  },

  async listAll(session: AuthSession) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/profiles?select=*&order=created_at.desc',
      undefined,
      session,
    );
    return rows.map(mapProfile);
  },
};

export const categoryService = {
  async list(session: AuthSession) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/categories?select=*&order=is_default.desc,name.asc',
      undefined,
      session,
    );
    return rows.map(mapCategory);
  },

  async create(session: AuthSession, input: Pick<Category, 'name' | 'iconKey' | 'color'>) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/categories',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: session.user.id,
          name: input.name,
          icon_key: input.iconKey,
          color: input.color,
          is_default: false,
        }),
      },
      session,
    );
    return mapCategory(rows[0]);
  },

  async update(session: AuthSession, id: string, input: Pick<Category, 'name' | 'iconKey' | 'color'>) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/categories?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          name: input.name,
          icon_key: input.iconKey,
          color: input.color,
        }),
      },
      session,
    );
    return mapCategory(rows[0]);
  },

  async remove(session: AuthSession, id: string) {
    await request(`/rest/v1/categories?id=eq.${id}`, { method: 'DELETE' }, session);
  },
};

export const categoryTagService = {
  async list(session: AuthSession) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/category_tags?select=*&order=is_default.desc,name.asc',
      undefined,
      session,
    );
    return rows.map(mapCategoryTag);
  },

  async create(session: AuthSession, input: Pick<CategoryTag, 'categoryId' | 'name' | 'iconKey' | 'color'>) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/category_tags',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: session.user.id,
          category_id: input.categoryId,
          name: input.name,
          icon_key: input.iconKey,
          color: input.color,
          is_default: false,
        }),
      },
      session,
    );
    return mapCategoryTag(rows[0]);
  },

  async update(session: AuthSession, id: string, input: Pick<CategoryTag, 'categoryId' | 'name' | 'iconKey' | 'color'>) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/category_tags?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          category_id: input.categoryId,
          name: input.name,
          icon_key: input.iconKey,
          color: input.color,
        }),
      },
      session,
    );
    return mapCategoryTag(rows[0]);
  },

  async remove(session: AuthSession, id: string) {
    await request(`/rest/v1/category_tags?id=eq.${id}`, { method: 'DELETE' }, session);
  },
};

export const ledgerService = {
  async list(session: AuthSession, categories: Category[], categoryTags: CategoryTag[] = [], userId?: string | null) {
    const userFilter = userId ? `&user_id=eq.${userId}` : '';
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/ledger_records?select=*&order=date.desc,created_at.desc${userFilter}`,
      undefined,
      session,
    );
    return rows.map((row) => mapRecord(row, categories, categoryTags));
  },

  async create(session: AuthSession, record: Omit<LedgerRecord, 'id' | 'category'>) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/ledger_records',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toRecordPayload(record, session.user.id)),
      },
      session,
    );
    return rows[0];
  },

  async update(session: AuthSession, id: string, record: Omit<LedgerRecord, 'id' | 'category'>) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/ledger_records?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toRecordPayload(record, record.userId ?? session.user.id)),
      },
      session,
    );
    return rows[0];
  },

  async remove(session: AuthSession, id: string) {
    await request(`/rest/v1/ledger_records?id=eq.${id}`, { method: 'DELETE' }, session);
  },
};

export const savingsService = {
  async list(session: AuthSession, userId?: string | null) {
    const userFilter = userId ? `&user_id=eq.${userId}` : '';
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/savings_accounts?select=*&order=type.asc,created_at.desc${userFilter}`,
      undefined,
      session,
    );
    return rows.map(mapSavingsAccount);
  },

  async create(session: AuthSession, account: Omit<SavingsAccount, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/savings_accounts',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toSavingsPayload(account, session.user.id)),
      },
      session,
    );
    return mapSavingsAccount(rows[0]);
  },

  async update(session: AuthSession, id: string, account: Omit<SavingsAccount, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/savings_accounts?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toSavingsPayload(account, account.userId ?? session.user.id)),
      },
      session,
    );
    return mapSavingsAccount(rows[0]);
  },

  async remove(session: AuthSession, id: string) {
    await request(`/rest/v1/savings_accounts?id=eq.${id}`, { method: 'DELETE' }, session);
  },
};

export const budgetService = {
  async list(session: AuthSession, userId?: string | null) {
    const userFilter = userId ? `&user_id=eq.${userId}` : '';
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/budgets?select=*&order=period_start.desc,scope.asc${userFilter}`,
      undefined,
      session,
    );
    return rows.map(mapBudget);
  },

  async create(session: AuthSession, budget: Omit<Budget, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/budgets',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toBudgetPayload(budget, session.user.id)),
      },
      session,
    );
    return mapBudget(rows[0]);
  },

  async update(session: AuthSession, id: string, budget: Omit<Budget, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/budgets?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toBudgetPayload(budget, budget.userId ?? session.user.id)),
      },
      session,
    );
    return mapBudget(rows[0]);
  },

  async remove(session: AuthSession, id: string) {
    await request(`/rest/v1/budgets?id=eq.${id}`, { method: 'DELETE' }, session);
  },
};

export const savingsGoalService = {
  async list(session: AuthSession, userId?: string | null) {
    const userFilter = userId ? `&user_id=eq.${userId}` : '';
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/savings_goals?select=*&order=created_at.desc${userFilter}`,
      undefined,
      session,
    );
    return rows.map(mapSavingsGoal);
  },

  async create(session: AuthSession, goal: Omit<SavingsGoal, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/savings_goals',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toSavingsGoalPayload(goal, session.user.id)),
      },
      session,
    );
    return mapSavingsGoal(rows[0]);
  },

  async update(session: AuthSession, id: string, goal: Omit<SavingsGoal, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/savings_goals?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toSavingsGoalPayload(goal, goal.userId ?? session.user.id)),
      },
      session,
    );
    return mapSavingsGoal(rows[0]);
  },

  async remove(session: AuthSession, id: string) {
    await request(`/rest/v1/savings_goals?id=eq.${id}`, { method: 'DELETE' }, session);
  },
};

export const anniversaryService = {
  async list(session: AuthSession, userId?: string | null) {
    const userFilter = userId ? `&user_id=eq.${userId}` : '';
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/anniversaries?select=*&order=date.asc,created_at.desc${userFilter}`,
      undefined,
      session,
    );
    return rows.map(mapAnniversary);
  },

  async create(session: AuthSession, item: Omit<Anniversary, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/anniversaries',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toAnniversaryPayload(item, session.user.id)),
      },
      session,
    );
    return mapAnniversary(rows[0]);
  },

  async update(session: AuthSession, id: string, item: Omit<Anniversary, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/anniversaries?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toAnniversaryPayload(item, item.userId ?? session.user.id)),
      },
      session,
    );
    return mapAnniversary(rows[0]);
  },

  async remove(session: AuthSession, id: string) {
    await request(`/rest/v1/anniversaries?id=eq.${id}`, { method: 'DELETE' }, session);
  },
};

export const todoService = {
  async list(session: AuthSession, userId?: string | null) {
    const userFilter = userId ? `&user_id=eq.${userId}` : '';
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/todos?select=*&order=done.asc,date.asc,priority.asc,created_at.desc${userFilter}`,
      undefined,
      session,
    );
    return rows.map(mapTodo);
  },

  async create(session: AuthSession, item: Omit<TodoItem, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/todos',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toTodoPayload(item, session.user.id)),
      },
      session,
    );
    return mapTodo(rows[0]);
  },

  async update(session: AuthSession, id: string, item: Omit<TodoItem, 'id'>) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/todos?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toTodoPayload(item, item.userId ?? session.user.id)),
      },
      session,
    );
    return mapTodo(rows[0]);
  },

  async toggleDone(session: AuthSession, id: string, done: boolean) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/todos?id=eq.${id}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ done }),
      },
      session,
    );
    return mapTodo(rows[0]);
  },

  async remove(session: AuthSession, id: string) {
    await request(`/rest/v1/todos?id=eq.${id}`, { method: 'DELETE' }, session);
  },
};

export const diaryService = {
  async list(session: AuthSession, userId?: string | null) {
    const userFilter = userId ? `&user_id=eq.${userId}` : '';
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/diary_entries?select=*&order=date.desc${userFilter}`,
      undefined,
      session,
    );
    return rows.map(mapDiaryEntry);
  },

  async save(session: AuthSession, entry: Omit<DiaryEntry, 'id'>, id?: string) {
    if (id) {
      const rows = await request<Record<string, unknown>[]>(
        `/rest/v1/diary_entries?id=eq.${id}`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify(toDiaryPayload(entry, entry.userId ?? session.user.id)),
        },
        session,
      );
      return mapDiaryEntry(rows[0]);
    }

    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/diary_entries',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toDiaryPayload(entry, session.user.id)),
      },
      session,
    );
    return mapDiaryEntry(rows[0]);
  },
};

export const diaryImageService = {
  async list(session: AuthSession, userId?: string | null) {
    const userFilter = userId ? `&user_id=eq.${userId}` : '';
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/diary_images?select=*&order=created_at.desc${userFilter}`,
      undefined,
      session,
    );
    return rows.map(mapDiaryImage);
  },

  async upload(session: AuthSession, date: string, file: File, diaryEntryId?: string) {
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
    const path = `${session.user.id}/${date}/${safeName}`;

    await storageRequest(
      `/storage/v1/object/${DIARY_BUCKET}/${path}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'x-upsert': 'false',
        },
        body: file,
      },
      session,
    );

    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/diary_images',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: session.user.id,
          diary_entry_id: diaryEntryId || null,
          date,
          path,
        }),
      },
      session,
    );
    return mapDiaryImage(rows[0]);
  },

  async remove(session: AuthSession, image: DiaryImage) {
    await request(`/rest/v1/diary_images?id=eq.${image.id}`, { method: 'DELETE' }, session);
    await storageRequest(
      `/storage/v1/object/${DIARY_BUCKET}/${image.path}`,
      { method: 'DELETE' },
      session,
    );
  },
};

export type { SavingType };
