export type RecordKind = 'expense' | 'income';
export type UserRole = 'user' | 'admin';
export type SavingType = 'fixed' | 'liquid';

export type LedgerRecord = {
  id: string;
  userId?: string;
  date: string;
  kind: RecordKind;
  categoryId?: string;
  category: string;
  amount: number;
  note: string;
};

export type DraftRecord = Omit<LedgerRecord, 'id'>;

export type Category = {
  id: string;
  userId: string | null;
  name: string;
  iconKey: string;
  color: string;
  isDefault: boolean;
  createdAt?: string;
};

export type Profile = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt?: string;
};

export type SavingsAccount = {
  id: string;
  userId?: string;
  name: string;
  type: SavingType;
  amount: number;
  note: string;
  createdAt?: string;
  updatedAt?: string;
};

export type DraftSavingsAccount = Omit<SavingsAccount, 'id'>;

export type AuthUser = {
  id: string;
  email: string;
};

export type AuthSession = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  user: AuthUser;
};

export type LegacyImportState = {
  available: boolean;
  count: number;
  imported: boolean;
};
