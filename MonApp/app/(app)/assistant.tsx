/**
 * Assistant Oheve — le bot IA du couple.
 *
 * Ouvert depuis : la barre « Demande à Oheve » de l'Accueil, le bouton +,
 * la conversation épinglée de Messages, et les boutons « Aide IA » de
 * Budget / Invités / Plan de table (paramètre `screen`).
 * Paramètre `q` : question envoyée tout de suite (suggestions de l'Accueil).
 *
 * Le bot n'écrit jamais rien lui-même : il PROPOSE (carte « Ajouter / Pas
 * maintenant ») et c'est cet écran qui ajoute, via les stores habituels,
 * après confirmation.
 */
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Platform, Pressable,
  ScrollView, StyleSheet, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThumbImage } from '@/components/thumb-image';
import { ThemedText } from '@/components/themed-text';
import { C } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { addExpense } from '@/lib/budget-store';
import { assistantSuggestions } from '@/lib/assistant-suggestions';
import { isWedding } from '@/lib/event-type';
import { useKeyboardOverlap } from '@/lib/use-keyboard-overlap';
import { addGuests, loadGuests } from '@/lib/guests-store';
import { categoryLabel } from '@/lib/presta-categories';
import { getTodoTasks, loadTodoTasks, setTodoTasks } from '@/lib/todo-store';
import {
  clearAiHistory, fetchAiHistory, setAiActionStatus, streamAiChat,
  type AiMessage, type PrestataireCard, type ProposedAction, type UiEvent,
} from '@/services/ai';

type Row = AiMessage & {
  key: string;
  streaming?: boolean;
  statusText?: string | null;
  error?: { message: string; code?: string; question: string } | null;
};

const fmtEuro = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const fmtDate = (iso?: string) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

// ── Texte enrichi minimal : **gras** et listes « - » ─────────────────────────
function RichText({ text, style }: { text: string; style: object }) {
  const lines = text.replace(/\r/g, '').split('\n');
  return (
    <View style={{ gap: 2 }}>
      {lines.map((raw, i) => {
        if (!raw.trim()) return <View key={i} style={{ height: 6 }} />;
        const bullet = /^\s*([-*•]|\d+[.)])\s+/.exec(raw);
        const body = bullet ? raw.slice(bullet[0].length) : raw.replace(/^#+\s*/, '');
        const parts = body.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
        const inner = parts.map((p, j) =>
          p.startsWith('**') && p.endsWith('**')
            ? <ThemedText key={j} style={[style, styles.bold]}>{p.slice(2, -2)}</ThemedText>
            : <ThemedText key={j} style={style}>{p}</ThemedText>,
        );
        if (!bullet) return <ThemedText key={i} style={style}>{inner}</ThemedText>;
        const mark = /\d/.test(bullet[1]) ? bullet[1] : '•';
        return (
          <View key={i} style={styles.bulletRow}>
            <ThemedText style={[style, styles.bulletMark]}>{mark}</ThemedText>
            <ThemedText style={[style, { flex: 1 }]}>{inner}</ThemedText>
          </View>
        );
      })}
    </View>
  );
}

