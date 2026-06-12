export type RecordKind = 'expense' | 'income';
export type UserRole = 'user' | 'admin';
export type SavingType = 'fixed' | 'liquid';
export type BudgetScope = 'total' | 'category';
export type AnniversaryType = 'together' | 'wedding' | 'birthday' | 'travel' | 'other' | 'proposal';
export type RepeatRule = 'none' | 'yearly';
export type TodoCategory = 'work' | 'study' | 'life' | 'health' | 'other';
export type TodoPriority = 'high' | 'medium' | 'low';

export type LedgerRecord = {
  id: string;
  userId?: string;
  date: string;
  kind: RecordKind;
  categoryId?: string;
  category: string;
  categoryTagId?: string;
  categoryTag?: string;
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

export type CategoryTag = {
  id: string;
  userId: string | null;
  categoryId: string;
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

export type Budget = {
  id: string;
  userId?: string;
  periodStart: string;
  periodEnd: string;
  scope: BudgetScope;
  categoryId?: string;
  amount: number;
  createdAt?: string;
  updatedAt?: string;
};

export type DraftBudget = Omit<Budget, 'id'>;

export type SavingsGoal = {
  id: string;
  userId?: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  iconKey: string;
  color: string;
  note: string;
  dueDate?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type DraftSavingsGoal = Omit<SavingsGoal, 'id'>;

export type Anniversary = {
  id: string;
  userId?: string;
  date: string;
  title: string;
  type: AnniversaryType;
  repeatRule: RepeatRule;
  reminderOffset: string;
  reminderTime: string;
  iconKey: string;
  color: string;
  note: string;
  createdAt?: string;
  updatedAt?: string;
};

export type DraftAnniversary = Omit<Anniversary, 'id'>;

export type TodoItem = {
  id: string;
  userId?: string;
  date: string;
  title: string;
  category: TodoCategory;
  time?: string;
  allDay: boolean;
  priority: TodoPriority;
  done: boolean;
  reminderOffset: string;
  reminderTime: string;
  note: string;
  iconKey: string;
  createdAt?: string;
  updatedAt?: string;
};

export type DraftTodoItem = Omit<TodoItem, 'id'>;

export type DiaryEntry = {
  id: string;
  userId?: string;
  date: string;
  mood: string;
  weather: string;
  summary: string;
  content: string;
  createdAt?: string;
  updatedAt?: string;
};

export type DraftDiaryEntry = Omit<DiaryEntry, 'id'>;

export type DiaryImage = {
  id: string;
  userId?: string;
  diaryEntryId?: string;
  date: string;
  path: string;
  url: string;
  createdAt?: string;
};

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
