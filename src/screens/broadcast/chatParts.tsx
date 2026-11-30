import React from 'react';
import {Image, Linking, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Icon, showSnack} from '../../components/ui';
import type {ChatFile, MessageStatus} from '../../features/broadcast/broadcastApi';
import {colors, fs, ms, s, vs} from '../../theme';
import {avatarColor, fileSize, initialsOf} from './chatHelpers';

/** Round initials badge, coloured from the name. */
export function Avatar({name, size = 44}: {name: string; size?: number}) {
  const side = s(size);
  return (
    <View style={[styles.avatar, {width: side, height: side, borderRadius: side / 2, backgroundColor: avatarColor(name)}]}>
      <AppText bold color={colors.white} style={{fontSize: fs(size * 0.36)}}>
        {initialsOf(name)}
      </AppText>
    </View>
  );
}

/** The green circle with a number: unread messages. */
export function UnreadDot({count}: {count: number}) {
  if (!count) {
    return null;
  }
  return (
    <View style={styles.unread}>
      <AppText bold color={colors.white} style={styles.unreadText}>
        {count > 99 ? '99+' : count}
      </AppText>
    </View>
  );
}

const SEEN_BLUE = '#34B7F1';

/**
 * The ticks beside my own message: a clock while it is leaving the phone, one tick when the
 * server has it, two when it reached the other person, two blue ones when they saw it.
 */
export function Ticks({status, onDark}: {status: MessageStatus; onDark?: boolean}) {
  const grey = onDark ? colors.headerSub : colors.mute;
  if (status === 'failed') {
    return <Icon name="alert-circle" size={14} color={onDark ? '#FFD9D2' : colors.bad} />;
  }
  if (status === 'sending') {
    return <Icon name="time-outline" size={13} color={grey} />;
  }
  if (status === 'sent') {
    return <Icon name="checkmark" size={15} color={grey} />;
  }
  return <Icon name="checkmark-done" size={15} color={status === 'seen' ? SEEN_BLUE : grey} />;
}

export const openFile = (file: ChatFile) => {
  Linking.openURL(file.url).catch(() => showSnack('This file could not be opened. Pull down to refresh and try again.', 'error'));
};

/** A file inside a bubble: a photo shows itself, anything else shows its name. Tap to open. */
export function FileBox({file, onDark, localUri}: {file: Pick<ChatFile, 'name' | 'size' | 'image'> & {url?: string}; onDark?: boolean; localUri?: string}) {
  const uri = localUri || file.url;
  const open = file.url ? () => openFile(file as ChatFile) : undefined;
  if (file.image && uri) {
    return (
      <Pressable onPress={open} accessibilityLabel={`Open ${file.name}`}>
        <Image source={{uri}} style={styles.photo} resizeMode="cover" />
      </Pressable>
    );
  }
  return (
    <Pressable onPress={open} style={[styles.file, {backgroundColor: onDark ? 'rgba(255,255,255,0.16)' : colors.bg}]} accessibilityLabel={`Open ${file.name}`}>
      <Icon name="document-text" size={24} color={onDark ? colors.white : colors.green} />
      <View style={styles.flex}>
        <AppText sm bold numberOfLines={1} color={onDark ? colors.white : colors.ink}>
          {file.name}
        </AppText>
        <AppText color={onDark ? colors.headerSub : colors.mute} style={styles.fileSize}>
          {file.size ? fileSize(file.size) : 'File'}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  avatar: {alignItems: 'center', justifyContent: 'center'},
  unread: {
    minWidth: s(22),
    height: s(22),
    borderRadius: s(11),
    paddingHorizontal: s(6),
    backgroundColor: colors.green2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: {fontSize: fs(11.5)},
  photo: {width: s(220), height: s(160), borderRadius: ms(10), backgroundColor: colors.line},
  file: {flexDirection: 'row', alignItems: 'center', gap: ms(8), padding: ms(8), borderRadius: ms(10), minWidth: s(190)},
  fileSize: {fontSize: fs(11), marginTop: vs(1)},
});
