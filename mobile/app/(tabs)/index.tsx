import React, { useRef, useState, type ComponentRef } from 'react';
import { Linking, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useIsFocused, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { formatCurrency } from '../../components/common/AmountDisplay';
import { Icon, type IconName } from '../../components/common/Icon';
import { Logo } from '../../components/common/Logo';
import { Press } from '../../components/common/Press';
import { Text } from '../../components/common/Text';
import { Glass, GlassBackdrop, GlassFill } from '../../components/glass/Glass';
import { GlassButton } from '../../components/glass/GlassButton';
import { Sheet } from '../../components/glass/Sheet';
import { WeekDunes } from '../../components/yard/WeekDunes';
import { heapTop, lightNow, SCENE, YardScene } from '../../components/yard/YardScene';
import { heapOf, heapScale, type HeapKey } from '../../constants/materials';
import { Colors } from '../../constants/theme';
import { useShop } from '../../hooks/useShop';
import { useCopy, useLanguage } from '../../i18n/useCopy';
import { api } from '../../services/api';

const PILL = 150;

export default function HomeScreen() {
  const t = useCopy();
  const hindi = useLanguage() === 'hi';
  const locale = hindi ? 'hi-IN' : 'en-IN';
  const router = useRouter();
  const shop = useShop();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const backdrop = useRef<ComponentRef<typeof View>>(null);
  const [light, setLight] = useState(lightNow);
  const [selected, setSelected] = useState('');
  const [covered, setCovered] = useState(false);
  const focused = useIsFocused();
  const [scrolled, setScrolled] = useState(false);

  const dashboard = useQuery({ queryKey: ['home', 'today'], queryFn: () => api.getDashboardSummary('today') });
  const week = useQuery({ queryKey: ['home', 'week'], queryFn: api.getWeekSales });
  const stock = useQuery({ queryKey: ['home', 'materials'], queryFn: () => api.getMaterials() });
  const dues = useQuery({ queryKey: ['home', 'dues'], queryFn: api.getOutstandingDues });
  const people = useQuery({ queryKey: ['home', 'people'], queryFn: () => api.getCustomers(undefined, 'all', 1, 1) });

  // The day may have changed, and so has the light, since the screen was last in front.
  const refresh = useRef(() => {});
  refresh.current = () => {
    setLight(lightNow());
    for (const query of [dashboard, week, dues]) void query.refetch();
  };
  useFocusEffect(React.useCallback(() => refresh.current(), []));

  const k = width / SCENE.width;
  const materials: any[] = stock.data?.data ?? [];
  const data = dashboard.data;
  const material = materials.find((m) => m._id === selected) ?? materials[0];
  const heap = material ? heapOf(material) : undefined;

  // Several materials can share a picture (fine and coarse balu): their stock makes one heap.
  const totals: Partial<Record<HeapKey, number>> = {};
  for (const m of materials) {
    const kind = heapOf(m);
    if (kind) totals[kind.key] = (totals[kind.key] ?? 0) + Math.max(0, m.currentStock);
  }
  const heaps: Partial<Record<HeapKey, number>> = {};
  for (const m of materials) {
    const kind = heapOf(m);
    if (kind) heaps[kind.key] = heapScale(totals[kind.key]!, kind.half);
  }

  const hasStock = materials.some((m) => m.currentStock > 0);
  const hasCustomers = (people.data?.data.length ?? 0) > 0;
  const hasEntries = (data?.recentTransactions.length ?? 0) > 0;
  const firstDay = !!data && !hasStock && !hasCustomers && !hasEntries;

  const ink = light === 'dawn' ? Colors.textPrimary : '#FFFFFF';
  const sheetTop = (firstDay ? 360 : 454) * k;
  const top = material ? heapTop(heap?.key ?? 'gitti', heap ? heaps[heap.key] ?? 0 : 0) : null;
  const unitName = (m: any) => (m.defaultUnit === 'BAG' ? t.bags : t.units[m.defaultUnit] ?? m.defaultUnit);
  const materialName = (m: any) => (hindi && m.hindiName) || m.name;
  const go = (href: Href) => () => router.push(href);

  return (
    <GlassBackdrop value={backdrop}>
      <View style={styles.screen}>
        {focused && <StatusBar style={light === 'dawn' && !covered ? 'dark' : 'light'} />}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
          scrollEventThrottle={32}
          onScroll={(e) => {
            const { y } = e.nativeEvent.contentOffset;
            setScrolled(y > 8);
            setCovered(y > sheetTop - insets.top);
          }}
          overScrollMode="never"
        >
          <BlurTargetView ref={backdrop} style={[styles.scene, { height: SCENE.height * k }]}>
            <YardScene width={width} light={light} heaps={heaps} top={firstDay ? -70 : 0} />
            <LinearGradient
              colors={light === 'dawn' ? ['rgba(214,238,242,0.6)', 'rgba(214,238,242,0)'] : ['rgba(2,40,52,0.74)', 'rgba(2,40,52,0)']}
              style={styles.sky}
            />
          </BlurTargetView>

          <View style={{ height: sheetTop, paddingTop: insets.top + 10 }}>
            <View style={styles.header}>
              <Logo size={40} flat={ink} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.shop, { color: ink }]} numberOfLines={1}>{shop?.name}</Text>
                <Text style={[styles.date, { color: ink }]}>
                  {new Date().toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}
                </Text>
              </View>
            </View>
            {firstDay ? (
              <View style={styles.hero}>
                <Text style={[styles.ready, { color: ink }]} accessibilityRole="header">{t.yardReady}</Text>
                <Text style={[styles.heroSub, { color: ink }]}>{t.yardReadySub}</Text>
              </View>
            ) : (
              data && (
                <Press onPress={go('/accounting/outstanding')} style={styles.hero}>
                  <Text style={[styles.heroLabel, { color: ink }]}>{t.toCollect}</Text>
                  <Text style={[styles.amount, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>
                    {formatCurrency(data.outstanding.totalReceivable)}
                  </Text>
                  <Text style={[styles.heroSub, { color: ink }]}>{t.fromCustomers(data.outstanding.customersWithDuesCount)}</Text>
                </Press>
              )
            )}
            {!firstDay && top && (
              <Pill
                x={Math.min(Math.max(top.x * k, PILL / 2 + 10), width - PILL / 2 - 14) - PILL / 2}
                y={top.y * k - 56}
                text={`${material.currentStock.toLocaleString('en-IN')} ${unitName(material)}`}
                low={material.currentStock <= material.minimumStockAlert ? t.low : ''}
              />
            )}
          </View>

          <Sheet style={{ minHeight: 500, paddingTop: 14 }}>
            {!firstDay && materials.length > 0 && (
              <Picker
                items={materials.map((m) => ({ id: m._id, label: materialName(m) }))}
                selected={material._id}
                onSelect={setSelected}
                width={width - 28}
              />
            )}
            <View style={styles.actions}>
              <GlassButton title={t.newBill} size="lg" onPress={go('/sales/new')} icon={<Icon name="bill" size={24} color={Colors.onGold} weight={2} />} style={styles.bill} />
              <GlassButton title={t.receive} variant="glass" size="lg" onPress={go('/payments/receive')} icon={<Icon name="rupee" size={21} color="#FFFFFF" weight={2} />} style={styles.pay} />
            </View>
            <View style={styles.shortcuts}>
              <Shortcut icon="estimate" label={t.estimate} onPress={go('/estimates/new')} />
              <Shortcut icon="truck" label={t.challan} onPress={go('/deliveries/new')} />
              <Shortcut icon="stock" label={t.addStock} onPress={go('/purchases/add')} />
              <Shortcut icon="expense" label={t.expense} onPress={go('/expenses')} />
            </View>

            {data && !hasEntries && (
              <Card>
                <Step icon="stock" done={hasStock} doneLabel={t.done} text={t.steps[0]} onPress={go('/inventory/opening')} first />
                <Step icon="book" done={hasCustomers} doneLabel={t.done} text={t.steps[1]} onPress={go('/customers/add')} />
                <Step icon="bill" done={false} doneLabel={t.done} text={t.steps[2]} onPress={go('/sales/new')} />
              </Card>
            )}

            {data && !firstDay && (
              <Card>
                <View style={styles.pair}>
                  <Figure label={t.salesToday} paise={data.sales.totalSales} />
                  <Figure label={t.receivedToday} paise={data.collections.totalCollections} />
                </View>
                {week.data && <WeekDunes days={week.data} label={t.week} locale={locale} />}
              </Card>
            )}

            {!!dues.data?.customers.length && (
              <Card>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle} accessibilityRole="header">{t.toCollect}</Text>
                  <Press onPress={go('/accounting/outstanding')} style={styles.seeAll}>
                    <Text style={styles.link}>{t.seeAll}</Text>
                  </Press>
                </View>
                {dues.data.customers.slice(0, 3).map((c, i) => (
                  <View key={c._id} style={[styles.row, i > 0 && styles.line]}>
                    <Press onPress={go(`/customers/${c._id}`)} style={styles.rowMain}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name} numberOfLines={1}>{c.name}</Text>
                        <Text style={styles.detail} numberOfLines={1}>{[c.village, t.days(c.ageDays)].filter(Boolean).join(', ')}</Text>
                      </View>
                      <Text style={styles.money}>{formatCurrency(c.currentBalance)}</Text>
                    </Press>
                    <Press
                      accessibilityLabel={`${t.call}: ${c.name}`}
                      onPress={() => Linking.openURL(`tel:${c.mobile}`).catch(() => {})}
                      style={styles.call}
                    >
                      <Icon name="call" size={21} color={Colors.primary} weight={2} />
                    </Press>
                  </View>
                ))}
              </Card>
            )}

            {hasEntries && (
              <Card>
                <Text style={[styles.cardTitle, { marginBottom: 4 }]} accessibilityRole="header">{t.latest}</Text>
                {data!.recentTransactions.slice(0, 5).map((r: any, i: number) => {
                  const sale = r.type === 'SALE';
                  const body = (
                    <>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name} numberOfLines={1}>{r.customerName}</Text>
                        <Text style={styles.detail}>{sale ? `${t.bill} ${r.number}` : `${t.payment}, ${t.methods[r.method] ?? r.method}`}</Text>
                      </View>
                      <Text style={[styles.money, !sale && { color: Colors.success }]}>
                        {sale ? '' : '+ '}{formatCurrency(r.amount)}
                      </Text>
                    </>
                  );
                  const rowStyle = [styles.row, styles.rowMain, i > 0 && styles.line];
                  return sale ? (
                    <Press key={r.id} onPress={go(`/sales/${r.id}`)} style={rowStyle}>{body}</Press>
                  ) : (
                    <View key={r.id} style={rowStyle}>{body}</View>
                  );
                })}
              </Card>
            )}
          </Sheet>
        </ScrollView>
        {/* Keeps the clock and battery readable over what scrolls under them. */}
        {scrolled && (
          <LinearGradient
            pointerEvents="none"
            colors={covered ? ['#05404E', 'rgba(5,64,78,0)'] : light === 'dawn' ? ['#BFDDE3', 'rgba(191,221,227,0)'] : ['#0B3A48', 'rgba(11,58,72,0)']}
            locations={[0.6, 1]}
            style={[styles.statusShade, { height: insets.top + 16 }]}
          />
        )}
      </View>
    </GlassBackdrop>
  );
}