// ── Cartes prestataires ──────────────────────────────────────────────────────
function PrestaCards({ items }: { items: PrestataireCard[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickScroll} contentContainerStyle={styles.cardsRow}>
      {items.map((p) => (
        <Pressable
          key={p.id}
          style={({ pressed }) => [styles.prestaCard, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/(app)/providers/${p.user_id}` as never)}
          accessibilityLabel={`Ouvrir la fiche de ${p.business_name}`}
        >
          <View style={styles.prestaImgWrap}>
            {p.cover_url ? (
              <ThumbImage source={{ uri: p.cover_url }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <ThemedText style={styles.prestaInitial}>{p.business_name.charAt(0).toUpperCase()}</ThemedText>
            )}
            {p.is_partner && (
              <View style={styles.partnerBadge}>
                <ThemedText style={styles.partnerTxt}>Partenaire</ThemedText>
              </View>
            )}
          </View>
          <View style={styles.prestaBody}>
            <ThemedText style={styles.prestaName} numberOfLines={1}>{p.business_name}</ThemedText>
            <ThemedText style={styles.prestaMeta} numberOfLines={1}>
              {p.rating && p.reviews_count > 0
                ? `${p.rating.toFixed(1).replace('.', ',')} ★ · ${p.reviews_count} avis`
                : "Pas encore d'avis"}
            </ThemedText>
            <ThemedText style={styles.prestaMeta} numberOfLines={1}>
              {[p.location_city || categoryLabel(p.category), p.price_min ? `dès ${fmtEuro(p.price_min)}` : null].filter(Boolean).join(' · ')}
            </ThemedText>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ── Carte « Ajouter / Pas maintenant » ───────────────────────────────────────
function ActionCard({
  action, status, busy, canAct, onConfirm, onDismiss,
}: {
  action: ProposedAction;
  status: 'pending' | 'done' | 'dismissed';
  busy: boolean;
  canAct: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const n = action.items.length;
  const title = action.type === 'add_todo'
    ? `Ajouter ${n > 1 ? `ces ${n} tâches` : 'cette tâche'} à votre liste ?`
    : action.type === 'add_expense'
      ? `Ajouter ${n > 1 ? `ces ${n} dépenses` : 'cette dépense'} au budget ?`
      : `Ajouter ${n > 1 ? `ces ${n} invités` : 'cet invité'} ?`;
  const icon = action.type === 'add_todo' ? 'checkbox-outline' : action.type === 'add_expense' ? 'wallet-outline' : 'person-add-outline';
  return (
    <View style={styles.actionCard}>
      <View style={styles.actionHead}>
        <Ionicons name={icon} size={16} color={C.saugeDark} />
        <ThemedText style={styles.actionTitle}>{title}</ThemedText>
      </View>
      {action.items.map((it, i) => {
        const detail = action.type === 'add_todo'
          ? fmtDate(it.due_date) ? `avant le ${fmtDate(it.due_date)}` : null
          : action.type === 'add_expense'
            ? `${fmtEuro(it.amount ?? 0)}${it.category ? ` · ${it.category}` : ''}`
            : [it.guest_count && it.guest_count > 1 ? `${it.guest_count} pers.` : null, it.category].filter(Boolean).join(' · ') || null;
        return (
          <View key={i} style={styles.actionItem}>
            <ThemedText style={styles.actionDot}>•</ThemedText>
            <ThemedText style={styles.actionItemTxt}>
              {it.title}
              {detail ? <ThemedText style={styles.actionDetail}>{`  ${detail}`}</ThemedText> : null}
            </ThemedText>
          </View>
        );
      })}
      {status === 'pending' ? (
        <View style={styles.actionBtns}>
          <Pressable
            style={[styles.btnPrimary, (!canAct || busy) && { opacity: 0.5 }]}
            onPress={onConfirm}
            disabled={!canAct || busy}
            accessibilityLabel="Ajouter"
          >
            {busy ? <ActivityIndicator size="small" color="#fff" /> : <ThemedText style={styles.btnPrimaryTxt}>Ajouter</ThemedText>}
          </Pressable>
          <Pressable style={[styles.btnGhost, (!canAct || busy) && { opacity: 0.5 }]} onPress={onDismiss} disabled={!canAct || busy}>
            <ThemedText style={styles.btnGhostTxt}>Pas maintenant</ThemedText>
          </Pressable>
        </View>
      ) : (
        <View style={styles.actionDone}>
          <Ionicons name={status === 'done' ? 'checkmark-circle' : 'close-circle-outline'} size={16} color={status === 'done' ? C.saugeDark : C.textLight} />
          <ThemedText style={styles.actionDoneTxt}>{status === 'done' ? 'Ajouté' : 'Pas ajouté'}</ThemedText>
        </View>
      )}
    </View>
  );
}

/** Écrit l'action confirmée dans les stores de l'appli. Renvoie un message de confirmation. */
async function applyAction(action: ProposedAction): Promise<string> {
  if (action.type === 'add_todo') {
    await loadTodoTasks();
    const existing = new Set(getTodoTasks().map((t) => t.title.trim().toLowerCase()));
    const stamp = Date.now();
    const fresh = action.items
      .filter((it) => !existing.has(it.title.trim().toLowerCase()))
      .map((it, i) => ({
        id: `ai-${stamp}-${i}`,
        title: it.title,
        category: it.category || 'Assistant',
        done: false,
        status: 'todo' as const,
        ...(it.due_date ? { dueDate: it.due_date } : {}),
      }));
    if (fresh.length) setTodoTasks([...getTodoTasks(), ...fresh]);
    return fresh.length === 0 ? 'Ces tâches sont déjà dans votre liste.' : `${fresh.length} tâche${fresh.length > 1 ? 's' : ''} ajoutée${fresh.length > 1 ? 's' : ''}.`;
  }
  if (action.type === 'add_expense') {
    for (const it of action.items) {
      addExpense({ categoryKey: it.category || 'salle', amount: it.amount ?? 0, type: 'depense', note: it.title });
    }
    return `${action.items.length} dépense${action.items.length > 1 ? 's' : ''} ajoutée${action.items.length > 1 ? 's' : ''} au budget.`;
  }
  await loadGuests();
  const added = await addGuests(action.items.map((it) => ({
    id: '',
    name: it.title,
    guestCount: it.guest_count ?? 1,
    status: 'confirmed' as const,
    group: it.category || 'Ajout assistant',
  })));
  return added === 0 ? 'Ces invités sont déjà dans votre liste.' : `${added} invité${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''}.`;
}

export default function AssistantScreen() {
  const insets = useSafeAreaInsets();
  const { attach: kbAttach, overlap: kbOverlap, open: kbOpen } = useKeyboardOverlap();
  const { user, refreshAccessToken } = useAuth();
  const params = useLocalSearchParams<{ q?: string; screen?: string }>();
  const screen = typeof params.screen === 'string' ? params.screen : null;

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [premium, setPremium] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const autoSent = useRef(false);

  const suggestions = useMemo(() => assistantSuggestions(user?.event_type, screen), [user?.event_type, screen]);

  const load = useCallback(async () => {
    if (!user?.accessToken) return;
    setLoadError(null);
    const res = await fetchAiHistory(user.accessToken);
    if (res.data) {
      setRows(res.data.messages.map((m) => ({ ...m, ui: m.ui ?? [], key: `m-${m.id}` })));
      setRemaining(res.data.remaining);
      setPremium(res.data.premium);
      setEnabled(res.data.enabled);
    } else {
      setLoadError(res.message ?? 'Historique indisponible.');
    }
    setLoading(false);
  }, [user?.accessToken]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => () => stopRef.current?.(), []);

  const patchRow = useCallback((key: string, fn: (r: Row) => Row) => {
    setRows((prev) => prev.map((r) => (r.key === key ? fn(r) : r)));
  }, []);

  const send = useCallback((question: string, retryKey?: string, tokenOverride?: string) => {
    const q = question.trim();
    const token = tokenOverride ?? user?.accessToken;
    if (!q || !token || streaming) return;
    const stamp = Date.now();
    const userKey = `u-${stamp}`;
    const botKey = `a-${stamp}`;
    setRows((prev) => [
      ...prev.filter((r) => r.key !== retryKey),
      ...(retryKey ? [] : [{ key: userKey, id: userKey, role: 'user' as const, content: q, ui: [] }]),
      { key: botKey, id: botKey, role: 'assistant' as const, content: '', ui: [], streaming: true, statusText: null },
    ]);
    setText('');
    setStreaming(true);

    stopRef.current = streamAiChat(token, { message: q, screen }, {
      onText: (d) => patchRow(botKey, (r) => ({ ...r, content: r.content + d, statusText: null })),
      onStatus: (s) => patchRow(botKey, (r) => ({ ...r, statusText: s })),
      onUi: (index, ev) => patchRow(botKey, (r) => {
        const ui = [...r.ui];
        ui[index] = ev;
        return { ...r, ui };
      }),
      onDone: ({ messageId, remaining: rest }) => {
        patchRow(botKey, (r) => ({ ...r, id: messageId, streaming: false, statusText: null }));
        setRemaining(rest);
        setStreaming(false);
        stopRef.current = null;
      },
      onError: async (message, code) => {
        stopRef.current = null;
        setStreaming(false);
        if (code === 'AUTH' && !tokenOverride) {
          // Jeton expiré : on le renouvelle et on rejoue la question une fois.
          const fresh = await refreshAccessToken();
          if (fresh) {
            setRows((prev) => prev.filter((r) => r.key !== botKey));
            send(q, botKey, fresh);
            return;
          }
        }
        if (code === 'AI_LIMIT') setRemaining(0);
        patchRow(botKey, (r) => ({ ...r, streaming: false, statusText: null, error: { message, code, question: q } }));
      },
    });
  }, [user?.accessToken, streaming, screen, patchRow, refreshAccessToken]);

  // Question passée par l'Accueil (suggestion) : envoyée une seule fois.
  useEffect(() => {
    if (loading || autoSent.current || typeof params.q !== 'string' || !params.q.trim()) return;
    autoSent.current = true;
    send(params.q);
  }, [loading, params.q, send]);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setStreaming(false);
    setRows((prev) => prev.map((r) => (r.streaming ? { ...r, streaming: false, statusText: null } : r)));
  };

  const onAction = async (row: Row, index: number, confirm: boolean) => {
    const ev = row.ui[index];
    if (!ev || ev.type !== 'action_proposal' || typeof row.id !== 'number' || !user?.accessToken) return;
    const busyKey = `${row.key}-${index}`;
    setBusyAction(busyKey);
    try {
      let msg: string | null = null;
      if (confirm) msg = await applyAction(ev.action);
      const status = confirm ? 'done' : 'dismissed';
      patchRow(row.key, (r) => {
        const ui = [...r.ui];
        ui[index] = { ...ev, status };
        return { ...r, ui };
      });
      setAiActionStatus(user.accessToken, row.id, index, status).catch(() => {});
      if (msg) Alert.alert('C’est fait', msg);
    } catch {
      Alert.alert('Oups', "L'ajout n'a pas pu se faire. Réessayez dans un instant.");
    } finally {
      setBusyAction(null);
    }
  };

  const newConversation = () => {
    if (streaming || !user?.accessToken) return;
    Alert.alert('Nouvelle conversation', "L'historique avec l'assistant sera effacé.", [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Effacer',
        style: 'destructive',
        onPress: async () => {
          if (await clearAiHistory(user.accessToken)) setRows([]);
          else Alert.alert('Oups', "L'historique n'a pas pu être effacé.");
        },
      },
    ]);
  };

  const renderRow = ({ item: r }: { item: Row }) => {
    if (r.role === 'user') {
      return (
        <View style={[styles.bubbleRow, styles.rowRight]}>
          <View style={styles.userBubble}>
            <ThemedText style={styles.userTxt}>{r.content}</ThemedText>
          </View>
        </View>
      );
    }
    const waiting = r.streaming && !r.content && r.ui.length === 0;
    return (
      <View style={styles.botBlock}>
        {(r.content || waiting) && (
          <View style={styles.botBubble}>
            {waiting ? (
              <View style={styles.typing}>
                <ActivityIndicator size="small" color={C.sauge} />
                <ThemedText style={styles.statusTxt}>{r.statusText ?? 'Oheve réfléchit…'}</ThemedText>
              </View>
            ) : (
              <RichText text={r.content} style={styles.botTxt} />
            )}
          </View>
        )}
        {r.statusText && !waiting ? (
          <View style={[styles.typing, { paddingLeft: 6 }]}>
            <ActivityIndicator size="small" color={C.sauge} />
            <ThemedText style={styles.statusTxt}>{r.statusText}</ThemedText>
          </View>
        ) : null}
        {r.ui.map((ev, i) => {
          if (!ev) return null;
          if (ev.type === 'prestataire_cards') return <PrestaCards key={i} items={ev.items} />;
          if (ev.type === 'open_screen') {
            return (
              <Pressable
                key={i}
                style={({ pressed }) => [styles.openBtn, pressed && { opacity: 0.8 }]}
                onPress={() => router.push(ev.route as never)}
              >
                <Ionicons name="open-outline" size={15} color={C.saugeDark} />
                <ThemedText style={styles.openBtnTxt}>Ouvrir {ev.label}</ThemedText>
              </Pressable>
            );
          }
          return (
            <ActionCard
              key={i}
              action={ev.action}
              status={ev.status}
              busy={busyAction === `${r.key}-${i}`}
              canAct={typeof r.id === 'number'}
              onConfirm={() => onAction(r, i, true)}
              onDismiss={() => onAction(r, i, false)}
            />
          );
        })}
        {r.error ? (
          <View style={styles.errorBox}>
            <ThemedText style={styles.errorTxt}>{r.error.message}</ThemedText>
            {r.error.code === 'AI_LIMIT' ? (
              !premium && (
                <Pressable style={styles.btnPrimary} onPress={() => router.push('/(app)/premium' as never)}>
                  <ThemedText style={styles.btnPrimaryTxt}>Découvrir Premium</ThemedText>
                </Pressable>
              )
            ) : r.error.code !== 'AI_DISABLED' ? (
              <Pressable style={styles.btnGhost} onPress={() => send(r.error!.question, r.key)} disabled={streaming}>
                <ThemedText style={styles.btnGhostTxt}>Réessayer</ThemedText>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const data = useMemo(() => [...rows].reverse(), [rows]);
  const canSend = !!text.trim() && !streaming && enabled;
  const firstName = (isWedding(user?.event_type) ? user?.bride_name : null) || user?.prenom || '';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Retour">
          <Ionicons name="arrow-back" size={22} color={C.sauge} />
        </Pressable>
        <View style={styles.headerIcon}>
          <Ionicons name="sparkles" size={17} color="#fff" />
        </View>
        <View style={styles.headerCenter}>
          <ThemedText style={styles.headerTitle} numberOfLines={1}>Assistant Oheve</ThemedText>
          <ThemedText style={styles.headerSub} numberOfLines={1}>Connaît votre date, budget et invités</ThemedText>
        </View>
        {rows.length > 0 && (
          <Pressable onPress={newConversation} hitSlop={10} accessibilityLabel="Nouvelle conversation" disabled={streaming}>
            <Ionicons name="create-outline" size={22} color={streaming ? C.textLight : C.saugeDark} />
          </Pressable>
        )}
      </View>

      {/* Le clavier pousse la barre de saisie juste au-dessus de lui, sans vide. */}
      <View ref={kbAttach} style={{ flex: 1, paddingBottom: kbOverlap }}>
        {loading ? (
          <View style={styles.center}><ActivityIndicator color={C.sauge} size="large" /></View>
        ) : loadError && rows.length === 0 ? (
          <View style={styles.center}>
            <ThemedText style={styles.stateSub}>{loadError}</ThemedText>
            <Pressable style={styles.btnGhost} onPress={() => { setLoading(true); load(); }}>
              <ThemedText style={styles.btnGhostTxt}>Réessayer</ThemedText>
            </Pressable>
          </View>
        ) : rows.length === 0 ? (
          <ScrollView contentContainerStyle={styles.welcome} keyboardShouldPersistTaps="handled">
            <View style={styles.welcomeIcon}><Ionicons name="sparkles" size={26} color="#fff" /></View>
            <ThemedText style={styles.welcomeTitle}>{firstName ? `Bonjour ${firstName} !` : 'Bonjour !'}</ThemedText>
            <ThemedText style={styles.stateSub}>
              {enabled
                ? 'Je connais votre date, votre budget, vos invités et toute l’appli. Posez-moi n’importe quelle question : organisation, traditions, prestataires, budget, ou un simple coup de stress.'
                : "L'assistant n'est pas encore disponible. Revenez un peu plus tard."}
            </ThemedText>
            {enabled && (
              <View style={styles.chips}>
                {suggestions.map((s) => (
                  <Pressable key={s} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.8 }]} onPress={() => send(s)}>
                    <ThemedText style={styles.chipTxt}>{s}</ThemedText>
                  </Pressable>
                ))}
              </View>
            )}
          </ScrollView>
        ) : (
          <FlatList
            data={data}
            inverted
            keyExtractor={(r) => r.key}
            renderItem={renderRow}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          />
        )}

        {!loading && rows.length > 0 && !streaming && enabled && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickScroll} contentContainerStyle={styles.quickRow} keyboardShouldPersistTaps="handled">
            {suggestions.slice(0, 3).map((s) => (
              <Pressable key={s} style={styles.quickChip} onPress={() => send(s)}>
                <ThemedText style={styles.quickChipTxt} numberOfLines={1}>{s}</ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <View style={[styles.inputBar, { paddingBottom: kbOpen ? 8 : insets.bottom + 6 }]}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="Votre question…"
              placeholderTextColor={C.textLight}
              multiline
              maxLength={2000}
              editable={enabled}
              accessibilityLabel="Votre question"
            />
            {streaming ? (
              <Pressable style={styles.sendBtn} onPress={stop} accessibilityLabel="Arrêter la réponse">
                <Ionicons name="stop" size={16} color="#fff" />
              </Pressable>
            ) : (
              <Pressable
                style={[styles.sendBtn, !canSend && styles.sendBtnOff]}
                onPress={() => send(text)}
                disabled={!canSend}
                accessibilityLabel="Envoyer"
              >
                <Ionicons name="arrow-up" size={20} color="#fff" />
              </Pressable>
            )}
          </View>
          <ThemedText style={styles.disclaimer}>
            {!premium && remaining != null && remaining <= 5
              ? `${remaining} question${remaining > 1 ? 's' : ''} gratuite${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''} aujourd'hui · `
              : ''}
            L&apos;assistant peut se tromper. Pour la halakha, demandez à votre rav.
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.saugePale, backgroundColor: '#fff',
  },
  headerIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.sauge, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  headerCenter: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: C.textDark },
  headerSub: { fontSize: 12, color: C.textLight },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  stateSub: { fontSize: 14, color: C.textMid, textAlign: 'center', lineHeight: 20 },
  welcome: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  welcomeIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.sauge, alignItems: 'center', justifyContent: 'center' },
  welcomeTitle: { fontSize: 24, fontFamily: 'OheveSerif-Medium', color: C.textDark, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: C.taupe },
  chipTxt: { fontSize: 14, color: C.textDark },

  list: { paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  bubbleRow: { flexDirection: 'row' },
  rowRight: { justifyContent: 'flex-end' },
  userBubble: { maxWidth: '82%', backgroundColor: C.sauge, borderRadius: 18, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 10 },
  userTxt: { color: '#fff', fontSize: 15, lineHeight: 21 },
  botBlock: { gap: 8, alignItems: 'flex-start' },
  botBubble: { maxWidth: '92%', backgroundColor: '#fff', borderRadius: 18, borderBottomLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1, borderColor: C.saugePale },
  botTxt: { color: C.textDark, fontSize: 15, lineHeight: 22 },
  bold: { fontWeight: '700' },
  bulletRow: { flexDirection: 'row', gap: 6 },
  bulletMark: { color: C.saugeDark, minWidth: 14 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusTxt: { fontSize: 13, color: C.textLight, fontStyle: 'italic' },

  cardsRow: { gap: 10, paddingRight: 14 },
  prestaCard: { width: 170, backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: C.saugePale },
  prestaImgWrap: { height: 96, backgroundColor: C.beige, alignItems: 'center', justifyContent: 'center' },
  prestaInitial: { fontSize: 30, fontFamily: 'OheveSerif-Medium', color: C.saugeDark },
  partnerBadge: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  partnerTxt: { fontSize: 11, fontWeight: '700', color: C.saugeDark },
  prestaBody: { padding: 10, gap: 2 },
  prestaName: { fontSize: 14, fontWeight: '700', color: C.textDark },
  prestaMeta: { fontSize: 12, color: C.textLight },

  actionCard: { alignSelf: 'stretch', backgroundColor: C.cardAlt, borderRadius: 16, padding: 14, gap: 6 },
  actionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  actionTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: C.textDark },
  actionItem: { flexDirection: 'row', gap: 6 },
  actionDot: { color: C.saugeDark, fontSize: 14 },
  actionItemTxt: { flex: 1, fontSize: 14, color: C.textDark, lineHeight: 20 },
  actionDetail: { fontSize: 13, color: C.textLight },
  actionBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  actionDone: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  actionDoneTxt: { fontSize: 13, color: C.textMid },
  btnPrimary: { flex: 1, minHeight: 42, borderRadius: 21, backgroundColor: C.sauge, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnPrimaryTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnGhost: { flex: 1, minHeight: 42, borderRadius: 21, borderWidth: 1.5, borderColor: C.taupe, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: '#fff' },
  btnGhostTxt: { color: C.textDark, fontSize: 15, fontWeight: '600' },

  openBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, backgroundColor: C.cardAlt },
  openBtnTxt: { fontSize: 14, fontWeight: '600', color: C.saugeDark },

  errorBox: { alignSelf: 'stretch', backgroundColor: C.errorPale, borderRadius: 14, padding: 12, gap: 10 },
  errorTxt: { fontSize: 14, color: C.textDark, lineHeight: 20 },

  // Rangée horizontale : sans flexGrow 0, elle s'étire ou s'écrase dans la colonne.
  quickScroll: { flexGrow: 0, flexShrink: 0 },
  quickRow: { gap: 8, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  quickChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: C.taupe, maxWidth: 260 },
  quickChipTxt: { fontSize: 13, color: C.textDark },

  inputBar: { paddingHorizontal: 10, paddingTop: 8, gap: 6, borderTopWidth: 1, borderTopColor: C.saugePale, backgroundColor: '#fff' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, borderWidth: 1.5, borderColor: C.beige, borderRadius: 20, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, fontSize: 15, color: C.textDark, maxHeight: 120, backgroundColor: C.ivoire },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.sauge, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  sendBtnOff: { opacity: 0.4 },
  disclaimer: { fontSize: 11, color: C.textLight, textAlign: 'center' },
});
