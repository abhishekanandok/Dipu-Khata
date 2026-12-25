import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text } from '../../components/common/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { GlassCard } from '../../components/glass/GlassCard';
import { GlassInput } from '../../components/glass/GlassInput';
import { GlassButton } from '../../components/glass/GlassButton';
import { getErrorMessage } from '../../domain/errors';
import { api } from '../../services/api';
import { useTr } from '../../i18n/useTr';

export default function AdjustmentScreen() {
  const tr = useTr();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; name?: string; type?: 'DEBIT' | 'CREDIT' }>();

  const customerId = params.id;
  const customerName = params.name || tr('Customer');

  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'DEBIT' | 'CREDIT'>(params.type || 'CREDIT');
  const [description, setDescription] = useState(
    params.type === 'CREDIT' ? tr('Payment received') : ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const rupees = parseFloat(amount) || 0;
    if (rupees <= 0) {
      setError(tr('Please enter a valid amount greater than zero'));
      return;
    }
    if (!description.trim() || description.trim().length < 3) {
      setError(tr('Please write a reason'));
      return;
    }

    const paise = Math.round(rupees * 100);

    setLoading(true);
    setError(null);
    try {
      await api.addCustomerAdjustment(customerId!, {
        amount: paise,
        type,
        description: description.trim(),
      });
      router.back();
    } catch (err: any) {
      setError(tr(getErrorMessage(err, 'The entry was not saved')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlassHeader
        title={tr('Khata correction')}
        subtitle={customerName}
        showBack
        onBackPress={() => router.back()}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container}>
          {error && (
            <View style={styles.errorAlert}>
              <Ionicons name="alert-circle" size={18} color={Colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <GlassCard variant="highlight" style={styles.card}>
            <Text style={styles.cardTitle}>{tr('Entry type')}</Text>

            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, type === 'CREDIT' && styles.toggleCreditActive]}
                onPress={() => {
                  setType('CREDIT');
                  if (!description) setDescription(tr('Payment received'));
                }}
              >
                <Ionicons
                  name="arrow-down-circle"
                  size={18}
                  color={type === 'CREDIT' ? '#FFFFFF' : Colors.success}
                />
                <Text style={[styles.toggleText, type === 'CREDIT' && styles.toggleTextActive]}>
                  {tr('Paid us')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.toggleBtn, type === 'DEBIT' && styles.toggleDebitActive]}
                onPress={() => {
                  setType('DEBIT');
                  if (description === tr('Payment received')) setDescription('');
                }}
              >
                <Ionicons
                  name="arrow-up-circle"
                  size={18}
                  color={type === 'DEBIT' ? '#FFFFFF' : Colors.danger}
                />
                <Text style={[styles.toggleText, type === 'DEBIT' && styles.toggleTextActive]}>
                  {tr('Owes more')}
                </Text>
              </TouchableOpacity>
            </View>

            <GlassInput
              label={tr('Amount (₹) *')}
              placeholder="0.00"
              keyboardType="numeric"
              prefix="₹"
              value={amount}
              onChangeText={setAmount}
            />

            <GlassInput
              label={tr('Reason *')}
              placeholder={tr('e.g. Cash collected / Old bill settlement / Extra charge')}
              value={description}
              onChangeText={setDescription}
            />

            <Text style={styles.noticeText}>
              {tr('This entry cannot be edited later. To fix a mistake, make another entry.')}
            </Text>

            <GlassButton
              title={tr('Save in khata')}
              variant="primary"
              size="lg"
              loading={loading}
              onPress={handleSubmit}
              style={styles.submitBtn}
            />
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { padding: Spacing.lg },
  errorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dangerGlass,
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: BorderRadius.md,
    padding: 10,
    marginBottom: Spacing.md,
    gap: 8,
  },
  errorText: { color: Colors.danger, fontSize: 15, flex: 1 },
  card: { padding: Spacing.lg },
  cardTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: 12 },
  toggleRow: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.lg },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.tint,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    gap: 6,
  },
  toggleCreditActive: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  toggleDebitActive: {
    backgroundColor: Colors.danger,
    borderColor: Colors.danger,
  },
  toggleText: { color: Colors.textSecondary, fontSize: 15, fontWeight: '600' },
  toggleTextActive: { color: '#FFFFFF' },
  noticeText: {
    color: Colors.textMuted,
    fontSize: 14,
    marginBottom: Spacing.lg,
    lineHeight: 18,
  },
  submitBtn: { width: '100%' },
});