const GLIDE = { duration: 180 };

/** How much is in the chosen heap; it glides from heap to heap. */
const Pill = ({ x, y, text, low }: { x: number; y: number; text: string; low: string }) => {
  const left = useSharedValue(x);
  const top = useSharedValue(y);
  React.useEffect(() => {
    left.value = withTiming(x, GLIDE);
    top.value = withTiming(y, GLIDE);
  }, [x, y, left, top]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: left.value }, { translateY: top.value }] }));
  return (
    <Animated.View style={[styles.pillPlace, style]} pointerEvents="none">
      <Glass tone="dark" radius={21} blur style={styles.pill} accessible accessibilityLiveRegion="polite">
        <Text style={styles.pillText} numberOfLines={1} adjustsFontSizeToFit>{text}</Text>
        {!!low && (
          <View style={styles.low}>
            <Text style={styles.lowText}>{low}</Text>
          </View>
        )}
      </Glass>
    </Animated.View>
  );
};

interface PickerProps {
  items: { id: string; label: string }[];
  selected: string;
  onSelect: (id: string) => void;
  width: number;
}

const Picker = ({ items, selected, onSelect, width }: PickerProps) => {
  // Four fit across; with more, the next one peeks out to show that the row scrolls.
  const slot = (width - 10) / (items.length > 4 ? 4.4 : Math.max(2, items.length));
  const index = Math.max(0, items.findIndex((m) => m.id === selected));
  const x = useSharedValue(index * slot);
  React.useEffect(() => {
    x.value = withTiming(index * slot, GLIDE);
  }, [index, slot, x]);
  const lens = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Glass tone="dark" radius={29} style={styles.picker}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pickerClip} contentContainerStyle={{ padding: 4, paddingHorizontal: 5 }}>
        <Animated.View style={[styles.lens, { width: slot }, lens]}>
          <GlassFill tone="clear" radius={25} />
        </Animated.View>
        {items.map((m) => (
          <Press
            key={m.id}
            once={false}
            accessibilityState={{ selected: m.id === selected }}
            onPress={() => onSelect(m.id)}
            style={[styles.pick, { width: slot }]}
          >
            <Text style={styles.pickText} numberOfLines={1}>{m.label}</Text>
          </Press>
        ))}
      </ScrollView>
    </Glass>
  );
};

