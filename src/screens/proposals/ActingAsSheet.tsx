import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Icon, Sheet} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {LEVEL_LABELS, USERS, placeOf} from './proposalHelpers';
import {setProposalsState} from './proposalsStore';

type Props = {who: string; visible: boolean; onClose: () => void};

/** Demo switch: pick which user the proposal screens act as. */
export function ActingAsSheet({who, visible, onClose}: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Acting as">
      {USERS.map((user, index) => (
        <Pressable
          key={user.id}
          onPress={() => {
            setProposalsState({who: user.id});
            onClose();
          }}
          style={[styles.row, {borderTopWidth: index ? 1 : 0}]}>
          <Icon
            name={who === user.id ? 'radio-button-on' : 'radio-button-off'}
            color={colors.green}
            size={22}
          />
          <View style={styles.flex}>
            <AppText bold sm>
              {user.n}
            </AppText>
            <AppText sm muted>
              {LEVEL_LABELS[user.lv]} · {placeOf(user)}
            </AppText>
          </View>
        </Pressable>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  row: {
    paddingVertical: vs(10),
    borderColor: colors.line,
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
  },
});
