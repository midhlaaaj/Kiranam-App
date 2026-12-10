// Razorpay is linked on Android only. The iOS app takes no payments (they
// happen on kiranam.online), so the native SDK must not be in the iOS binary.
module.exports = {
  dependencies: {
    'react-native-razorpay': {
      platforms: { ios: null },
    },
  },
};
