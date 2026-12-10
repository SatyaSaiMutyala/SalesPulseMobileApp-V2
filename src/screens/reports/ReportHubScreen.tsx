import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {
  AppText,
  Bone,
  Card,
  EmptyState,
  Grid,
  Kpi,
  Screen,
  SectionHeader,
  Segmented,
} from '../../components/ui';
import {
  type HubKey,
  useReportHubQuery,
} from '../../features/reports/reportsApi';
import {colors, ms, vs} from '../../theme';
import {INR, NUM} from '../../utils/format';

type Bucket = 'week' | 'month' | 'quarter';

const pct = (n?: number | null) =>
  n === null || n === undefined ? '–' : `${n}%`;

/** Funnel stages of Accounts Analysis, in pipeline order. */
const STAGES: [string, string][] = [
  ['lead', 'Lead'],
  ['opportunity', 'Opportunity'],
  ['negotiation', 'Negotiation'],
  ['signoff', 'Sign-off'],
  ['contract_verify', 'Contract verify'],
  ['client_approval', 'Client approval'],
  ['approval', 'Approval'],
  ['setup', 'Setup'],
  ['won', 'Won'],
];

/** One line of a list: name and figure, a bar for its share of the biggest, and an optional detail line. */
function BarRow({
  name,
  value,
  sub,
  share,
}: {
  name: string;
  value: string;
  sub?: string;
  share: number;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <AppText sm bold style={styles.flex} numberOfLines={1}>
          {name}
        </AppText>
        <AppText sm bold>
          {value}
        </AppText>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {width: `${Math.max(2, Math.min(100, share * 100))}%`},
          ]}
        />
      </View>
      {!!sub && (
        <AppText sm muted style={styles.rowSub}>
          {sub}
        </AppText>
      )}
    </View>
  );
}

/** A titled card of BarRows, sized against its largest number. */
function BarList<T>({
  title,
  items,
  size,
  render,
}: {
  title: string;
  items: T[];
  size: (item: T) => number;
  render: (item: T) => {name: string; value: string; sub?: string};
}) {
  if (!items.length) {
    return null;
  }
  const max = Math.max(1, ...items.map(size));
  return (
    <>
      <SectionHeader title={title} />
      <Card>
        {items.map((item, index) => {
          const r = render(item);
          return (
            <BarRow key={r.name + index} {...r} share={size(item) / max} />
          );
        })}
      </Card>
    </>
  );
}

function Accounts({d}: {d: any}) {
  const k = d.kpi || {};
  return (
    <>
      <Grid>
        <Kpi
          label="Leads"
          value={NUM(k.total)}
          sub={`${NUM(k.open_pipeline)} open`}
          tint={0}
        />
        <Kpi
          label="Won"
          value={NUM(k.won)}
          sub={`${pct(k.conversion_pct)} converted`}
          tint={1}
        />
        <Kpi
          label="Lost"
          value={NUM(k.lost)}
          sub={`Win rate ${pct(k.win_rate)}`}
          tint={2}
        />
        <Kpi
          label="Pipeline value"
          value={INR(k.pipeline_value)}
          sub="Open stages"
          tint={3}
        />
      </Grid>
      <Card tint={1} style={styles.note}>
        <AppText sm>
          In the window: {NUM(k.window_leads)} leads created,{' '}
          {NUM(k.window_won)} of them won ({pct(k.window_rate)}).
        </AppText>
      </Card>
      <BarList
        title="Pipeline by stage"
        items={STAGES.filter(([key]) => d.counts?.[key] !== undefined)}
        size={([key]) => d.counts[key]}
        render={([key, label]) => ({name: label, value: NUM(d.counts[key])})}
      />
      <BarList
        title="Leads and wins over time"
        items={[...(d.series || [])].reverse()}
        size={(x: any) => x.leads}
        render={(x: any) => ({
          name: x.label,
          value: `${NUM(x.leads)} leads`,
          sub: `${NUM(x.accounts)} accounts won · ${pct(
            x.rate,
          )} of that period's leads won`,
        })}
      />
      <BarList
        title="Top locations"
        items={d.locations || []}
        size={(x: any) => x.leads}
        render={(x: any) => ({
          name: x.state,
          value: `${NUM(x.accounts)} won`,
          sub: `${NUM(x.leads)} leads · ${NUM(x.lost)} lost · ${pct(
            x.rate,
          )} converted`,
        })}
      />
      <BarList
        title="Accounts won by business type"
        items={d.segments || []}
        size={(x: any) => x.count}
        render={(x: any) => ({name: x.name, value: NUM(x.count)})}
      />
    </>
  );
}

