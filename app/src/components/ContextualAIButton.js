import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from '../hooks/useTranslation';

/**
 * Reusable mobile contextual "Ask GramSathi AI" trigger button.
 * Navigates to GramSathi screen with initialPrompt, autoStartVoice, and passedPageContext.
 */
const ContextualAIButton = ({
  contextModule,
  contextId = null,
  contextLabel = '',
  suggestedPrompt = '',
  autoStartVoice = false,
  label,
  compact = false,
  style,
}) => {
  const navigation = useNavigation();
  const { t } = useTranslation();

  const handlePress = () => {
    navigation.navigate('GramSathi', {
      initialPrompt: suggestedPrompt,
      autoStartVoice,
      passedPageContext: {
        module: contextModule,
        entity_id: contextId || undefined,
        label: contextLabel || contextModule,
      },
    });
  };

  const buttonLabel = label || t('ai.ask_gramsathi', 'Ask GramSathi AI');

  return (
    <TouchableOpacity
      style={[styles.button, compact && styles.buttonCompact, style]}
      onPress={handlePress}
      activeOpacity={0.85}
    >
      <MaterialCommunityIcons
        name="robot-happy-outline"
        size={compact ? 15 : 17}
        color="#FFFFFF"
      />
      <Text style={[styles.text, compact && styles.textCompact]} numberOfLines={1}>
        {buttonLabel}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    elevation: 2,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  buttonCompact: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  textCompact: {
    fontSize: 11.5,
  },
});

export default ContextualAIButton;

