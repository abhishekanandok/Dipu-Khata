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
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { GlassCard } from '../../components/glass/GlassCard';
import { GlassInput } from '../../components/glass/GlassInput';
import { GlassButton } from '../../components/glass/GlassButton';
import { getErrorMessage } from '../../domain/errors';
import { api } from '../../services/api';
import { useTr } from '../../i18n/useTr';

type AdjustmentType = 'ADD' | 'SUBTRACT' | 'DAMAGE' | 'WASTAGE';

export default function StockAdjustScreen() {
  const tr = useTr();
  const router = useRouter();

  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [type, setType] = useState<AdjustmentType>('DAMAGE');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState(tr('Damaged in storage'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: materialsData } = useQuery({
    queryKey: ['materials'],
    queryFn: () => api.getMaterials(),
  });
  const materials = materialsData?.data || [];

  const selectedMaterial = materials.find((m: any) => m._id === selectedMaterialId);

  const types: Array<{ id: AdjustmentType; label: string; icon: string }> = [
    { id: 'DAMAGE', label: tr('Damage'), icon: 'trash-outline' },
    { id: 'WASTAGE', label: tr('Wastage'), icon: 'remove-circle-outline' },
    { id: 'ADD', label: tr('Found extra (+)'), icon: 'add-circle-outline' },
    { id: 'SUBTRACT', label: tr('Found less (-)'), icon: 'alert-circle-outline' },
  ];

  const handleSubmit = async () => {
    if (!selectedMaterialId) {
      setError(tr('Please choose a material'));
      return;
    }
    const qty = parseFloat(quantity) || 0;
    if (qty <= 0) {
      setError(tr('Quantity must be greater than zero'));
      return;
    }
    if (!reason.trim() || reason.trim().length < 3) {
      setError(tr('Please write a reason'));
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await api.adjustStock({
        materialId: selectedMaterialId,
        type,
        quantity: qty,
        reason: reason.trim(),
      });
      router.back();
    } catch (err: any) {
      setError(tr(getErrorMessage(err, 'The stock was not changed')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlassHeader
        title={tr('Correct stock')}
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
            <Text style={styles.cardTitle}>{tr('Choose material *')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.matScroll}>
              {materials.map((m: any) => {
                const active = selectedMaterialId === m._id;
                return (
                  <TouchableOpacity
                    key={m._id}
                    style={[styles.matPill, active && styles.matPillActive]}
                    onPress={() => setSelectedMaterialId(m._id)}
                  >
                    <Text style={[styles.matPillText, active && styles.matPillTextActive]}>
                      {tr.material(m)} ({m.currentStock} {tr(m.defaultUnit)})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {selectedMaterial && (
              <View style={styles.currentStockNotice}>
                <Text style={styles.currentStockNoticeText}>
                  {tr('Current stock:')} <Text style={{ fontWeight: '700', color: Colors.textPrimary }}>{selectedMaterial.currentStock} {tr(selectedMaterial.defaultUnit)}</Text>
                </Text>
              </View>
            )}

            <Text style={styles.fieldLabel}>{tr('What happened? *')}</Text>
            <View style={styles.typesGrid}>
              {types.map((t) => {
                const active = type === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.typeBtn, active && styles.typeBtnActive]}
                    onPress={() => {
                      setType(t.id);
                      if (t.id === 'DAMAGE') setReason(tr('Damaged in storage'));
                      if (t.id === 'WASTAGE') setReason(tr('Lost in unloading or transport'));
                      if (t.id === 'ADD') setReason(tr('More found when counting'));
                      if (t.id === 'SUBTRACT') setReason(tr('Less found when counting'));
                    }}
                  >
                    <Ionicons
                      name={t.icon as any}
                      size={18}
                      color={active ? '#FFFFFF' : Colors.textSecondary}
                    />
                    <Text style={[styles.typeBtnText, active && styles.typeBtnTextActive]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <GlassInput
              label={`${tr('Quantity')} (${tr(selectedMaterial?.defaultUnit || 'CUSTOM')}) *`}
              placeholder="0"
              keyboardType="numeric"
              value={quantity}
              onChangeText={setQuantity}
            />

            <GlassInput
              label={tr('Reason *')}
              placeholder={tr('e.g. Rain water damage in godown bay 3')}
              value={reason}
              onChangeText={setReason}
            />

            <Text style={styles.noticeText}>
              {tr('Every correction stays in the stock history.')}
            </Text>

            <GlassButton
              title={tr('Save correction')}
              variant="primary"
              size="lg"
              loading={loading}
              onPress={handleSubmit}
              style={{ marginTop: Spacing.sm }}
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
  cardTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: 10 },
  matScroll: { flexDirection: 'row', marginBottom: Spacing.md },
  matPill: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.tint,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    marginRight: 6,
  },
  matPillActive: { backgroundColor: Colors.primary, borderColor: Colors.primaryLight },
  matPillText: { color: Colors.textSecondary, fontSize: 14 },
  matPillTextActive: { color: '#FFFFFF', fontWeight: '700' },
  currentStockNotice: {
    backgroundColor: Colors.tint,
    padding: 10,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  currentStockNoticeText: { color: Colors.textSecondary, fontSize: 15 },
  fieldLabel: { color: Colors.textSecondary, fontSize: 15, fontWeight: '500', marginBottom: 8 },
  typesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.md },
  typeBtn: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.tint,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    gap: 6,
  },
  typeBtnActive: { backgroundColor: Colors.danger, borderColor: Colors.danger },
  typeBtnText: { color: Colors.textSecondary, fontSize: 14, fontWeight: '600' },
  typeBtnTextActive: { color: '#FFFFFF' },
  noticeText: {
    color: Colors.textMuted,
    fontSize: 14,
    marginBottom: Spacing.lg,
    lineHeight: 18,
  },
});
