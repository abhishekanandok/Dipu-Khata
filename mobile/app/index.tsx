import { Redirect } from 'expo-router';
import { useShop } from '../hooks/useShop';

export default function EntryScreen() {
  return <Redirect href={useShop() ? '/(tabs)' : '/setup'} />;
}
