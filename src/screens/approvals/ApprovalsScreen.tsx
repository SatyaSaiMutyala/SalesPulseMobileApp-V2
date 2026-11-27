import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Card,
  EmptyState,
  Screen,
  SectionHeader,
} from '../../components/ui';
import {calc} from '../../services/camps';
import {useAppStore} from '../../store/AppStore';
import {INR} from '../../utils/format';

/** Approvals inbox: pending camp requests and special-price requests. */
export function ApprovalsScreen() {
  const navigation = useNavigation<any>();
  const {camps, pricing} = useAppStore();

  const pendingCamps = camps.filter((camp: any) => camp.st === 'Pending');
  const pendingQuotes = pricing.filter((quote: any) => quote.st === 'Pending');

  return (
    <Screen
      title="Approvals"
      subtitle={`${pendingCamps.length + pendingQuotes.length} waiting for you`}
      back
      onBack={() => navigation.goBack()}>
      <SectionHeader title="Camp requests" />
      {pendingCamps.length ? (
        pendingCamps.map((camp: any) => (
          <Card
            key={camp.id}
            onPress={() => navigation.navigate('Camp', {id: camp.id})}>
            <AppText bold>{camp.title}</AppText>
            <AppText sm muted>
              {camp.id} · {camp.org} · {INR(calc(camp).cost)} cost
            </AppText>
          </Card>
        ))
      ) : (
        <EmptyState text="No camps waiting." />
      )}

      <SectionHeader title="Special pricing" />
      {pendingQuotes.length ? (
        pendingQuotes.map((quote: any) => (
          <Card
            key={quote.id}
            onPress={() => navigation.navigate('Quote', {id: quote.id})}>
            <AppText bold>{quote.cust}</AppText>
            <AppText sm muted>
              {quote.id} · {quote.lines} line(s)
            </AppText>
          </Card>
        ))
      ) : (
        <EmptyState text="No price requests waiting." />
      )}
    </Screen>
  );
}
