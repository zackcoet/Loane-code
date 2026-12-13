/**
 * Splash — step 1 of onboarding.
 *
 * Logo, "STYLE. SHARED.", a bold black button, and a quiet sign-in link.
 *
 * The logo is raised on a soft shadow and eases in once, so the first
 * thing she sees has some depth rather than sitting flat on white.
 */

import { useEffect, useRef } from 'react';
import { Link, useRouter } from 'expo-router';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { fonts, brand, color, spacing, type, fontFamilyFor } from '@loane/shared';
import { Button } from '../../src/components/Button';
import { Logo } from '../../src/components/Logo';
import { Screen } from '../../src/components/Screen';

export default function Splash() {
  const router = useRouter();
  const enter = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter]);

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.center}>
          <Animated.View
            style={{
              opacity: enter,
              transform: [
                { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
                { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
              ],
            }}
          >
            <Logo size={76} lockup="below" raised gap={spacing.lg} />
          </Animated.View>
          <Text style={styles.tagline}>
            {brand.taglines.primary.toUpperCase().replace('.', ' .')}
          </Text>
        </View>

        <View style={styles.footer}>
          <Button
            label="Find your campus closet"
            onPress={() => router.push('/(onboarding)/create-account')}
          />
          <Link href="/(auth)/sign-in" style={styles.signIn}>
            Sign in
          </Link>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    flex: 1,
    justifyContent: 'center',
    transform: [{ translateY: -spacing.xxl }],
  },
  center: { alignItems: 'center' },
  tagline: {
    fontFamily: fontFamilyFor(type.label.weight),
    marginTop: spacing.lg,
    fontSize: type.label.size,
    letterSpacing: 3,
    color: color.text.secondary,
  },
  footer: { marginTop: spacing.xxl },
  signIn: {
    fontFamily: fonts.body,
    marginTop: spacing.md,
    textAlign: 'center',
    fontSize: type.bodySmall.size,
    color: color.text.primary,
    textDecorationLine: 'underline',
  },
});
