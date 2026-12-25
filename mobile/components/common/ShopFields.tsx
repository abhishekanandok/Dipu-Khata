import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useCopy } from '../../i18n/useCopy';
import { Logo } from './Logo';
import { Text, TextInput } from './Text';

export interface ShopForm {
  name: string;
  mobile: string;
  address: string;
  gstin: string;
  upiId: string;
}

interface ShopFieldsProps {
  value: ShopForm;
  onChange: (value: ShopForm) => void;
}

export const ShopFields = ({ value, onChange }: ShopFieldsProps) => {
  const t = useCopy();
  const field = (key: keyof ShopForm, label: string, props: React.ComponentProps<typeof TextInput> = {}, optional = false) => (
    <View>
      <Text style={styles.label}>
        {label} {optional && <Text style={styles.optional}>{t.optional}</Text>}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value[key]}
        onChangeText={(text) => onChange({ ...value, [key]: text })}
        style={styles.input}
        {...props}
      />
    </View>
  );
  return (
    <View style={styles.fields}>
      {field('name', t.shopName, { autoCapitalize: 'words', maxLength: 60 })}
      {field('mobile', t.mobile, { keyboardType: 'phone-pad', maxLength: 16 })}
      {field('address', t.address, { autoCapitalize: 'words', maxLength: 120 })}
      {field('gstin', t.gstin, { autoCapitalize: 'characters', autoCorrect: false, maxLength: 15 }, true)}
      {field('upiId', t.upiId, { autoCapitalize: 'none', autoCorrect: false, keyboardType: 'email-address', placeholder: 'name@bank', placeholderTextColor: '#5E7178', maxLength: 100 }, true)}
      <Text style={styles.hint}>{t.upiHint}</Text>
    </View>
  );
};

/** The top of a printed bill, as it will look with these details. */
export const BillHead = ({ value }: { value: ShopForm }) => {
  const t = useCopy();
  return (
    <View style={styles.bill} accessible={false} importantForAccessibility="no-hide-descendants">
      <Logo size={42} flat="#07262F" />
      <View style={{ flex: 1 }}>
        <Text style={styles.billName} numberOfLines={2}>{value.name || t.shopName}</Text>
        <Text style={styles.billText} numberOfLines={2}>{value.address || t.address}</Text>
        <Text style={styles.billText}>{value.mobile || t.mobile}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fields: { gap: 12 },
  label: { fontSize: 16, fontWeight: '600', marginLeft: 4, marginBottom: 4 },
  hint: { fontSize: 15, lineHeight: 21, marginLeft: 4, marginTop: -6 },
  optional: { fontWeight: '400' },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: 'rgba(7,38,47,0.55)',
    borderRadius: 17,
    paddingHorizontal: 16,
    fontSize: 18,
    fontWeight: '500',
    backgroundColor: 'rgba(255,255,255,0.72)',
  },
  bill: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    paddingBottom: 34,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    boxShadow: '0 14px 30px rgba(30,20,10,0.28)',
  },
  billName: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  billText: { fontSize: 15, lineHeight: 21 },
});
