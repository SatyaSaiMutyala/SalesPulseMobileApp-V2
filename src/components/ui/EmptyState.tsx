import React from 'react';
import {StyleSheet} from 'react-native';
import {ms} from '../../theme';
import {AppText} from './AppText';
import {Card} from './Card';

/** Centred muted message for an empty list. */
export function EmptyState({text}: {text: React.ReactNode}) {
  return (
    <Card style={styles.card}>
      <AppText muted>{text}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {alignItems: 'center', padding: ms(28)},
});
