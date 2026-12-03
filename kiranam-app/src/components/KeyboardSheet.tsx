import React from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Bottom sheet for a <Modal transparent> that holds a text field. When the
// keyboard opens, the whole sheet sits directly on top of it: the avoiding view
// pads the bottom by exactly the keyboard's height, once. (Pairing a sticky view
// with a KeyboardAwareScrollView moved it twice, which cut off the top of the
// sheet and left a gap above the keyboard.)
//
// The content only scrolls when it is genuinely taller than the space left
// above the keyboard; short sheets like Delete Account never scroll.
export function KeyboardSheet({
  children,
  contentStyle,
}: {
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardOpen = useKeyboardState((s) => s.isVisible);
  const keyboardHeight = useKeyboardState((s) => s.height);

  // Room for the sheet: the screen minus the keyboard (when open) and the
  // status bar area, with a little air at the top.
  const maxHeight = Math.min(windowHeight * 0.85, windowHeight - (keyboardOpen ? keyboardHeight : 0) - insets.top - 24);

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
      <View style={styles.sheet}>
        <ScrollView
          style={{ maxHeight }}
          contentContainerStyle={[
            styles.content,
            contentStyle,
            // The home-indicator / nav-bar space is hidden behind the keyboard
            // while it is open, so it isn't added then.
            { paddingBottom: keyboardOpen ? 16 : 24 + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12,12,13,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  content: {
    padding: 24,
  },
});