function Dcr({d}: {d: any}) {
  const k = d.kpi || {};
  return (
    <>
      <Grid>
        <Kpi
          label="Visits"
          value={NUM(k.visits)}
          sub={`${NUM(k.planned)} planned`}
          tint={0}
        />
        <Kpi
          label="Plan adherence"
          value={pct(k.adherence)}
          sub="Visits ÷ planned calls"
          tint={1}
        />
        <Kpi
          label="People in the field"
          value={NUM(k.people)}
          sub={`${k.avg_per_head ?? 0} visits each`}
          tint={2}
        />
        <Kpi
          label="Clients seen"
          value={NUM(k.clients_seen)}
          sub="Distinct, per person"
          tint={3}
        />
      </Grid>
      <BarList
        title="Visits over time"
        items={[...(d.series || [])].reverse()}
        size={(x: any) => x.visits}
        render={(x: any) => ({
          name: x.label,
          value: `${NUM(x.visits)} visits`,
          sub: `${NUM(x.people)} people`,
        })}
      />
      <BarList
        title="Most visits"
        items={d.top || []}
        size={(x: any) => x.visits}
        render={(x: any) => ({
          name: x.name,
          value: `${NUM(x.visits)} visits`,
          sub: [
            x.position,
            `${NUM(x.clients)} clients`,
            `${NUM(x.active_days)} days`,
            x.adherence !== null ? `${pct(x.adherence)} of plan` : '',
          ]
            .filter(Boolean)
            .join(' · '),
        })}
      />
      <BarList
        title="Best plan adherence"
        items={d.achievers || []}
        size={(x: any) => x.adherence || 0}
        render={(x: any) => ({
          name: x.name,
          value: pct(x.adherence),
          sub: `${NUM(x.visits)} of ${NUM(x.planned)} planned calls`,
        })}
      />
    </>
  );
}

function Outsource({d}: {d: any}) {
  const k = d.kpi || {};
  const money = (x: any) => ({
    value: `${NUM(x.count)} tests`,
    sub: `Billed ${INR(x.revenue)} · cost ${INR(x.expense)} · margin ${INR(
      x.profit,
    )}`,
  });
  return (
    <>
      <Grid>
        <Kpi
          label="Billed"
          value={INR(k.revenue)}
          sub={`${NUM(k.count)} approved tests`}
          tint={0}
        />
        <Kpi
          label="Partner cost"
          value={INR(k.expense)}
          sub={`${NUM(k.all)} tests in all`}
          tint={1}
        />
        <Kpi
          label="Margin"
          value={INR(k.profit)}
          sub={`${pct(k.margin_pct)} of billed`}
          tint={2}
        />
      </Grid>
      <BarList
        title="By month"
        items={[...(d.monthly || [])].reverse()}
        size={(x: any) => x.revenue}
        render={(x: any) => ({
          name: x.label,
          value: INR(x.revenue),
          sub: `${NUM(x.count)} tests · cost ${INR(x.expense)} · margin ${INR(
            x.margin,
          )}`,
        })}
      />
      <BarList
        title="Partner labs"
        items={(d.partners || []).slice(0, 10)}
        size={(x: any) => x.count}
        render={(x: any) => ({name: x.name, ...money(x)})}
      />
      <BarList
        title="Test types"
        items={d.test_types || []}
        size={(x: any) => x.count}
        render={(x: any) => ({name: x.name, ...money(x)})}
      />
      <BarList
        title="Why sent out"
        items={(d.reasons || []).slice(0, 10)}
        size={(x: any) => x.count}
        render={(x: any) => ({name: x.name, ...money(x)})}
      />
      <BarList
        title="Tests sent out most"
        items={(d.tests || []).slice(0, 10)}
        size={(x: any) => x.count}
        render={(x: any) => ({name: x.name, ...money(x)})}
      />
    </>
  );
}

/**
 * The Reports dashboards of My Trust Reports (management): Accounts Analysis, DCR Analysis and the
 * Outsource Dashboard, from the same figures the website draws (GET /reports/hub/{key}), last 12 months.
 */
export default function ReportHubScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const key: HubKey = route.params?.key || 'accounts';
  const title: string = route.params?.title || 'Reports';
  const [bucket, setBucket] = useState<Bucket>('month');
  const {data, isLoading, isFetching, refetch} = useReportHubQuery({
    key,
    period: bucket,
  });

  const empty =
    !!data &&
    ((key === 'accounts' && !data.kpi?.total) ||
      (key === 'dcr' && !data.kpi?.visits && !data.kpi?.planned) ||
      (key === 'outsource' && data.empty));

  return (
    <Screen
      title={title}
      subtitle={
        data?.range?.label
          ? `${data.range.label} · ${data.range.months} months`
          : 'Last 12 months'
      }
      back
      sample={false}
      onBack={() => navigation.goBack()}
      onRefresh={refetch}
      refreshing={isFetching && !isLoading}>
      {key !== 'outsource' && (
        <Segmented
          value={bucket}
          onChange={setBucket}
          options={[
            {key: 'week', label: 'Weekly'},
            {key: 'month', label: 'Monthly'},
            {key: 'quarter', label: 'Quarterly'},
          ]}
        />
      )}
      {isLoading || !data ? (
        <>
          <Bone h={vs(90)} r={ms(16)} style={styles.bone} />
          <Bone h={vs(90)} r={ms(16)} style={styles.bone} />
          <Bone h={vs(160)} r={ms(16)} style={styles.bone} />
        </>
      ) : empty ? (
        <EmptyState text="Nothing recorded in this window yet." />
      ) : key === 'accounts' ? (
        <Accounts d={data} />
      ) : key === 'dcr' ? (
        <Dcr d={data} />
      ) : (
        <Outsource d={data} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  bone: {marginBottom: vs(12)},
  note: {padding: ms(12), marginBottom: vs(12)},
  row: {paddingVertical: vs(8), borderBottomWidth: 1, borderColor: colors.line},
  rowHead: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  rowSub: {marginTop: vs(3)},
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.line,
    marginTop: vs(5),
  },
  fill: {height: 6, borderRadius: 3, backgroundColor: colors.green},
});
