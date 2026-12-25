import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
// A faint paper/film grain over the whole app: it is what stops flat colour from looking "digital".
export default function Grain() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}><Image source={require('../assets/grain.png')} resizeMode="repeat" style={{ width: '100%', height: '100%', opacity: 0.9 }} /></View>;
}
