import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { KeyboardSheet } from '@/components/KeyboardSheet';
import { X } from 'lucide-react-native';
import { validateReferralCode } from '@/utils/validators';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';


interface EditReferralCodeModalProps {
  visible: boolean;
  onClose: () => void;
  currentCode: string;
  onSave: (code: string) => Promise<{ error: string | null }>;
}

export function EditReferralCodeModal({ visible, onClose, currentCode, onSave }: EditReferralCodeModalProps) {
  const [code, setCode] = useState(currentCode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Reload the saved code each time the sheet opens (adjusting state while
  // rendering, keyed on the visibility change, rather than in an effect).
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setCode(currentCode);
      setError('');
    }
  }

  const handleChange = (text: string) => {
    // Keep it constrained to what the backend will normalize to, so the
    // preview the coordinator sees while typing matches what actually saves.
    setCode(text.toUpperCase().replace(/[^A-Z0-9]/g, ''));
    if (error) setError('');
  };

  const handleSave = async () => {
    const codeError = validateReferralCode(code, { required: true });
    if (codeError) {
      setError(codeError);
      return;
    }
    if (code === currentCode) {
      onClose();
      return;
    }
    setSaving(true);
    const { error: saveError } = await onSave(code);
    setSaving(false);
    if (saveError) {
      setError(saveError);
      return;
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardSheet>
            <View style={styles.header}>
              <Text style={styles.title}>Edit Referral Code</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeButton} activeOpacity={0.7}>
                <X size={18} color="#7A756E" />
              </TouchableOpacity>
            </View>

            <Text style={styles.hint}>
              Letters and numbers only, 4-20 characters. New members enter this code when signing up.
            </Text>

            <Input
              label="Referral Code"
              value={code}
              onChangeText={handleChange}
              placeholder="YOURCODE"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={20}
              error={error}
              inputStyle={styles.codeInputText}
            />

            <Button
              title="Save Changes"
              onPress={handleSave}
              loading={saving}
              style={styles.saveButton}
            />

            <TouchableOpacity style={styles.cancelButton} onPress={onClose} activeOpacity={0.7}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
      </KeyboardSheet>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    fontSize: 19,
    color: '#0C0C0D',
    letterSpacing: -0.4,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F9F8F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    fontFamily: 'Inter',
    fontSize: 12.5,
    lineHeight: 18,
    color: '#7A756E',
    marginBottom: 20,
  },
  // The referral code itself keeps a distinct bold/letter-spaced treatment
  // (it's a code people read character-by-character), applied via Input's
  // inputStyle override on top of the shared filled-input shape.
  codeInputText: {
    fontFamily: 'Inter-Bold',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  saveButton: {
    marginTop: 20,
    marginBottom: 10,
  },
  cancelButton: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontFamily: 'Inter-SemiBold',
    fontWeight: '600',
    fontSize: 14,
    color: '#0C0C0D',
  },
});
