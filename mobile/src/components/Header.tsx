/**
 * The centered uppercase screen title from the mockups ("ACTIVITY",
 * "MY RENTALS", "POST A LOOK") with an optional back chevron.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IconButton } from './IconButton';
import { LABEL_CASE, color, controls, fontFamilyFor, iconSize, spacing, type } from '@loane/shared';

interface Props {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
}

export function Header({ title, onBack, right }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {onBack ? (
          <IconButton
            name="chevron-back"
            onPress={onBack}
            accessibilityLabel="Go back"
            size={iconSize.lg}
          />
        ) : null}
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: controls.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    // Without this the right-hand slot sits flush against the edge of
    // the screen. The back chevron never looked wrong because its own
    // 44pt tap target was doing the job by accident.
    paddingHorizontal: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.default,
  },
  /*
    BOTH SIDES flex: 1, so they always take EQUAL room and the title sits
    dead centre on the SCREEN, whatever is in them.

    The title used to be the flexible one, sitting in whatever the two
    sides left over. One back chevron on the left against a heart and a
    search on the right put "MESSAGES" 22pt left of centre, and Ella
    caught it. Now the sides share the leftover space equally and the
    title takes only its own width.

    Each side keeps room for TWO buttons at least, which is the most
    any screen puts there (chat: her face and the "…"). Without that
    floor a long title, such as a username in a chat, would squeeze
    the buttons; with it, the TITLE gives way and truncates.
  */
  side: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: controls.minTapTarget * 2,
  },
  right: { justifyContent: 'flex-end' },
  title: {
    flexShrink: 1,
    textAlign: 'center',
    fontFamily: fontFamilyFor(type.label.weight),
    fontSize: type.label.size,
    letterSpacing: type.label.letterSpacing,
    textTransform: LABEL_CASE,
    color: color.text.primary,
  },
});
