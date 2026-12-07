/**
 * Root layout.
 *
 * Its main job is routing people to the right place:
 *   - signed out                  → onboarding splash
 *   - signed in, no profile yet   → finish onboarding (verify campus)
 *   - signed in with a profile    → the app
 *
 * The "signed in but no profile" state is real: onboarding creates the
 * Firebase Auth account partway through, and the profile is only written at
 * the end by the completeSignup function. If she closes the app in between,
 * this puts her back where she was.
 */

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { color } from '@loane/shared';
import { AuthProvider, useAuth } from '../src/auth/AuthProvider';
import { SignupDraftProvider } from '../src/auth/signupDraft';
import { PostDraftProvider } from '../src/post/postDraft';
import { SuccessBannerProvider } from '../src/components/SuccessBanner';
import { WalkthroughTargetsProvider } from '../src/components/WalkthroughTargets';
import { logEvent } from '../src/analytics/events';
import { FONTS_TO_LOAD } from '../src/theme/fonts';
import { LoaneLoader } from '../src/components/LoaneLoader';
import { useVerificationGate } from '../src/hooks/useVerificationGate';

function RootNavigator() {
  const { loading, firebaseUser, profile, needsOnboarding } = useAuth();
  const { loading: gateLoading, mustVerify } = useVerificationGate();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    // Routing while we still do not know whether verification is on
    // would guess, and a wrong guess here is a student bounced out of
    // the app she was already using.
    if (gateLoading) return;

    const group = segments[0];
    const inOnboarding = group === '(onboarding)';
    const inAuth = group === '(auth)';
    /**
     * The root path itself, `/`, which is where the Expo QR code and
     * any cold deep link land. There is no group there, so every
     * `group === …` test below is false — which is how a signed-in
     * student used to fall through this whole effect and sit on an
     * unmatched route. app/index.tsx is the real fix; this is so the
     * guard stops lying about having covered every case.
     */
    const atRoot = group === undefined;
    const onVerifyScreen = inOnboarding && segments[1] === 'verify-email';

    /*
      SHE HAS AN ACCOUNT BUT HAS NOT PROVEN HER INBOX.

      Checked before everything else, because it outranks everything
      else: an unconfirmed student has a profile, so without this she
      would be sent to the Feed by the branch below and sit there
      unable to do anything, every action refused by the server with
      no explanation of what to fix.

      This is also what catches her on a cold start days later — the
      rule is about her state, not about where she came from.
    */
    if (profile && mustVerify) {
      if (!onVerifyScreen) router.replace('/(onboarding)/verify-email');
      return;
    }

    if (profile) {
      // ONLY rescue her from a screen she should not still be on.
      //
      // This used to say `if (!inTabs)`, which meant every screen
      // outside the tab bar — a chat, a listing, the side menu, the
      // comments sheet — was bounced straight back to the Feed the
      // instant it opened. Anything that is not onboarding or sign-in
      // is somewhere she deliberately navigated to, and this guard has
      // no business having an opinion about it.
      if (inOnboarding || inAuth || atRoot) router.replace('/(tabs)/feed');
      return;
    }

    if (needsOnboarding) {
      // Signed in with no profile. Since Phase 1 this can no longer be
      // created — createAccount writes the login and the profile together
      // or neither — but accounts made by the old two-step flow may still
      // be stuck here, so the safety net stays.
      if (!inOnboarding) router.replace('/(onboarding)/create-account');
      return;
    }

    if (!firebaseUser && !inOnboarding && !inAuth) {
      router.replace('/(onboarding)');
    }
  }, [loading, gateLoading, mustVerify, firebaseUser, profile, needsOnboarding, segments, router]);

  useEffect(() => {
    if (profile) logEvent('app_open', { surface: 'other' });
  }, [profile]);

  if (loading) {
    return (
      <View style={styles.loading}>
        <LoaneLoader size={44} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.surface.page } }}
    >
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="post-sheet" options={{ presentation: 'modal' }} />
      {/* Full screen with the swipe-down gesture OFF: dragging a crop
          corner downwards would otherwise close the editor, and leaving
          by a swipe skips the Cancel that tells the opening screen. */}
      <Stack.Screen
        name="edit-photo"
        options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
      />
      <Stack.Screen
        name="menu"
        options={{
          // Transparent so the panel can sit over the screen it came
          // from, with the rest of the app dimmed behind it.
          presentation: 'transparentModal',
          animation: 'none',
        }}
      />
      <Stack.Screen name="help" options={{ presentation: 'card' }} />
      <Stack.Screen name="messages" options={{ presentation: 'card' }} />
      <Stack.Screen name="my-rentals" options={{ presentation: 'card' }} />
      <Stack.Screen name="my-listings" options={{ presentation: 'card' }} />
      <Stack.Screen name="my-wishlist" options={{ presentation: 'card' }} />
      <Stack.Screen name="find-friends" options={{ presentation: 'card' }} />
      <Stack.Screen name="invite-friends" options={{ presentation: 'card' }} />
      <Stack.Screen name="payouts" options={{ presentation: 'card' }} />
      <Stack.Screen name="settings" options={{ presentation: 'card' }} />
      <Stack.Screen name="edit-profile" options={{ presentation: 'card' }} />
      <Stack.Screen name="change-password" options={{ presentation: 'card' }} />
      <Stack.Screen name="notification-preferences" options={{ presentation: 'card' }} />
      <Stack.Screen name="privacy" options={{ presentation: 'card' }} />
      <Stack.Screen name="u/[username]" options={{ presentation: 'card' }} />
      <Stack.Screen name="add-to-closet" options={{ presentation: 'card' }} />
      <Stack.Screen name="new-post/arrange" options={{ presentation: 'card' }} />
      <Stack.Screen name="new-post/details" options={{ presentation: 'card' }} />
      <Stack.Screen name="new-post/occasions" options={{ presentation: 'card' }} />
      <Stack.Screen name="new-post/tag" options={{ presentation: 'card' }} />
      <Stack.Screen name="new-post/preview" options={{ presentation: 'card' }} />
      <Stack.Screen name="new-post/quick-add" options={{ presentation: 'card' }} />
      <Stack.Screen name="edit-post" options={{ presentation: 'card' }} />
      <Stack.Screen name="post/[id]" options={{ presentation: 'card' }} />
      <Stack.Screen name="request-rental" options={{ presentation: 'card' }} />
      <Stack.Screen name="rental/[id]" options={{ presentation: 'card' }} />
      <Stack.Screen name="blocked-dates" options={{ presentation: 'card' }} />
      <Stack.Screen name="availability" options={{ presentation: 'card' }} />
      <Stack.Screen name="chat/[id]" options={{ presentation: 'card' }} />
      <Stack.Screen name="blocked-users" options={{ presentation: 'card' }} />
      <Stack.Screen name="liked" options={{ presentation: 'card' }} />
      <Stack.Screen name="post-likes" options={{ presentation: 'card' }} />
      <Stack.Screen name="follow-list" options={{ presentation: 'card' }} />
      <Stack.Screen name="rental-requests" options={{ presentation: 'card' }} />
      <Stack.Screen name="reviews" options={{ presentation: 'card' }} />
      {/* Both slide up from the bottom: they belong to the post you are
          looking at rather than being somewhere you navigated to. */}
      <Stack.Screen name="comments" options={{ presentation: 'modal' }} />
      <Stack.Screen name="send-post" options={{ presentation: 'modal' }} />
      <Stack.Screen name="recently-rented" options={{ presentation: 'card' }} />
      <Stack.Screen name="edit-listing" options={{ presentation: 'card' }} />
      <Stack.Screen name="listing/[id]" options={{ presentation: 'card' }} />
    </Stack>
  );
}

export default function RootLayout() {
  /**
   * Nothing renders until the brand faces are in memory.
   *
   * React Native silently falls back to the system font for a family it
   * does not have yet, so rendering early means a flash of San Francisco
   * and then a reflow as Figtree swaps in — every line of text jumping a
   * pixel or two at once. The fonts are bundled in the binary, so this
   * resolves almost immediately; it is a guard against the flash, not a
   * real wait.
   */
  const [fontsReady] = useFonts(FONTS_TO_LOAD);

  if (!fontsReady) {
    return (
      <View style={styles.loading}>
        <LoaneLoader size={44} />
      </View>
    );
  }

  return (
    // Gesture handler needs a root of its own, outside everything, or
    // no gesture below it fires at all. Pinch-to-zoom on a post photo
    // is the first thing that depends on it.
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AuthProvider>
          <SignupDraftProvider>
            <PostDraftProvider>
              <SuccessBannerProvider>
                <WalkthroughTargetsProvider>
                  <StatusBar style="dark" />
                  <RootNavigator />
                </WalkthroughTargetsProvider>
              </SuccessBannerProvider>
            </PostDraftProvider>
          </SignupDraftProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface.page,
  },
});
