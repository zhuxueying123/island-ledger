import * as SecureStore from 'expo-secure-store';
import type { AuthSession, Category, LedgerRecord, Profile, RecordKind } from '../types';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const SESSION_KEY = 'island-ledger-mobile-session';

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('your-project-ref') &&
    !SUPABASE_ANON_KEY.includes('your-supabase-anon-key'),
);

class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function assertConfigured() {
  if (!isSupabaseConfigured || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new ApiError('请先填写 mobile/.env.local 的 Supabase 配置。');
  }
}

async function request<T>(path: string, init: RequestInit = {}, session?: AuthSession | null): Promise<T> {
  assertConfigured();
  const headers = new Headers(init.headers);
  headers.set('apikey', SUPABASE_ANON_KEY!);
  headers.set('Content-Type', 'application/json');
  headers.set('Authorization', `Bearer ${session?.accessToken ?? SUPABASE_ANON_KEY}`);

  const response = await fetch(`${SUPABASE_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = response.statusText;
    try {
      const body = await response.json();
      message = body.msg || body.message || body.error_description || body.error || message;
    } catch {
      // Keep status text.
    }
    throw new ApiError(message);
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
  };
}

function mapRecord(row: Record<string, unknown>, categories: Category[]): LedgerRecord {
  const categoryId = row.category_id ? String(row.category_id) : undefined;
  const category = categories.find((item) => item.id === categoryId);
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    date: String(row.date),
    kind: (row.kind === 'income' ? 'income' : 'expense') as RecordKind,
    categoryId,
    category: category?.name ?? '其他',
    amount: Number(row.amount),
    note: String(row.note ?? ''),
  };
}

export const authService = {
  async restoreSession() {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthSession;
    } catch {
      await SecureStore.deleteItemAsync(SESSION_KEY);
      return null;
    }
  },

  async signIn(email: string, password: string) {
    const data = await request<{
      access_token: string;
      refresh_token?: string;
      user: { id: string; email?: string };
    }>('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const session: AuthSession = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      user: { id: data.user.id, email: data.user.email ?? email },
    };
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
    return session;
  },

  async signUp(email: string, password: string, displayName: string) {
    const data = await request<{
      access_token?: string;
      refresh_token?: string;
      user?: { id: string; email?: string };
    }>('/auth/v1/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, data: { display_name: displayName } }),
    });

    if (!data.access_token || !data.user) {
      throw new ApiError('注册成功后请先确认邮箱，再回来登录。');
    }

    const session: AuthSession = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      user: { id: data.user.id, email: data.user.email ?? email },
    };
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
    return session;
  },

  async signOut() {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  },
};

export const profileService = {
  async current(session: AuthSession) {
    const rows = await request<Record<string, unknown>[]>(
      `/rest/v1/profiles?id=eq.${session.user.id}&select=*`,
      {},
      session,
    );
    if (rows[0]) return mapProfile(rows[0]);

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
};

export const categoryService = {
  async list(session: AuthSession) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/categories?select=*&order=is_default.desc,name.asc',
      {},
      session,
    );
    return rows.map(mapCategory);
  },
};

export const ledgerService = {
  async list(session: AuthSession, categories: Category[]) {
    const rows = await request<Record<string, unknown>[]>(
      '/rest/v1/ledger_records?select=*&order=date.desc,created_at.desc',
      {},
      session,
    );
    return rows.map((row) => mapRecord(row, categories));
  },

  async create(session: AuthSession, input: Omit<LedgerRecord, 'id' | 'category'>) {
    await request('/rest/v1/ledger_records', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        user_id: session.user.id,
        date: input.date,
        kind: input.kind,
        category_id: input.categoryId,
        amount: input.amount,
        note: input.note,
      }),
    }, session);
  },
};
