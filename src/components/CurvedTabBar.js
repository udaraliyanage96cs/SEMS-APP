import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';

const BAR_HEIGHT = 64;
const CIRCLE_SIZE = 44;
const TOP_OVERHANG = 20;
const SIDE_PADDING = 18;
const NOTCH_HALF_WIDTH = 38;
const CUTOUT_RADIUS = 27;

const TAB_ICONS = {
  JobsTab: { active: 'briefcase', inactive: 'briefcase-outline' },
  WorkDoneTab: { active: 'checkmark-done-circle', inactive: 'checkmark-done-circle-outline' },
  PurchaseOrdersTab: { active: 'cart', inactive: 'cart-outline' },
  BankBalanceTab: { active: 'wallet', inactive: 'wallet-outline' },
  AttendanceTab: { active: 'barcode', inactive: 'barcode-outline' },
  ProfileTab: { active: 'person', inactive: 'person-outline' },
};

export default function CurvedTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(Dimensions.get('window').width - 28);
  const tabCount = state.routes.length || 1;
  const innerWidth = Math.max(barWidth - SIDE_PADDING * 2, 100);
  const tabWidth = innerWidth / tabCount;

  const getTabCenter = (index, width) => {
    const usable = Math.max(width - SIDE_PADDING * 2, 100);
    return SIDE_PADDING + (usable / tabCount) * (index + 0.5);
  };
  const animX = useRef(new Animated.Value(getTabCenter(state.index, barWidth))).current;

  useEffect(() => {
    const targetX = getTabCenter(state.index, barWidth);
    Animated.spring(animX, {
      toValue: targetX,
      useNativeDriver: true,
      tension: 68,
      friction: 11,
    }).start();
  }, [state.index, barWidth, tabCount, animX]);

  const notchCenter = barWidth;
  const pathData = [
    `M 0 0`,
    `L ${notchCenter - NOTCH_HALF_WIDTH} 0`,
    `C ${notchCenter - 29} 0, ${notchCenter - 27} 4, ${notchCenter - 26} 10`,
    `A ${CUTOUT_RADIUS} ${CUTOUT_RADIUS} 0 0 0 ${notchCenter + 26} 10`,
    `C ${notchCenter + 27} 4, ${notchCenter + 29} 0, ${notchCenter + NOTCH_HALF_WIDTH} 0`,
    `L ${barWidth * 2} 0`,
    `L ${barWidth * 2} ${BAR_HEIGHT}`,
    `L 0 ${BAR_HEIGHT}`,
    `Z`,
  ].join(' ');

  const svgTranslateX = Animated.subtract(animX, barWidth);
  const circleTranslateX = Animated.subtract(animX, CIRCLE_SIZE / 2);

  const activeRoute = state.routes[state.index];
  const activeIcons = TAB_ICONS[activeRoute?.name] || { active: 'ellipse', inactive: 'ellipse-outline' };

  return (
    <View
      style={[
        styles.outerWrapper,
        { paddingBottom: Math.max(insets.bottom, 10) },
      ]}
    >
      <View
        style={styles.barContainer}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - barWidth) > 1) {
            setBarWidth(w);
          }
        }}
      >
        {/* Curved SVG Bar */}
        <View style={styles.svgClip}>
          <Animated.View
            style={{
              width: barWidth * 2,
              height: BAR_HEIGHT,
              transform: [{ translateX: svgTranslateX }],
            }}
          >
            <Svg width={barWidth * 2} height={BAR_HEIGHT}>
              <Path d={pathData} fill={COLORS.primary} />
            </Svg>
          </Animated.View>
        </View>

        {/* Floating Active Circle */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activeCircle,
            { transform: [{ translateX: circleTranslateX }] },
          ]}
        >
          <Ionicons name={activeIcons.active} size={22} color={COLORS.white} />
        </Animated.View>

        {/* Tab Touch Targets */}
        <View style={styles.tabsRow}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const label = options.title ?? route.name;
            const isFocused = state.index === index;
            const icons = TAB_ICONS[route.name] || { active: 'ellipse', inactive: 'ellipse-outline' };

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                onPress={onPress}
                onLongPress={onLongPress}
                style={[styles.tabButton, { width: tabWidth }]}
                activeOpacity={0.8}
              >
                {!isFocused && (
                  <Ionicons
                    name={icons.inactive}
                    size={21}
                    color="rgba(255, 255, 255, 0.68)"
                  />
                )}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    isFocused ? styles.tabLabelActive : styles.tabLabelInactive,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  barContainer: {
    height: BAR_HEIGHT + TOP_OVERHANG,
    justifyContent: 'flex-end',
  },
  svgClip: {
    position: 'absolute',
    top: TOP_OVERHANG,
    left: 0,
    right: 0,
    height: BAR_HEIGHT,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    overflow: 'hidden',
  },
  activeCircle: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: COLORS.primaryDark,
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
  tabsRow: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIDE_PADDING,
  },
  tabButton: {
    height: BAR_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 8,
    gap: 3,
  },
  tabLabel: {
    fontSize: 10,
    letterSpacing: 0.2,
  },
  tabLabelActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  tabLabelInactive: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontWeight: '500',
  },
});
