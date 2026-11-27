import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Pill,
  SectionHeader,
} from '../../components/ui';
import { colors, ms, s, vs } from '../../theme';
import {
  STAGES,
  STAGE_TASKS,
  bandOf,
  daysHere,
  scoreOf,
  stageNo,
} from './helpers';
import { Gauge, SampleMark, StatusPill } from './parts';

type Props = {
  /** Every request, open or closed. */
  requests: any[];
  live: any[];
  /** Live requests the signed-in desk can act on. */
  mine: any[];
  /** Live requests with other desks. */
  elsewhere: any[];
  desk: any;
  onOpen: (id: string) => void;
  onPickStage: (stage: number) => void;
  onSeeRegister: () => void;
};

/** "My desk": stage tiles, what needs the signed-in desk, and the rest of the chain. */
export function DeskView({
  requests,
  live,
  mine,
  elsewhere,
  desk,
  onOpen,
  onPickStage,
  onSeeRegister,
}: Props) {
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tiles}
        contentContainerStyle={styles.tilesContent}
      >
        {STAGES.map((stage, index) => {
          const count =
            index === 6
              ? requests.filter(request => request.status === 'approved').length
              : live.filter(request => request.stage === index).length;
          const own = index === desk.st;
          return (
            <Pressable
              key={index}
              onPress={() => onPickStage(index)}
              style={[
                styles.tile,
                {
                  backgroundColor: own ? colors.goldSoft : colors.white,
                  borderColor: own ? colors.gold : colors.line,
                },
              ]}
            >
              <AppText mono sm muted>
                STAGE {stageNo(index)}
              </AppText>
              <AppText bold>{stage.n}</AppText>
              <AppText sm muted>
                {stage.who}
              </AppText>
              <AppText bold lg color={count ? colors.green : colors.mute}>
                {count}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionHeader
        title={
          mine.length
            ? desk.st === 0
              ? 'Your drafts'
              : 'Needs you now'
            : 'Your desk is clear'
        }
      />
      <AppText sm muted style={styles.mb8}>
        {desk.lb} — {desk.who}
        {desk.st === 5 ? '. As CMD you can decide at every stage.' : ''}
      </AppText>
      {mine.length ? (
        mine.map(request => (
          <DeskCard
            key={request.id}
            request={request}
            action={desk.st === 0 ? 'Finish and submit' : 'Review'}
            onOpen={onOpen}
          />
        ))
      ) : (
        <Card tint={0}>
          <AppText bold>✓ Nothing at your stage</AppText>
          <AppText sm muted>
            {elsewhere.length} live request
            {elsewhere.length === 1 ? ' is' : 's are'} with other desks. You
            will see them here when they reach Stage {stageNo(desk.st)} ·{' '}
            {STAGES[desk.st].n}.
          </AppText>
          <View style={styles.gap8} />
          <Button
            small
            variant="outline"
            title="See the whole register"
            onPress={onSeeRegister}
          />
        </Card>
      )}

      <SectionHeader title="Elsewhere in the chain" />
      <AppText sm muted style={styles.mb8}>
        {elsewhere.length} live — nothing here needs you; it shows what is
        coming and what is stuck.
      </AppText>
      {elsewhere.length ? (
        elsewhere.map(request => {
          const score = scoreOf(request);
          const days = daysHere(request);
          return (
            <Card
              key={request.id}
              onPress={() => onOpen(request.id)}
              style={styles.smallCard}
            >
              <View style={styles.head}>
                <AppText bold style={styles.flex}>
                  {request.name || 'Unnamed request'}
                  <SampleMark request={request} />
                </AppText>
                <StatusPill request={request} />
              </View>
              <AppText sm muted>
                {request.id} · {request.by} · with {STAGES[request.stage].who}
              </AppText>
              <AppText sm>
                {STAGE_TASKS[request.stage]} · {days} day{days === 1 ? '' : 's'}{' '}
                ·{' '}
                <AppText sm bold>
                  {score.pts}/{score.av}
                </AppText>
              </AppText>
            </Card>
          );
        })
      ) : (
        <EmptyState text="No other live requests." />
      )}
    </>
  );
}

type DeskCardProps = {
  request: any;
  action: string;
  onOpen: (id: string) => void;
};

/** A request waiting on the signed-in desk. */
function DeskCard({ request, action, onOpen }: DeskCardProps) {
  const score = scoreOf(request);
  const band = bandOf(request);
  const days = daysHere(request);
  return (
    <Card onPress={() => onOpen(request.id)} style={styles.deskCard}>
      <View style={styles.head}>
        <AppText bold style={styles.flex}>
          {request.name || 'Unnamed request'}
          <SampleMark request={request} />
        </AppText>
        <StatusPill request={request} />
      </View>
      <AppText sm muted>
        {request.id} · {request.branch} · {request.by}
      </AppText>
      {request.ret && (
        <AppText sm color={colors.bad} style={styles.returned}>
          <AppText sm bold color={colors.bad}>
            Sent back by {request.ret.by}:
          </AppText>{' '}
          {request.ret.note}
        </AppText>
      )}
      <View style={styles.scoreRow}>
        <Gauge pts={score.pts} av={score.av} tone={band[1]} />
        <View style={styles.flex}>
          <AppText bold>
            {score.pts} / {score.av}
          </AppText>
          <Pill label={band[0]} tone={band[1]} />
        </View>
        <AppText sm muted>
          {days} day{days === 1 ? '' : 's'} here
        </AppText>
      </View>
      <View style={styles.action}>
        <Button small title={action} onPress={() => onOpen(request.id)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tiles: { flexGrow: 0, marginBottom: vs(12) },
  tilesContent: { gap: ms(8) },
  tile: {
    width: s(130),
    padding: ms(10),
    borderRadius: ms(14),
    borderWidth: 1.5,
  },
  mb8: { marginBottom: vs(8) },
  gap8: { height: vs(8) },
  smallCard: { padding: ms(12) },
  deskCard: { padding: ms(14) },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: ms(8) },
  returned: { marginTop: vs(4) },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    marginTop: vs(10),
  },
  action: { marginTop: vs(10) },
});
