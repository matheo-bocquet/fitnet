import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Tabs from '..'; 
import CreatePostScreen from '../screens/utilisateur/CreatePostScreen';

export type RootStackParamList = {
  Tabs: undefined;
  CreatePostScreen: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={Tabs} />
      <Stack.Screen name="CreatePostScreen" component={CreatePostScreen} />
    </Stack.Navigator>
  );
}
