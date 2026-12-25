import React, { useEffect, useState } from 'react';
import { Switch, View, StyleSheet } from 'react-native';
import { useCopy } from '../../i18n/useCopy';
import { canUseFingerprint } from '../../store/lockStore';
import { Icon } from '../common/Icon';
import { Text } from '../common/Text';
import { Glass } from '../glass/Glass';
import { PIN_LENGTH, PinPad } from './PinPad';

interface ChoosePinProps {
  /** Gets the PIN once it has been typed the same way twice, and null while it has not. */
  onChosen: (pin: string | null, fingerprint: boolean) => void;
}

/** Asks for a new PIN twice: a mistyped PIN could never be recovered. */
export const ChoosePin = ({ onChosen }: ChoosePinProps) => {
  const t = useCopy();
  const [first, setFirst] = useState('');
  const [value, setValue] = useState('');
  const [mismatch, setMismatch] = useState(0);
  const [canScan, setCanScan] = useState(false);
  const [fingerprint, setFingerprint] = useState(true);

  useEffect(() => {
    canUseFingerprint().then(setCanScan, () => setCanScan(false));
  }, []);

  const done = first !== '' && value === first;

  const change = (next: string) => {
    if (done) return;
    setValue(next);
    if (next.length < PIN_LENGTH) return;
    if (!first) {
      // Let the fourth dot fill before asking again.
      setTimeout(() => {
        setFirst(next);
        setValue('');
      }, 220);
    } else if (next === first) {
      onChosen(next, canScan && fingerprint);
    } else {
      setMismatch((n) => n + 1);
      setFirst('');
      setValue('');
    }
  };

  const title = done ? t.pinSet : first ? t.againTitle : t.lockTitle;
  const sub = done ? t.pinSetSub : first ? t.againSub : mismatch ? t.mismatch : t.lockSub;

  return (
    <View style={styles.box}>
      <View accessibilityLiveRegion="polite">
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      <PinPad value={value} onChange={change} shake={mismatch} disabled={false} />
      {canScan && (
        <Glass tone="dark" radius={29} style={styles.finger}>
          <Icon name="finger" size={26} color="#FFC24A" />
          <Text style={styles.fingerText}>{t.fingerprint}</Text>
          <Switch
            accessibilityLabel={t.fingerprint}
            value={fingerprint}
            onValueChange={(on) => {
              setFingerprint(on);
              if (done) onChosen(value, on);
            }}
            trackColor={{ true: '#FFB12B', false: 'rgba(255,255,255,0.35)' }}
            thumbColor="#FFFFFF"
          />
        </Glass>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { flex: 1, justifyContent: 'space-between', gap: 16 },
  title: { color: '#FFFFFF', fontSize: 36, lineHeight: 44, fontWeight: '600', letterSpacing: -0.6, paddingHorizontal: 24 },
  sub: { color: '#FFFFFF', fontSize: 18, lineHeight: 25, fontWeight: '500', paddingHorizontal: 24 },
  finger: { marginHorizontal: 18, height: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  fingerText: { flex: 1, color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
});