const Shortcut = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => (
  <Press onPress={onPress} accessibilityLabel={label} style={styles.shortcut}>
    <Glass tone="dark" radius={28} style={styles.shortcutIcon}>
      <Icon name={icon} size={25} color="#FFFFFF" />
    </Glass>
    <Text style={styles.shortcutText} numberOfLines={1}>{label}</Text>
  </Press>
);

const Card = ({ children }: { children: React.ReactNode }) => (
  <Glass tone="light" radius={30} style={styles.card}>{children}</Glass>
);

const Figure = ({ label, paise }: { label: string; paise: number }) => (
  <View style={{ flex: 1 }}>
    <Text style={{ fontSize: 17, fontWeight: '500' }}>{label}</Text>
    <Text style={styles.figure} numberOfLines={1} adjustsFontSizeToFit>{formatCurrency(paise)}</Text>
  </View>
);

interface StepProps {
  icon: IconName;
  text: string[];
  done: boolean;
  doneLabel: string;
  onPress: () => void;
  first?: boolean;
}

const Step = ({ icon, text, done, doneLabel, onPress, first }: StepProps) => (
  <Press onPress={onPress} accessibilityLabel={done ? `${text[0]}, ${doneLabel}` : text[0]} style={[styles.row, styles.rowMain, !first && styles.line]}>
    <Icon name={icon} size={26} color={Colors.primary} />
    <View style={{ flex: 1 }}>
      <Text style={styles.name}>{text[0]}</Text>
      <Text style={styles.detail}>{done ? doneLabel : text[1]}</Text>
    </View>
    <Icon name={done ? 'check' : 'next'} size={done ? 24 : 18} color={done ? Colors.success : Colors.textPrimary} weight={done ? 2.6 : 1.8} />
  </Press>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.deep },
  scene: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  statusShade: { position: 'absolute', left: 0, right: 0, top: 0 },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, height: 260 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  shop: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  date: { fontSize: 16, lineHeight: 21, fontWeight: '500' },
  hero: { paddingHorizontal: 24, paddingTop: 12, alignSelf: 'flex-start', maxWidth: '100%' },
  heroLabel: { fontSize: 19, lineHeight: 25, fontWeight: '600' },
  amount: { fontSize: 60, lineHeight: 68, fontWeight: '600', letterSpacing: -2 },
  heroSub: { fontSize: 18, lineHeight: 25, fontWeight: '500' },
  ready: { fontSize: 36, lineHeight: 46, fontWeight: '600', letterSpacing: -0.6 },
  pillPlace: { position: 'absolute', left: 0, top: 0 },
  pill: { width: PILL, height: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  pillText: { color: '#FFFFFF', fontSize: 18, lineHeight: 25, fontWeight: '600' },
  low: { position: 'absolute', right: -8, top: -14, height: 24, borderRadius: 12, paddingHorizontal: 9, justifyContent: 'center', backgroundColor: '#C4231A' },
  lowText: { color: '#FFFFFF', fontSize: 15, lineHeight: 20, fontWeight: '600' },
  picker: { height: 58, marginHorizontal: 14, marginBottom: 12 },
  pickerClip: { borderRadius: 29 },
  lens: { position: 'absolute', left: 5, top: 4, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.12)' },
  pick: { height: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  pickText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 14 },
  bill: { flex: 0.7, paddingHorizontal: 10 },
  pay: { flex: 1, paddingHorizontal: 8 },
  shortcuts: { flexDirection: 'row', paddingHorizontal: 14, marginTop: 14, marginBottom: 6 },
  shortcut: { flex: 1, alignItems: 'center', gap: 6 },
  shortcutIcon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  shortcutText: { color: '#FFFFFF', fontSize: 16, lineHeight: 21, fontWeight: '600' },
  card: { marginHorizontal: 14, marginTop: 12, paddingHorizontal: 18, paddingVertical: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 21, lineHeight: 28, fontWeight: '600' },
  seeAll: { height: 44, justifyContent: 'center', paddingLeft: 20 },
  link: { color: Colors.primary, fontSize: 17, fontWeight: '600' },
  pair: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  figure: { fontSize: 32, lineHeight: 40, fontWeight: '700', letterSpacing: -0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62 },
  line: { borderTopWidth: 1, borderTopColor: 'rgba(7,38,47,0.16)' },
  name: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  detail: { fontSize: 16, lineHeight: 21 },
  money: { fontSize: 19, fontWeight: '600' },
  call: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(7,80,95,0.12)' },
});
