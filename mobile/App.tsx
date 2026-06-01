import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { authService, categoryService, isSupabaseConfigured, ledgerService, profileService } from './src/lib/supabaseClient';
import { colors, shadows } from './src/theme';
import type { AuthSession, Category, LedgerRecord, Profile, RecordKind } from './src/types';

const todayKey = new Date().toISOString().slice(0, 10);

function money(value: number) {
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(value);
}

function monthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [loading, setLoading] = useState(false);
  const [recordModal, setRecordModal] = useState(false);
  const [kind, setKind] = useState<RecordKind>('expense');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const currentMonth = monthKey(new Date());
  const monthRecords = useMemo(() => records.filter((record) => record.date.startsWith(currentMonth)), [records, currentMonth]);
  const totals = useMemo(() => {
    const income = monthRecords.filter((record) => record.kind === 'income').reduce((sum, record) => sum + record.amount, 0);
    const expense = monthRecords.filter((record) => record.kind === 'expense').reduce((sum, record) => sum + record.amount, 0);
    return { income, expense, balance: income - expense };
  }, [monthRecords]);

  const load = async (activeSession: AuthSession) => {
    const [nextProfile, nextCategories] = await Promise.all([
      profileService.current(activeSession),
      categoryService.list(activeSession),
    ]);
    const nextRecords = await ledgerService.list(activeSession, nextCategories);
    setProfile(nextProfile);
    setCategories(nextCategories);
    setRecords(nextRecords);
    setCategoryId(nextCategories.find((item) => item.name === '饮料')?.id ?? nextCategories[0]?.id ?? '');
  };

  useEffect(() => {
    const restore = async () => {
      const restored = await authService.restoreSession();
      if (restored) {
        setSession(restored);
        try {
          await load(restored);
        } catch {
          await authService.signOut();
          setSession(null);
        }
      }
    };
    void restore();
  }, []);

  const submitAuth = async () => {
    setLoading(true);
    try {
      const nextSession =
        mode === 'signin'
          ? await authService.signIn(email.trim(), password)
          : await authService.signUp(email.trim(), password, displayName.trim() || email.trim().split('@')[0]);
      setSession(nextSession);
      await load(nextSession);
    } catch (error) {
      Alert.alert('登录失败', error instanceof Error ? error.message : '请检查账号信息。');
    } finally {
      setLoading(false);
    }
  };

  const saveRecord = async () => {
    if (!session || !categoryId || !Number(amount)) return;
    setLoading(true);
    try {
      await ledgerService.create(session, {
        date: todayKey,
        kind,
        categoryId,
        amount: Number(amount),
        note,
      });
      await load(session);
      setAmount('');
      setNote('');
      setRecordModal(false);
    } catch (error) {
      Alert.alert('保存失败', error instanceof Error ? error.message : '请稍后再试。');
    } finally {
      setLoading(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerCard}>
          <MaterialCommunityIcons name="alert-circle-outline" size={38} color={colors.coral} />
          <Text style={styles.title}>先连接 Supabase 小岛</Text>
          <Text style={styles.body}>请在 mobile/.env.local 填写和桌面端相同的 Supabase URL 与 anon key。</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!session || !profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerCard}>
          <Text style={styles.kicker}>Island Ledger Mobile</Text>
          <Text style={styles.title}>登录你的小岛账本</Text>
          {mode === 'signup' && (
            <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} placeholder="昵称" />
          )}
          <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="邮箱" autoCapitalize="none" />
          <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="密码" secureTextEntry />
          <Pressable style={styles.primaryButton} onPress={submitAuth} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>{mode === 'signin' ? '登录' : '注册'}</Text>}
          </Pressable>
          <Pressable onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
            <Text style={styles.link}>{mode === 'signin' ? '没有账号，去注册' : '已有账号，去登录'}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>Island Ledger</Text>
            <Text style={styles.title}>小岛账本</Text>
          </View>
          <Pressable
            style={styles.iconButton}
            onPress={async () => {
              await authService.signOut();
              setSession(null);
              setProfile(null);
            }}
          >
            <MaterialCommunityIcons name="logout" size={22} color={colors.brown} />
          </Pressable>
        </View>

        <View style={styles.summaryGrid}>
          <View style={[styles.summaryCard, { backgroundColor: colors.sea }]}>
            <Text style={styles.summaryLabel}>收入</Text>
            <Text style={styles.summaryValue}>{money(totals.income)}</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: colors.coral }]}>
            <Text style={styles.summaryLabel}>支出</Text>
            <Text style={styles.summaryValue}>{money(totals.expense)}</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: totals.balance >= 0 ? colors.leaf : colors.red }]}>
            <Text style={styles.summaryLabel}>结余</Text>
            <Text style={styles.summaryValue}>{money(totals.balance)}</Text>
          </View>
        </View>

        <Pressable style={styles.primaryButton} onPress={() => setRecordModal(true)}>
          <Text style={styles.primaryText}>记一笔</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>本月流水</Text>
        <FlatList
          scrollEnabled={false}
          data={monthRecords}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={styles.empty}>这个月还没有记录</Text>}
          renderItem={({ item }) => (
            <View style={styles.recordItem}>
              <View>
                <Text style={styles.recordCategory}>{item.category}</Text>
                <Text style={styles.recordNote}>{item.note || item.date}</Text>
              </View>
              <Text style={[styles.recordAmount, item.kind === 'income' ? styles.income : styles.expense]}>
                {item.kind === 'income' ? '+' : '-'}{money(item.amount)}
              </Text>
            </View>
          )}
        />
      </ScrollView>

      <Modal visible={recordModal} animationType="slide" transparent>
        <View style={styles.modalShade}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>今天记一笔</Text>
            <View style={styles.segment}>
              {(['expense', 'income'] as RecordKind[]).map((value) => (
                <Pressable
                  key={value}
                  style={[styles.segmentButton, kind === value && styles.segmentActive]}
                  onPress={() => setKind(value)}
                >
                  <Text style={styles.segmentText}>{value === 'expense' ? '支出' : '收入'}</Text>
                </Pressable>
              ))}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryRail}>
              {categories.map((category) => (
                <Pressable
                  key={category.id}
                  style={[styles.categoryPill, categoryId === category.id && { backgroundColor: category.color }]}
                  onPress={() => setCategoryId(category.id)}
                >
                  <Text style={styles.categoryText}>{category.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput style={styles.input} value={amount} onChangeText={setAmount} placeholder="金额" keyboardType="decimal-pad" />
            <TextInput style={styles.input} value={note} onChangeText={setNote} placeholder="备注，例如：奶茶" />
            <View style={styles.modalActions}>
              <Pressable style={styles.secondaryButton} onPress={() => setRecordModal(false)}>
                <Text style={styles.secondaryText}>取消</Text>
              </Pressable>
              <Pressable style={styles.primaryButton} onPress={saveRecord} disabled={loading}>
                <Text style={styles.primaryText}>保存</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.mint,
  },
  page: {
    padding: 18,
    gap: 16,
  },
  centerCard: {
    margin: 22,
    marginTop: 90,
    padding: 22,
    borderRadius: 28,
    backgroundColor: colors.paper,
    gap: 14,
    ...shadows.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kicker: {
    color: '#2f8c7a',
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  title: {
    color: colors.brown,
    fontSize: 34,
    fontWeight: '900',
  },
  body: {
    color: colors.brown,
    fontWeight: '700',
    lineHeight: 22,
  },
  input: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: '#fffdf1',
    color: colors.brown,
    fontWeight: '800',
  },
  primaryButton: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#19c8b9',
  },
  primaryText: {
    color: '#fff',
    fontWeight: '900',
  },
  secondaryButton: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
    borderWidth: 2,
    borderColor: colors.border,
  },
  secondaryText: {
    color: colors.brown,
    fontWeight: '900',
  },
  link: {
    color: '#168977',
    fontWeight: '900',
    textAlign: 'center',
  },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
  },
  summaryGrid: {
    gap: 10,
  },
  summaryCard: {
    minHeight: 92,
    padding: 16,
    borderRadius: 20,
    justifyContent: 'center',
    ...shadows.card,
  },
  summaryLabel: {
    color: '#fff',
    fontWeight: '900',
  },
  summaryValue: {
    color: '#fff',
    fontSize: 25,
    fontWeight: '900',
    marginTop: 4,
  },
  sectionTitle: {
    color: colors.brown,
    fontSize: 22,
    fontWeight: '900',
  },
  empty: {
    padding: 20,
    color: colors.softBrown,
    fontWeight: '900',
    textAlign: 'center',
  },
  recordItem: {
    marginBottom: 10,
    padding: 14,
    borderRadius: 18,
    backgroundColor: colors.cream,
    borderWidth: 2,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  recordCategory: {
    color: colors.brown,
    fontWeight: '900',
  },
  recordNote: {
    color: colors.softBrown,
    fontWeight: '700',
    marginTop: 4,
  },
  recordAmount: {
    fontWeight: '900',
  },
  income: {
    color: '#168977',
  },
  expense: {
    color: '#c86145',
  },
  modalShade: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(67, 53, 34, 0.35)',
  },
  modalCard: {
    padding: 18,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: colors.paper,
    gap: 14,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 18,
    backgroundColor: colors.cream,
  },
  segmentButton: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
    borderRadius: 14,
  },
  segmentActive: {
    backgroundColor: colors.honey,
  },
  segmentText: {
    color: colors.brown,
    fontWeight: '900',
  },
  categoryRail: {
    maxHeight: 48,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.cream,
    marginRight: 8,
  },
  categoryText: {
    color: colors.brown,
    fontWeight: '900',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
});
