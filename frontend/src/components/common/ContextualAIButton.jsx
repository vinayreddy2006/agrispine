import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';

/**
 * Reusable contextual "Ask GramSathi AI" trigger button.
 * Navigates to /ai-chat with pre-filled prompt, optional voice auto-start, and structured page context.
 */
const ContextualAIButton = ({
  contextModule,
  contextId = null,
  contextLabel = '',
  suggestedPrompt = '',
  autoStartVoice = false,
  label,
  variant = 'pill', // 'pill' | 'compact' | 'card'
  className = '',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const handlePress = () => {
    navigate('/ai-chat', {
      state: {
        initialPrompt: suggestedPrompt,
        autoStartVoice,
        passedPageContext: {
          module: contextModule,
          entity_id: contextId || undefined,
          label: contextLabel || contextModule,
          source_path: location.pathname,
        },
      },
    });
  };

  const buttonLabel = label || t('ai.ask_gramsathi', 'Ask GramSathi AI');

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={handlePress}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60 text-xs font-bold whitespace-nowrap shrink-0 transition-all shadow-sm ${className}`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        <span>{buttonLabel}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handlePress}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 shadow-sm hover:shadow-md transition-all ${className}`}
    >
      <Sparkles className="w-4 h-4 shrink-0" />
      <span>{buttonLabel}</span>
    </button>
  );
};

export default ContextualAIButton;

