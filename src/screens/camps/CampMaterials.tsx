import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import {NUM} from '../../services/camps';
import {colors, fs, ms, s, vs} from '../../theme';
import {SectionCard} from './CampParts';

type Props = {
  materials: any[];
  /** The viewer may act on the current fulfilment step */
  canAct: boolean;
  /** Current fulfilment step: audit / proc / mm / done, or null before approval */
  step: string | null;
  /** Sets one flag (av / pc / pk) on a material */
  onSet: (index: number, key: string, value: any) => void;
};

const AVAILABILITY: [string, string][] = [
  ['yes', 'Available'],
  ['no', 'Not available'],
];

/** Materials table: requested quantity, then the auditor's, procurement's and packing status. */
export function CampMaterialsCard({materials, canAct, step, onSet}: Props) {
  return (
    <SectionCard title="Materials: requested, available, procured, packed" icon="list">
      {materials.length ? (
        materials.map((material, index) => {
          const tick = (on: boolean, label: string, key: string) => (
            <Pressable
              onPress={() => onSet(index, key, !on)}
              accessibilityLabel={label + ': ' + material.n}
              style={styles.tick}>
              <Icon name={on ? 'checkbox' : 'square-outline'} color={on ? colors.green : colors.mute} size={24} />
              <AppText sm bold>
                {label}
              </AppText>
            </Pressable>
          );
          return (
            <View key={material.n} style={[styles.material, {borderTopWidth: index ? 1 : 0}]}>
              <View style={styles.head}>
                <AppText sm bold style={styles.flex}>
                  {material.n}
                </AppText>
                <AppText sm bold>
                  Requested {NUM(material.q)}
                </AppText>
              </View>
              <View style={styles.columns}>
                <View style={styles.availability}>
                  <AppText mono sm muted style={styles.caption}>
                    AVAILABLE
                  </AppText>
                  {canAct && step === 'audit' ? (
                    <View style={styles.options}>
                      {AVAILABILITY.map(([key, label]) => {
                        const on = material.av === key;
                        return (
                          <Pressable
                            key={key}
                            onPress={() => onSet(index, 'av', key)}
                            accessibilityLabel={label + ': ' + material.n}
                            style={[
                              styles.option,
                              {
                                backgroundColor: on ? (key === 'yes' ? colors.green : colors.bad) : colors.white,
                                borderColor: on ? 'transparent' : colors.fieldBorder,
                              },
                            ]}>
                            <AppText sm bold color={on ? colors.white : colors.ink}>
                              {label}
                            </AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : material.av === 'yes' ? (
                    <AppText sm bold color={colors.ok}>
                      ✓ Available
                    </AppText>
                  ) : material.av === 'no' ? (
                    <AppText sm bold color={colors.bad}>
                      Not available
                    </AppText>
                  ) : (
                    <AppText sm muted>
                      Not checked yet
                    </AppText>
                  )}
                </View>
                <View>
                  <AppText mono sm muted style={styles.caption}>
                    PROCURED
                  </AppText>
                  {material.av === 'yes' ? (
                    <AppText sm muted>
                      Not needed
                    </AppText>
                  ) : material.av === 'no' ? (
                    canAct && step === 'proc' ? (
                      tick(!!material.pc, 'Procured', 'pc')
                    ) : material.pc ? (
                      <AppText sm bold color={colors.ok}>
                        ✓ Procured
                      </AppText>
                    ) : (
                      <AppText sm>Pending</AppText>
                    )
                  ) : (
                    <AppText sm muted>
                      –
                    </AppText>
                  )}
                </View>
                <View>
                  <AppText mono sm muted style={styles.caption}>
                    PACKED
                  </AppText>
                  {material.av ? (
                    canAct && step === 'mm' ? (
                      tick(!!material.pk, 'Packed', 'pk')
                    ) : material.pk ? (
                      <AppText sm bold color={colors.ok}>
                        ✓ Packed
                      </AppText>
                    ) : (
                      <AppText sm>Pending</AppText>
                    )
                  ) : (
                    <AppText sm muted>
                      –
                    </AppText>
                  )}
                </View>
              </View>
            </View>
          );
        })
      ) : (
        <AppText sm muted>
          No materials listed.
        </AppText>
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  material: {paddingVertical: vs(10), borderColor: colors.line},
  head: {flexDirection: 'row', justifyContent: 'space-between'},
  columns: {flexDirection: 'row', gap: ms(10), marginTop: vs(6), alignItems: 'center', flexWrap: 'wrap'},
  availability: {minWidth: '30%'},
  caption: {fontSize: fs(10)},
  options: {flexDirection: 'row', gap: ms(6), marginTop: vs(2)},
  option: {
    paddingHorizontal: s(10),
    height: vs(34),
    borderRadius: ms(9),
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  tick: {flexDirection: 'row', alignItems: 'center', gap: ms(6)},
});
