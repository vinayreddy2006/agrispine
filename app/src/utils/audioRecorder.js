import { Platform, Linking, Alert } from 'react-native';

// Dynamically load expo-audio (Expo SDK 58+ audio engine)
let ExpoAudio = null;
try {
  ExpoAudio = require('expo-audio');
} catch (e) {
  ExpoAudio = null;
}

/**
 * Check if audio recording is supported in the current runtime
 */
export const isAudioRecordingSupported = () => {
  return !!ExpoAudio;
};

let activeRecorder = null;

/**
 * Check and request microphone permissions with friendly alerts and deep link to Settings
 */
export const requestMicrophonePermission = async () => {
  try {
    if (ExpoAudio && typeof ExpoAudio.requestRecordingPermissionsAsync === 'function') {
      const response = await ExpoAudio.requestRecordingPermissionsAsync();
      return {
        granted: response.granted,
        status: response.status,
        canAskAgain: response.canAskAgain,
      };
    }

    return {
      granted: false,
      status: 'unsupported',
      canAskAgain: false,
    };
  } catch (error) {
    console.warn('[AudioRecorder] Permission request failed:', error);
    return {
      granted: false,
      status: 'error',
      canAskAgain: false,
      error,
    };
  }
};

/**
 * Prompt user when microphone permission is denied, offering direct navigation to App Settings
 */
export const promptPermissionDenied = () => {
  Alert.alert(
    'Microphone Access Required',
    'GramSathi AI needs microphone access to listen to your voice query. Please enable microphone permission in device settings.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Open Settings',
        onPress: () => {
          if (Platform.OS === 'android' || Platform.OS === 'ios') {
            Linking.openSettings().catch(() => {
              Alert.alert('Notice', 'Please open your phone Settings > Apps > AgriSpine > Permissions and enable Microphone.');
            });
          }
        },
      },
    ]
  );
};

/**
 * Start native audio recording
 * Returns { success: boolean, error?: string, permissionDenied?: boolean }
 */
export const startRecording = async () => {
  // 1. Ensure any previous recording is cleaned up
  await cancelRecording();

  // 2. Verify permission
  const perm = await requestMicrophonePermission();
  if (!perm.granted) {
    if (perm.status === 'unsupported') {
      Alert.alert('Unsupported', 'Audio recording module is not available in this runtime.');
    } else {
      promptPermissionDenied();
    }
    return { success: false, permissionDenied: true };
  }

  // 3. Start recording with expo-audio
  if (ExpoAudio) {
    try {
      if (typeof ExpoAudio.setAudioModeAsync === 'function') {
        await ExpoAudio.setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        }).catch((e) => console.log('[AudioRecorder] setAudioModeAsync notice:', e));
      }

      const AudioModule = ExpoAudio.AudioModule || (ExpoAudio.default && ExpoAudio.default.AudioModule);
      const presets = ExpoAudio.RecordingPresets || {};
      const options = presets.HIGH_QUALITY || {};

      let recorder = null;
      if (AudioModule && AudioModule.AudioRecorder) {
        recorder = new AudioModule.AudioRecorder(options);
      } else if (typeof ExpoAudio.AudioRecorder === 'function') {
        recorder = new ExpoAudio.AudioRecorder(options);
      }

      if (recorder) {
        if (typeof recorder.prepareToRecordAsync === 'function') {
          await recorder.prepareToRecordAsync();
        }
        if (typeof recorder.record === 'function') {
          recorder.record();
        } else if (typeof recorder.start === 'function') {
          recorder.start();
        }

        activeRecorder = recorder;
        return { success: true, engine: 'expo-audio' };
      }
    } catch (err) {
      console.warn('[AudioRecorder] expo-audio start failed:', err);
      Alert.alert('Recording Error', 'Unable to initialize microphone recording: ' + (err.message || 'Unknown error'));
      return { success: false, error: err.message };
    }
  }

  Alert.alert('Unsupported', 'Audio recording is not supported in this runtime.');
  return { success: false, error: 'No compatible recording engine found' };
};

/**
 * Stop active recording and return the recorded audio URI
 * Returns { success: boolean, uri?: string, error?: string }
 */
export const stopRecording = async () => {
  if (!activeRecorder) {
    return { success: false, error: 'No active recording found' };
  }

  try {
    let uri = null;
    if (typeof activeRecorder.stop === 'function') {
      await activeRecorder.stop();
    }
    uri = activeRecorder.uri;
    activeRecorder = null;

    if (!uri) {
      return { success: false, error: 'Recording produced no audio URI' };
    }

    return {
      success: true,
      uri,
    };
  } catch (err) {
    console.error('[AudioRecorder] Stop recording error:', err);
    activeRecorder = null;
    return { success: false, error: err.message };
  }
};

/**
 * Cancel and discard active recording cleanly
 */
export const cancelRecording = async () => {
  if (!activeRecorder) return;

  try {
    if (typeof activeRecorder.stop === 'function') {
      await activeRecorder.stop();
    }
  } catch (e) {
    // Ignore cleanup errors during cancel
  } finally {
    activeRecorder = null;
  }
};

export default {
  isAudioRecordingSupported,
  requestMicrophonePermission,
  promptPermissionDenied,
  startRecording,
  stopRecording,
  cancelRecording,
};
