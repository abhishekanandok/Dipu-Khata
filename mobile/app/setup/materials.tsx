import React, { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/common/Icon';
import { Press } from '../../components/common/Press';
import { SetupHead, SetupTop } from '../../components/common/SetupTop';
import { Text, TextInput } from '../../components/common/Text';
import { GlassBackdrop, GlassFill } from '../../components/glass/Glass';
import { GlassButton } from '../../components/glass/GlassButton';
import { Sheet } from '../../components/glass/Sheet';
import { SCENE, YardScene } from '../../components/yard/YardScene';
import { CATALOG } from '../../constants/materials';
import { Colors } from '../../constants/theme';
import { useCopy, useLanguage } from '../../i18n/useCopy';
import { useSetupStore } from '../../store/setupStore';

const UNITS = ['CFT', 'TON', 'BAG', 'KG', 'PIECE', 'TRIP'];

/** Tap a material and its heap stands in the yard. */
export default function MaterialsScreen() {
  const t = useCopy();
  const hindi = useLanguage() === 'hi';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { picked, custom, set } = useSetupStore();
  const backdrop = useRef<ComponentRef<typeof View>>(null);
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('CFT');

  const k = width / SCENE.width;
  const heaps = Object.fromEntries(picked.map((key) => [key, 1]));
  const add = () => {
    const clean = name.trim();
    if (clean.length < 2) return;
    set({ custom: [...custom, { name: clean, defaultUnit: unit }] });
    setName('');
    setAdding(false);
  };

  const tile = (key: string, label: string, sub: string, on: boolean, onPress: () => void) => (
    <Press key={key} once={false} onPress={onPress} accessibilityState={{ selected: on }} accessibilityLabel={`${label}, ${sub}`} style={styles.tile}>
      <GlassFill tone={on ? 'gold' : 'dark'} radius={26} />
      <Text style={[styles.tileName, on && styles.onGold]} numberOfLines={1}>{label}</Text>
      <Text style={[styles.tileUnit, on && styles.onGold]}>{sub}</Text>
    </Press>
  );

  return (
    <GlassBackdrop value={backdrop}>
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <BlurTargetView ref={backdrop} style={StyleSheet.absoluteFill}>
          <YardScene width={width} light="dawn" heaps={heaps} top={-6} />
        </BlurTargetView>
        <SetupTop step={2} color={Colors.textPrimary} />
        <SetupHead title={t.sellTitle} sub={t.sellSub} color={Colors.textPrimary} />
        <Sheet style={[styles.sheet, { top: 508 * k }]}>
          <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
            {CATALOG.map((c) => {
              const on = picked.includes(c.key);
              return tile(c.key, hindi ? c.hindiName : c.name, t.units[c.defaultUnit], on, () =>
                set({ picked: on ? picked.filter((key) => key !== c.key) : [...picked, c.key] })
              );
            })}
            {custom.map((c, i) =>
              tile(`custom${i}`, c.name, t.units[c.defaultUnit], true, () => set({ custom: custom.filter((_, j) => j !== i) }))
            )}
            <Press onPress={() => setAdding(true)} style={styles.another}>
              <GlassFill tone="dark" radius={25} />
              <Icon name="plus" size={20} color="#FFFFFF" weight={2.2} />
              <Text style={styles.anotherText}>{t.addMaterial}</Text>
            </Press>
          </ScrollView>
          <GlassButton
            title={t.continueWith(picked.length + custom.length)}
            size="lg"
            onPress={() => router.push('/setup/pin')}
            style={{ marginHorizontal: 18, marginTop: 10, marginBottom: insets.bottom + 20 }}
          />
        </Sheet>
        <Modal visible={adding} transparent animationType="slide" onShow={() => void setTimeout(() => nameInput.current?.focus(), 80)} onRequestClose={() => setAdding(false)}>
          <KeyboardAvoidingView behavior="padding" style={styles.modal}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setAdding(false)} accessibilityLabel={t.cancel} />
            <View style={[styles.dialog, { paddingBottom: insets.bottom + 20 }]}>
              <Text style={styles.label}>{t.materialName}</Text>
              <TextInput ref={nameInput} accessibilityLabel={t.materialName} value={name} onChangeText={setName} maxLength={40} style={styles.input} />
              <Text style={styles.label}>{t.unit}</Text>
              <View style={styles.units}>
                {UNITS.map((u) => (
                  <Press key={u} once={false} onPress={() => setUnit(u)} accessibilityState={{ selected: u === unit }} style={[styles.unit, u === unit && styles.unitOn]}>
                    <Text style={[styles.unitText, u === unit && { color: '#FFFFFF' }]}>{t.units[u]}</Text>
                  </Press>
                ))}
              </View>
              <GlassButton title={t.add} size="lg" disabled={name.trim().length < 2} onPress={add} />
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </GlassBackdrop>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#CFE4E6' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 14, paddingVertical: 4 },
  tile: { flexBasis: '30%', flexGrow: 1, height: 74, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  tileName: { color: '#FFFFFF', fontSize: 20, lineHeight: 26, fontWeight: '600' },
  tileUnit: { color: '#FFFFFF', fontSize: 16, lineHeight: 21, fontWeight: '500' },
  onGold: { color: Colors.onGold },
  another: { flexBasis: '100%', height: 50, borderRadius: 25, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  anotherText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  modal: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(4,30,38,0.5)' },
  dialog: { backgroundColor: '#F4FAFA', borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 20, gap: 8 },
  label: { fontSize: 16, fontWeight: '600', marginLeft: 4 },
  input: { minHeight: 50, borderWidth: 1, borderColor: 'rgba(7,38,47,0.55)', borderRadius: 17, paddingHorizontal: 16, fontSize: 18, fontWeight: '500' },
  units: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  unit: { minWidth: 62, height: 46, borderRadius: 23, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryGlass },
  unitOn: { backgroundColor: Colors.primary },
  unitText: { fontSize: 17, fontWeight: '600' },
});
