/**
 * My Profile.
 *
 * Reads her live profile document, so an edit shows here the instant it
 * saves. Posts and Closet read real data; Reviews is empty until Phase 6.
 */

import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { fontFamilyFor, color, controls, spacing, type } from '@loane/shared';
import { Button } from '../../src/components/Button';
import { EmptyState } from '../../src/components/EmptyState';
import { HeaderActions } from '../../src/components/HeaderActions';
import { IconButton } from '../../src/components/IconButton';
import { ProfileChecklist } from '../../src/components/ProfileChecklist';
import { ProfileHeader } from '../../src/components/ProfileHeader';
import { ProfileTabs } from '../../src/components/ProfileTabs';
import { Screen } from '../../src/components/Screen';
import { useAuth } from '../../src/auth/AuthProvider';
import { useProfileChecklist } from '../../src/hooks/useProfileChecklist';
import { useProfilePhoto } from '../../src/hooks/useProfilePhoto';

export default function Profile() {
  const router = useRouter();
  const { profile } = useAuth();
  // Tapping your own avatar changes it there and then — no detour
  // through the edit form for the one thing people change most.
  const photo = useProfilePhoto();
  const checklist = useProfileChecklist();

  if (!profile) {
    return (
      <Screen>
        <EmptyState title="Loading your closet" />
      </Screen>
    );
  }

  return (
    <Screen flush>
      <View style={styles.header}>
        <IconButton
          name="menu"
          onPress={() => router.push('/menu')}
          accessibilityLabel="Open menu"
        />
        {/* The handle sits beside the menu, left-aligned, the way
            Instagram does it, and takes whatever room the icons leave.

            It used to be centred on the screen with room kept for two
            buttons a side. The right side has FOUR (heart, search,
            settings, +), so the handle ran under the heart. Centring
            cannot work with four on one side and one on the other: on a
            phone there is no width left over. Left-aligned, a long handle
            truncates with an ellipsis instead of touching anything. */}
        <Text style={styles.handle} numberOfLines={1}>
          @{profile.username}
        </Text>
        <View style={styles.headerRight}>
          {/* Same two, in the same order, as every other main screen. */}
          <HeaderActions />
          <IconButton
            name="settings-outline"
            onPress={() => router.push('/settings')}
            accessibilityLabel="Settings"
          />
          <IconButton
            name="add"
            accent
            onPress={() => router.push('/post-sheet')}
            accessibilityLabel="Create a post or listing"
          />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ProfileHeader
          user={profile}
          onPressPhoto={photo.change}
          onPressFollowers={() =>
            router.push({
              pathname: '/follow-list',
              params: { uid: profile.uid, side: 'followers' },
            })
          }
          onPressFollowing={() =>
            router.push({
              pathname: '/follow-list',
              params: { uid: profile.uid, side: 'following' },
            })
          }
          onPressRating={() => router.push({ pathname: '/reviews', params: { uid: profile.uid } })}
        >
          <Button
            label="Edit profile"
            variant="outline"
            onPress={() => router.push('/edit-profile')}
            style={styles.action}
          />
          {/* Her closet's calendar. Beside Edit profile because it is
              the other thing she opens her own profile to do. */}
          <Button
            label="Calendar"
            variant="outline"
            onPress={() => router.push('/closet-calendar')}
            style={styles.action}
          />
        </ProfileHeader>

        {/* Between who she is and what she has, which is the join a
            half-finished profile actually sits on. Collapsed to one
            line: her own profile opens with her, not with chores. */}
        {checklist.visible ? (
          <ProfileChecklist
            items={checklist.items}
            completed={checklist.completed}
            total={checklist.total}
            onDismiss={() => void checklist.dismiss()}
            onPressItem={(item) =>
              item.href ? router.push(item.href as never) : void photo.change()
            }
          />
        ) : null}

        <ProfileTabs uid={profile.uid} isMe />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    height: controls.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  handle: {
    flex: 1,
    marginHorizontal: spacing.xs,
    fontFamily: fontFamilyFor('500'),
    fontSize: type.label.size,
    letterSpacing: type.label.letterSpacing,
    color: color.text.primary,
  },
  content: { paddingBottom: spacing.xxl },
  action: { flex: 1, height: controls.buttonHeightSmall },
});
