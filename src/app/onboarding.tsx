import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandWordmark } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { COLORS, OFFICIAL_SAFETY_DISCLAIMER, RADIUS } from '../theme/tokens';

const coastalRouteHero = require('../../assets/coastal-route.png');

/**
 * Screen 2: Welcome Screen
 * - Phone (<860px): Edge-to-edge 3:2 coastal-route hero with an elevated white sheet,
 *   compact teal mark + wordmark, strong 34pt headline, one concise sentence,
 *   full-width dark teal Continue as guest CTA, Sign in & Create account paths,
 *   and a one-tap Try demo link — all immediately reachable at 390px.
 * - Wide web (>=860px): Balanced split layout with hero image left and compact action column right.
 */
export default function OnboardingScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isWide = width >= 860;
  const isNarrow = width < 360;
  const isShortWide = isWide && height < 660;
  const { continueAsGuest, enterDemoMode } = useELikas();

  const goHomeCleanly = () => {
    try {
      if (router.canDismiss()) {
        router.dismissAll();
      }
    } catch {
      // Safe no-op when already at root
    }
    router.replace('/(tabs)');
  };

  const handleGuest = async () => {
    await continueAsGuest(false);
    goHomeCleanly();
  };

  const handleTryDemo = async () => {
    await enterDemoMode();
    goHomeCleanly();
  };

  const actionContent = (
    <View
      style={[
        styles.copyBlock,
        isWide && styles.copyBlockWide,
        isShortWide && styles.copyBlockShort,
      ]}
    >
      <BrandWordmark size="md" />

      <View style={styles.headlineWrap}>
        <Text
          style={[
            styles.headline,
            isWide && styles.headlineWide,
            isShortWide && styles.headlineShort,
          ]}
        >
          Find your way to safety.
        </Text>
        <Text style={styles.subtitle}>
          Hazard-aware evacuation routes, nearby shelters, and family check-ins—online or offline.
        </Text>
      </View>

      <View style={[styles.actions, isShortWide && { gap: 10 }]}>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={handleGuest}
          activeOpacity={0.9}
        >
          <Text style={styles.primaryBtnText}>Continue as guest</Text>
          <Ionicons name="arrow-forward" size={19} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={[styles.authRow, isNarrow && { gap: 8 }]}>
          <TouchableOpacity
            style={[styles.secondaryBtn, isNarrow && styles.secondaryBtnNarrow]}
            onPress={() => router.push('/login')}
            activeOpacity={0.85}
          >
            <Text
              style={[styles.secondaryBtnText, isNarrow && styles.secondaryBtnTextNarrow]}
              numberOfLines={1}
            >
              Sign in
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, isNarrow && styles.secondaryBtnNarrow]}
            onPress={() => router.push('/register')}
            activeOpacity={0.85}
          >
            <Text
              style={[styles.secondaryBtnText, isNarrow && styles.secondaryBtnTextNarrow]}
              numberOfLines={1}
            >
              Create account
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.demoLink}
          onPress={handleTryDemo}
          activeOpacity={0.75}
        >
          <Ionicons name="play-circle-outline" size={19} color={COLORS.primary} />
          <Text style={styles.demoLinkText}>Try demo</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footnote}>{OFFICIAL_SAFETY_DISCLAIMER}</Text>
    </View>
  );

  if (isWide) {
    return (
      <ScrollView
        style={styles.wideScroll}
        contentContainerStyle={[
          styles.widePage,
          isShortWide && styles.widePageShort,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.wideCard, isShortWide && styles.wideCardShort]}>
          <View style={styles.wideHeroCol}>
            <Image
              source={coastalRouteHero}
              style={styles.wideHeroImg}
              resizeMode="cover"
              accessibilityLabel="Illustrated coastal evacuation route leading uphill to a safe shelter"
            />
          </View>
          <ScrollView
            style={styles.wideActionCol}
            contentContainerStyle={[
              styles.wideActionInner,
              isShortWide && styles.wideActionInnerShort,
            ]}
            showsVerticalScrollIndicator={false}
          >
            {actionContent}
          </ScrollView>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.mobilePage}>
      <ScrollView
        style={styles.mobileScroll}
        contentContainerStyle={styles.mobileScrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.mobileHeroWrap}>
          <Image
            source={coastalRouteHero}
            style={styles.mobileHeroImg}
            resizeMode="cover"
            accessibilityLabel="Illustrated coastal evacuation route leading uphill to a safe shelter"
          />
        </View>

        <SafeAreaView
          edges={['bottom']}
          style={[styles.sheet, isNarrow && styles.sheetNarrow]}
        >
          {actionContent}
        </SafeAreaView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  mobilePage: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  mobileScroll: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  mobileScrollContent: {
    flexGrow: 1,
    backgroundColor: COLORS.surface,
  },
  mobileHeroWrap: {
    width: '100%',
    aspectRatio: 3 / 2,
    backgroundColor: '#CBEAE3',
    overflow: 'hidden',
  },
  mobileHeroImg: {
    width: '100%',
    height: '100%',
  },
  sheet: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -24,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 24,
  },
  sheetNarrow: {
    paddingHorizontal: 16,
    paddingTop: 22,
  },

  wideScroll: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  widePage: {
    flexGrow: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  widePageShort: {
    padding: 16,
  },
  wideCard: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 1120,
    minHeight: 540,
    backgroundColor: COLORS.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.06,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  wideCardShort: {
    minHeight: 460,
    borderRadius: 22,
  },
  wideHeroCol: {
    flex: 1.15,
    backgroundColor: '#CBEAE3',
  },
  wideHeroImg: {
    width: '100%',
    height: '100%',
  },
  wideActionCol: {
    flex: 0.85,
    backgroundColor: COLORS.surface,
  },
  wideActionInner: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 44,
    paddingVertical: 36,
  },
  wideActionInnerShort: {
    paddingHorizontal: 32,
    paddingVertical: 22,
  },

  copyBlock: {
    gap: 20,
  },
  copyBlockWide: {
    gap: 22,
  },
  copyBlockShort: {
    gap: 14,
  },
  headlineWrap: {
    gap: 10,
  },
  headline: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.9,
  },
  headlineWide: {
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -1,
  },
  headlineShort: {
    fontSize: 32,
    lineHeight: 36,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.textSecondary,
  },
  actions: {
    gap: 12,
    marginTop: 4,
  },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    minHeight: 54,
    borderRadius: RADIUS.md,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  authRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryBtnNarrow: {
    paddingHorizontal: 8,
  },
  secondaryBtnText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryBtnTextNarrow: {
    fontSize: 13.5,
  },
  demoLink: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: RADIUS.md,
  },
  demoLinkText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  footnote: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
});
