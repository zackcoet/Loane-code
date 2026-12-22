/**
 * Privacy.
 *
 * Honest about what is and isn't private on Loane today. Real controls —
 * blocking, a private closet — arrive in Phase 6; saying so is better than
 * showing switches that do nothing.
 */

import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { color, controls, spacing } from '@loane/shared';
import { Header } from '../src/components/Header';
import { Icon } from '../src/components/Icon';
import { LegalDocumentModal } from '../src/components/LegalDocumentModal';
import { Screen } from '../src/components/Screen';
import { Text } from '../src/components/Text';

const FACTS = [
  {
    title: 'Who can see your profile',
    body: 'Any verified student can see your name, username, photo, bio, sizes, closet and reviews.',
  },
  {
    title: 'What stays private',
    body: 'Your email address, phone number and handoff notes are never shown to other students.',
  },
  {
    title: 'Your campus email',
    body: 'Used only to confirm you belong to your school. It is never displayed on your profile.',
  },
  {
    title: 'Blocking',
    body: "Block someone from her profile and you won't see each other, message, or rent from each other. Manage it under Settings → Blocked.",
  },
];

export default function Privacy() {
  const router = useRouter();
  // The policy opens inside the app, the same version she agreed to,
  // rather than sending her to a web page that may say something newer.
  const [policyOpen, setPolicyOpen] = useState(false);

  return (
    <Screen flush>
      <Header title="Privacy" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.intro}>
          <Text variant="display">Your privacy, plainly.</Text>
          <Text variant="bodySmall" tone="secondary" style={styles.introBody}>
            What other students can see, what stays with us, and what you control. We never sell
            your information.
          </Text>
        </View>

        {FACTS.map((fact, index) => (
          <View key={fact.title} style={[styles.fact, index > 0 && styles.factDivider]}>
            <Text variant="label" tone="muted">
              {fact.title}
            </Text>
            <Text variant="bodySmall" style={styles.factBody}>
              {fact.body}
            </Text>
          </View>
        ))}

        <Pressable
          accessibilityRole="button"
          onPress={() => setPolicyOpen(true)}
          style={({ pressed }) => [styles.policyRow, pressed && styles.pressed]}
        >
          <View style={styles.policyText}>
            <Text variant="bodySmall" style={styles.strong}>
              Read the full Privacy Policy
            </Text>
            <Text variant="caption" tone="muted" uppercase={false}>
              Everything we collect, why, and for how long
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} tint={color.icon.muted} />
        </Pressable>
      </ScrollView>
      <LegalDocumentModal
        kind={policyOpen ? 'privacy' : null}
        onClose={() => setPolicyOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl },
  intro: {
    backgroundColor: color.surface.section,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    marginBottom: spacing.sm,
  },
  introBody: { marginTop: spacing.sm },
  fact: { paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  factDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border.default,
    marginHorizontal: spacing.md,
    paddingHorizontal: 0,
  },
  factBody: { marginTop: spacing.xs, color: color.text.primary },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: controls.minTapTarget,
    marginTop: spacing.lg,
    marginHorizontal: spacing.md,
    padding: spacing.md,
    backgroundColor: color.surface.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border.strong,
  },
  policyText: { flex: 1 },
  strong: { fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
