import { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard, Platform } from "react-native";

const SHOW_EVENT = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const HIDE_EVENT = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

// The KeyboardAwareScrollView brings the focused input up while the keyboard
// animates in, so the first measurement can be taken before it settles.
const SETTLE_DELAY = 350;

/**
 * Keeps a block of content (a search results list) fully above the keyboard.
 *
 * The screen must ALSO give its KeyboardAwareScrollView a large `bottomOffset`
 * (from `getSearchBottomOffset()`) so the focused input is parked high enough for
 * the results to fit underneath it. This hook then shrinks the list to whatever
 * room is actually left between the top of the list and the top of the keyboard,
 * so it can never spill behind the keyboard - on small screens or when there is
 * not enough scroll room to push the input up.
 *
 * Usage:
 *   const { containerRef, onContainerLayout, maxHeight, remeasure } =
 *     useResultsAboveKeyboard();
 *   ...
 *   <View ref={containerRef} onLayout={onContainerLayout} style={{ marginVertical: 10 }}>
 *     <ScrollView style={{ maxHeight: maxHeight }}> ...results... </ScrollView>
 *   </View>
 *   // call remeasure() from the search input's onFocus
 *
 * @param {number} defaultMax List height used while the keyboard is hidden.
 * @param {number} minMax     Smallest height we ever shrink to (list stays scrollable).
 * @param {number} bottomGap  Breathing room kept between the list and the keyboard.
 */
export const useResultsAboveKeyboard = ({
  defaultMax = 320,
  minMax = 120,
  bottomGap = 16,
} = {}) => {
  const containerRef = useRef(null);
  // Top of the keyboard in window coordinates, or null while it is hidden
  const keyboardTopRef = useRef(null);
  const settleTimerRef = useRef(null);
  const [maxHeight, setMaxHeight] = useState(defaultMax);

  const measure = useCallback(() => {
    const node = containerRef.current;
    const keyboardTop = keyboardTopRef.current;
    if (!node || keyboardTop == null || typeof node.measureInWindow !== "function") {
      return;
    }

    node.measureInWindow((_x, y) => {
      if (typeof y !== "number" || Number.isNaN(y)) return;
      // Same frame of reference react-native-keyboard-controller uses for its own
      // scrolling: window coordinates, keyboard overlaying the bottom of the window.
      const available = keyboardTop - y - bottomGap;
      const next =
        available >= minMax ? Math.min(defaultMax, Math.round(available)) : minMax;
      setMaxHeight((prev) => (prev === next ? prev : next));
    });
  }, [defaultMax, minMax, bottomGap]);

  // Fires on mount and whenever the layout above the list changes (e.g. a newly
  // selected service adds a tag), which moves the list and changes the free space.
  const onContainerLayout = useCallback(() => {
    measure();
  }, [measure]);

  // For focus changes: the keyboard is already open, so no keyboard event fires,
  // but the scroll view still repositions the input. Measure now and once more
  // after it has settled.
  const remeasure = useCallback(() => {
    measure();
    clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(measure, SETTLE_DELAY);
  }, [measure]);

  useEffect(() => () => clearTimeout(settleTimerRef.current), []);

  useEffect(() => {
    const onShow = (event) => {
      const keyboardHeight = event?.endCoordinates?.height || 0;
      // Edge-to-edge (KeyboardProvider) means the window never resizes, so the
      // keyboard top is simply the bottom of the window minus the keyboard height.
      keyboardTopRef.current = keyboardHeight
        ? Dimensions.get("window").height - keyboardHeight
        : null;
      remeasure();
    };

    const onHide = () => {
      keyboardTopRef.current = null;
      clearTimeout(settleTimerRef.current);
      setMaxHeight((prev) => (prev === defaultMax ? prev : defaultMax));
    };

    const showSubscription = Keyboard.addListener(SHOW_EVENT, onShow);
    const hideSubscription = Keyboard.addListener(HIDE_EVENT, onHide);

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
      clearTimeout(settleTimerRef.current);
    };
  }, [remeasure, defaultMax]);

  return { containerRef, onContainerLayout, maxHeight, remeasure };
};

/**
 * bottomOffset for a screen whose focused input has a results list under it.
 * Large enough that the whole default-height list fits below the input, but
 * capped so the input can never be pushed off the top of a short screen.
 */
export const getSearchBottomOffset = () => {
  const windowHeight = Dimensions.get("window").height;
  return Math.min(360, Math.max(240, Math.round(windowHeight * 0.45)));
};
