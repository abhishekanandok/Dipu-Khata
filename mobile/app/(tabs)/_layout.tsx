import React from 'react';
import { Tabs } from 'expo-router';
import { TabBar } from '../../components/common/TabBar';

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      {['index', 'sales', 'khata', 'stock', 'more'].map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
