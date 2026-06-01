export type RecordKind = 'expense' | 'income';
export type UserRole = 'user' | 'admin';

export type AuthSession = {
  accessToken: string;
  refreshToken?: string;
  user: {
    id: string;
    email: string;
  };
};

export type Profile = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
};

export type Category = {
  id: string;
  userId: string | null;
  name: string;
  iconKey: string;
  color: string;
  isDefault: boolean;
};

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
