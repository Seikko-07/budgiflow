// ---------------------------------------------------------------------------
// CHAT SCREEN – ask the budgeting assistant by typing or by voice.
// Typed and spoken questions share one conversation.
// ---------------------------------------------------------------------------
import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useHeaderHeight } from '@react-navigation/elements';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';

import { TabParamList } from '../navigation/AppNavigator';
import Ceddy from '../components/Ceddy';
import VoiceScreen from '../components/VoiceScreen';
import { ASSISTANT_NAME } from '../assistant';
import { getUserProfile } from '../database/db';
import { getAIAdvice, prepareAssistant } from '../services/aiService';
import { colors, fonts, spacing } from '../styles/theme';

type Props = BottomTabScreenProps<TabParamList, 'Chat'>;

interface Message {
  id: number;
  from: 'user' | 'assistant' | 'error';
  text: string;
}

const SUGGESTIONS = ['How much can I spend today?', 'Am I overspending?', 'Help me save for next month'];

export default function ChatScreen({ navigation }: Props) {
  const headerHeight = useHeaderHeight();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [name, setName] = useState('');
  const listRef = useRef<FlatList<Message>>(null);
  const nextId = useRef(0);

  const started = messages.length > 0;

  useFocusEffect(
    useCallback(() => {
      getUserProfile().then((profile) => setName(profile?.username ?? ''));
    }, [])
  );

  // The greeting already says the name, so the header shows it once the chat starts.
  useLayoutEffect(() => {
    navigation.setOptions({ headerTitle: started ? ASSISTANT_NAME : '' });
  }, [navigation, started]);

  function add(from: Message['from'], text: string) {
    setMessages((prev) => [...prev, { id: nextId.current++, from, text }]);
  }

  // Shows the answer sentence by sentence, as it arrives.
  async function ask(question: string, voice: boolean, onSentence?: (sentence: string) => void) {
    add('user', question);
    const id = nextId.current++;
    let text = '';
    const show = (value: string) => {
      text = value;
      setMessages((prev) =>
        prev.some((m) => m.id === id)
          ? prev.map((m) => (m.id === id ? { ...m, text } : m))
          : [...prev, { id, from: 'assistant', text }]
      );
    };
    const reply = await getAIAdvice(question, voice, (sentence) => {
      show(`${text} ${sentence}`.trim());
      onSentence?.(sentence);
    });
    show(reply);
    return reply;
  }

  async function askByText(text: string) {
    const question = text.trim();
    if (!question || loading) return;
    setInput('');
    setLoading(true);
    try {
      await ask(question, false);
    } catch (e) {
      add('error', e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const canSend = input.trim().length > 0 && !loading;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding" keyboardVerticalOffset={headerHeight}>
      {!started ? (
        <View style={styles.start}>
          <View style={styles.intro}>
            <Ceddy size={124} lively />
            <Text style={styles.greeting}>{name ? `Hi ${name}, I'm ${ASSISTANT_NAME}` : `Hi, I'm ${ASSISTANT_NAME}`}</Text>
            <Text style={styles.introNote}>Ask me anything about your money.</Text>
          </View>
          {SUGGESTIONS.map((s) => (
            <TouchableOpacity key={s} style={styles.suggestion} onPress={() => askByText(s)} activeOpacity={0.6}>
              <Text style={styles.suggestionText}>{s}</Text>
              <Feather name="chevron-right" size={18} color={colors.muted} />
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => String(m.id)}
          renderItem={({ item }) =>
            item.from === 'user' ? (
              <View style={[styles.bubble, styles.user]}>
                <Text style={[styles.bubbleText, { color: colors.onPrimary }]}>{item.text}</Text>
              </View>
            ) : (
              <View style={styles.fromCeddy}>
                <Ceddy size={36} />
                <View style={[styles.bubble, styles[item.from]]}>
                  <Text style={[styles.bubbleText, item.from === 'error' && { color: colors.danger }]}>{item.text}</Text>
                </View>
              </View>
            )
          }
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm + 4 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={
            loading && messages[messages.length - 1].from === 'user' ? (
              <View style={styles.fromCeddy} accessibilityLabel={`${ASSISTANT_NAME} is thinking`}>
                <Ceddy size={36} thinking />
                <View style={[styles.bubble, styles.assistant]}>
                  <Text style={[styles.bubbleText, { color: colors.textSecondary }]}>Checking your budget</Text>
                </View>
              </View>
            ) : null
          }
        />
      )}

      <View style={styles.bar}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          onFocus={() => prepareAssistant(false)} // connect while the student types
          placeholder={`Ask ${ASSISTANT_NAME}`}
          placeholderTextColor={colors.muted}
          onSubmitEditing={() => askByText(input)}
          returnKeyType="send"
        />
        <TouchableOpacity
          style={[styles.round, { backgroundColor: canSend ? colors.primary : colors.accent }]}
          onPress={() => (canSend ? askByText(input) : setVoiceOpen(true))}
          disabled={loading}
          activeOpacity={0.85}
          accessibilityLabel={canSend ? 'Send' : `Talk to ${ASSISTANT_NAME}`}
        >
          <Feather name={canSend ? 'arrow-up' : 'mic'} size={20} color={canSend ? colors.onPrimary : colors.primary} />
        </TouchableOpacity>
      </View>

      <VoiceScreen visible={voiceOpen} onClose={() => setVoiceOpen(false)} onAsk={(question, onSentence) => ask(question, true, onSentence)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  start: { flex: 1, paddingHorizontal: spacing.lg },
  intro: { flex: 1, justifyContent: 'center' },
  fromCeddy: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  greeting: { fontFamily: fonts.heading, fontSize: 40, lineHeight: 46, letterSpacing: -1, color: colors.primary, marginTop: spacing.md },
  introNote: { fontSize: 18, color: colors.textSecondary, marginTop: spacing.sm },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  suggestionText: { fontSize: 16, color: colors.text },
  bubble: { maxWidth: '86%', flexShrink: 1, borderRadius: 20, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 4 },
  user: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  assistant: { alignSelf: 'flex-start', backgroundColor: colors.accentLight, borderBottomLeftRadius: 6 },
  error: { alignSelf: 'flex-start', backgroundColor: colors.dangerLight, borderBottomLeftRadius: 6 },
  bubbleText: { fontSize: 16, lineHeight: 23, color: colors.text },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 4 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    borderRadius: 25,
    backgroundColor: colors.accentLight,
    paddingHorizontal: spacing.md + 4,
    fontSize: 16,
    color: colors.text,
  },
  round: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
