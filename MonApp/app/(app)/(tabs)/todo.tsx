import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/constants/OheveTheme';
import { DemarchesContenu } from '@/components/demarches/accueil';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { getTodoTasks, isTodoLoaded, loadTodoTasks, setTodoTasks, subscribeTodo, type TodoTask } from '@/lib/todo-store';
import { useAuth } from '@/contexts/auth-context';
import { eventConfig, isWedding } from '@/lib/event-type';
import { TACHES_DEMARCHES } from '@/lib/demarches/rules';

type TaskStatus = 'todo' | 'in_progress' | 'done';

export default function TodoScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  // Catégories et icônes propres à l'événement (mariage, Bar Mitsva, Brit Mila…).
  const ev = eventConfig(user?.event_type);
  const CAT_ICONS: Record<string, string> = { ...ev.todoCategories, 'Autre': '📌' };
  const BASE_CATEGORIES = [...Object.keys(ev.todoCategories), 'Autre'];
  const firstCategory = BASE_CATEGORIES[0];
  // Deux sous-onglets pour un mariage : la to-do et les papiers à préparer.
  const mariage = isWedding(user?.event_type);
  const [vue, setVue] = useState<'todo' | 'demarches'>('todo');
  const surDemarches = mariage && vue === 'demarches';
  const [tacheLiee, setTacheLiee] = useState<string | undefined>(undefined);
  const tacheOuverte = useCallback(() => setTacheLiee(undefined), []);
  const [tasks, setTasks] = useState<TodoTask[]>(() => getTodoTasks());
  const [modalVisible, setModalVisible] = useState(false);

  const [ready, setReady] = useState(() => isTodoLoaded() || getTodoTasks().length > 0);

  // L'écran suit le store : l'onglet reste monté, et la liste peut changer
  // ailleurs (assistant, accueil, autre téléphone, changement de compte).
  useEffect(() => {
    const sync = () => {
      const list = getTodoTasks();
      setTasks(list);
      setReady(isTodoLoaded() || list.length > 0);
    };
    const unsubscribe = subscribeTodo(sync);
    loadTodoTasks().then(sync);
    return unsubscribe;
  }, []);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  // null = 1re catégorie de l'événement (le compte peut se charger après l'écran).
  const [pickedCategory, setSelectedCategory] = useState<string | null>(null);
  const selectedCategory = pickedCategory ?? firstCategory;
  const [customCategory, setCustomCategory] = useState('');
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [selectedTab, setSelectedTab] = useState<TaskStatus>('todo');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(new Date().getFullYear());
  const [pickerMonth, setPickerMonth] = useState(new Date().getMonth());
  const [dueDate, setDueDate] = useState<string | undefined>(undefined);
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  const MOIS_COURTS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
  const firstDayOfMonth = (y: number, m: number) => (new Date(y, m, 1).getDay() + 6) % 7;

  const categories = useMemo(() => {
    const fromTasks = tasks.map((t) => t.category);
    return Array.from(new Set([...BASE_CATEGORIES, ...customCategories, ...fromTasks]));
  }, [tasks, customCategories]);

  const statusOf = (task: TodoTask): TaskStatus => {
    if (task.done || task.status === 'done') return 'done';
    if (task.status === 'in_progress') return 'in_progress';
    return 'todo';
  };

  const statusCounts = useMemo(() => {
    return tasks.reduce(
      (acc, task) => { acc[statusOf(task)] += 1; return acc; },
      { todo: 0, in_progress: 0, done: 0 } as Record<TaskStatus, number>
    );
  }, [tasks]);

  // Tasks filtered by tab, then grouped by category
  const filteredTasks = useMemo(() => tasks.filter((t) => statusOf(t) === selectedTab), [tasks, selectedTab]);

  const grouped = useMemo(() => {
    const allCats = Array.from(new Set([...BASE_CATEGORIES, ...customCategories, ...tasks.map((t) => t.category)]));
    return allCats
      .map((cat) => {
        const all = tasks.filter((t) => (t.category ?? 'Autre') === cat);
        return {
          cat,
          items: filteredTasks.filter((t) => (t.category ?? 'Autre') === cat),
          // Avancement de toute la catégorie, pas seulement de l'onglet ouvert
          // (sinon « À faire » affichait toujours 0/x).
          doneCount: all.filter((t) => statusOf(t) === 'done').length,
          total: all.length,
        };
      })
      .filter((g) => g.items.length > 0);
  }, [filteredTasks, customCategories, tasks]);

  const setTaskStatus = (id: string, status: TaskStatus) => {
    setTodoTasks(getTodoTasks().map((t) => t.id !== id ? t : { ...t, done: status === 'done', status }));
  };

  const toggleTaskDone = (id: string) => {
    const current = tasks.find((t) => t.id === id);
    if (!current) return;
    setTaskStatus(id, statusOf(current) === 'done' ? 'todo' : 'done');
  };

  const cycleTaskStatus = (id: string) => {
    const current = tasks.find((t) => t.id === id);
    if (!current) return;
    const s = statusOf(current);
    setTaskStatus(id, s === 'todo' ? 'in_progress' : s === 'in_progress' ? 'done' : 'todo');
  };

  const deleteTask = (id: string) => {
    Alert.alert('Supprimer', 'Supprimer cette tâche ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => {
        setTodoTasks(getTodoTasks().filter((t) => t.id !== id));
      }},
    ]);
  };

  const addTask = () => {
    const title = newTaskTitle.trim();
    if (!title) { Alert.alert('Titre requis', 'Écris un titre avant d\'ajouter.'); return; }
    const nextTask: TodoTask = { id: String(Date.now()), title, category: selectedCategory || 'Autre', done: false, status: 'todo', dueDate };
    setTodoTasks([nextTask, ...getTodoTasks()]);
    setNewTaskTitle(''); setSelectedCategory(null); setCustomCategory(''); setDueDate(undefined);
    setModalVisible(false); setSelectedTab('todo');
  };

  const addCustomCategory = () => {
    const cleaned = customCategory.trim().replace(/\s+/g, ' ').split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    if (!cleaned) return;
    setCustomCategories((prev) => prev.some((c) => c.toLowerCase() === cleaned.toLowerCase()) ? prev : [...prev, cleaned]);
    setSelectedCategory(cleaned);
    setCustomCategory('');
  };

  const toggleCollapse = (cat: string) =>
    setCollapsedCats((prev) => ({ ...prev, [cat]: !prev[cat] }));

  return (
    <ScreenLayout edges={['top', 'left', 'right']}>
      <View style={styles.root}>
        <ThemedText style={styles.title}>{surDemarches ? 'Mes démarches' : 'Ma to-do list'}</ThemedText>

        {mariage ? (
          <View style={styles.segments} accessibilityRole="tablist">
            {(
              [
                ['todo', 'To-do', 'checkbox-outline'],
                ['demarches', 'Démarches', 'document-text-outline'],
              ] as const
            ).map(([cle, label, icone]) => (
              <Pressable
                key={cle}
                style={[styles.segment, vue === cle && styles.segmentActif]}
                onPress={() => setVue(cle)}
                accessibilityRole="tab"
                accessibilityState={{ selected: vue === cle }}
              >
                <Ionicons name={icone} size={16} color={vue === cle ? C.saugeDark : C.textLight} />
                <ThemedText style={[styles.segmentTxt, vue === cle && styles.segmentTxtActif]}>{label}</ThemedText>
              </Pressable>
            ))}
          </View>
        ) : null}

        {surDemarches ? (
          <DemarchesContenu tache={tacheLiee} onTacheOuverte={tacheOuverte} />
        ) : (
          <>

        {/* Status tabs */}
        <View style={styles.tabsRow}>
          {(['todo', 'in_progress', 'done'] as TaskStatus[]).map((key) => {
            const labels = { todo: 'À faire', in_progress: 'En cours', done: 'Terminées' };
            return (
              <Pressable
                key={key}
                style={[styles.statusTab, selectedTab === key && styles.statusTabActive]}
                onPress={() => setSelectedTab(key)}
              >
                <ThemedText style={[styles.statusTabText, selectedTab === key && styles.statusTabTextActive]}>
                  {labels[key]}
                </ThemedText>
                <ThemedText style={[styles.statusCount, selectedTab === key && styles.statusCountActive]}>
                  {statusCounts[key]}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        {/* Grouped list */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {!ready && <ActivityIndicator color={C.sauge} style={{ marginTop: 60 }} />}
          {ready && grouped.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="checkmark-circle-outline" size={44} color={C.taupe} />
              <ThemedText style={styles.emptyText}>Aucune tâche dans cet onglet</ThemedText>
            </View>
          )}

          {grouped.map(({ cat, items, doneCount, total }) => {
            const collapsed = !!collapsedCats[cat];
            const icon = CAT_ICONS[cat] ?? '📌';

            return (
              <View key={cat} style={styles.catSection}>
                {/* Section header */}
                <Pressable style={styles.catHeader} onPress={() => toggleCollapse(cat)}>
                  <View style={styles.catHeaderLeft}>
                    <ThemedText style={styles.catIcon}>{icon}</ThemedText>
                    <ThemedText style={styles.catTitle}>{cat}</ThemedText>
                    <View style={styles.catBadge}>
                      <ThemedText style={styles.catBadgeText}>
                        {doneCount}/{total}
                      </ThemedText>
                    </View>
                  </View>
                  <Ionicons
                    name={collapsed ? 'chevron-forward' : 'chevron-down'}
                    size={16}
                    color={C.textLight}
                  />
                </Pressable>

                {/* Task rows */}
                {!collapsed && items.map((task, idx) => {
                  const status: TaskStatus = statusOf(task);
                  const isDone = status === 'done';
                  const isLast = idx === items.length - 1;
                  return (
                    <View
                      key={task.id}
                      style={[styles.row, !isLast && styles.rowBorder]}
                    >
                      <Pressable
                        style={[styles.leftCheckbox, isDone && styles.leftCheckboxDone]}
                        onPress={() => toggleTaskDone(task.id)}
                        hitSlop={8}
                      >
                        {isDone ? <Ionicons name="checkmark" size={13} color="#fff" /> : null}
                      </Pressable>

                      <View style={styles.rowBody}>
                        <ThemedText style={[styles.rowTitle, isDone && styles.rowTitleDone]} numberOfLines={2}>
                          {task.title}
                        </ThemedText>
                        {mariage && TACHES_DEMARCHES.includes(task.id) ? (
                          <Pressable
                            hitSlop={6}
                            style={styles.dueDateChip}
                            onPress={() => {
                              setTacheLiee(task.id);
                              setVue('demarches');
                            }}
                          >
                            <Ionicons name="document-text-outline" size={11} color={C.sauge} />
                            <ThemedText style={styles.dueDateText}>Voir dans Mes démarches</ThemedText>
                          </Pressable>
                        ) : null}
                        {task.dueDate && !isDone ? (
                          <View style={styles.dueDateChip}>
                            <Ionicons name="calendar-outline" size={11} color={C.sauge} />
                            <ThemedText style={styles.dueDateText}>{task.dueDate}</ThemedText>
                          </View>
                        ) : null}
                      </View>

                      <Pressable style={styles.cycleBtn} onPress={() => cycleTaskStatus(task.id)} hitSlop={8}>
                        <Ionicons
                          name={status === 'done' ? 'checkmark-circle' : status === 'in_progress' ? 'time-outline' : 'ellipse-outline'}
                          size={22}
                          color={status === 'done' ? C.sauge : status === 'in_progress' ? C.warning : C.taupe}
                        />
                      </Pressable>

                      <Pressable onPress={() => deleteTask(task.id)} hitSlop={8} style={styles.deleteBtn}>
                        <Ionicons name="trash-outline" size={15} color={C.textLight} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </ScrollView>

        {/* Add button */}
        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
            onPress={() => setModalVisible(true)}
          >
            <ThemedText style={styles.primaryBtnText}>+ Ajouter une tâche</ThemedText>
          </Pressable>
        </View>
          </>
        )}
      </View>

      {/* Add modal */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <ScrollView
            style={styles.modalCard}
            contentContainerStyle={{ paddingBottom: 16 + insets.bottom }}
            keyboardShouldPersistTaps="handled"
          >
            <ThemedText style={styles.modalTitle}>Ajouter une tâche</ThemedText>

            <TextInput
              style={styles.input}
              placeholder="Titre de la tâche"
              placeholderTextColor="#9a9c93"
              value={newTaskTitle}
              onChangeText={setNewTaskTitle}
            />

            <ThemedText style={styles.modalLabel}>Catégorie</ThemedText>
            <View style={styles.categoryWrap}>
              {categories.map((cat) => (
                <Pressable
                  key={cat}
                  style={[styles.categoryChip, selectedCategory === cat && styles.categoryChipActive]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <ThemedText style={styles.catIcon}>{CAT_ICONS[cat] ?? '📌'}</ThemedText>
                  <ThemedText style={[styles.categoryChipText, selectedCategory === cat && styles.categoryChipTextActive]}>
                    {cat}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            <View style={styles.customCategoryRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Créer une catégorie…"
                placeholderTextColor="#9a9c93"
                value={customCategory}
                onChangeText={setCustomCategory}
              />
              <Pressable style={styles.customCategoryBtn} onPress={addCustomCategory}>
                <ThemedText style={styles.customCategoryBtnText}>Ajouter</ThemedText>
              </Pressable>
            </View>

            <ThemedText style={styles.modalLabel}>Date limite (optionnel)</ThemedText>
            <Pressable style={styles.dateTrigger} onPress={() => setShowDatePicker((v) => !v)}>
              <Ionicons name="calendar-outline" size={16} color={C.sauge} />
              <ThemedText style={styles.dateTriggerText}>{dueDate ?? 'Sélectionner une date'}</ThemedText>
              {dueDate && (
                <Pressable onPress={() => setDueDate(undefined)} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color={C.textLight} />
                </Pressable>
              )}
            </Pressable>

            {showDatePicker && (
              <View style={styles.calendarWrap}>
                <View style={styles.calMonthNav}>
                  <Pressable onPress={() => { if (pickerMonth === 0) { setPickerMonth(11); setPickerYear((y) => y - 1); } else setPickerMonth((m) => m - 1); }}>
                    <Ionicons name="chevron-back" size={20} color={C.sauge} />
                  </Pressable>
                  <ThemedText style={styles.calMonthLabel}>{MOIS_COURTS[pickerMonth]} {pickerYear}</ThemedText>
                  <Pressable onPress={() => { if (pickerMonth === 11) { setPickerMonth(0); setPickerYear((y) => y + 1); } else setPickerMonth((m) => m + 1); }}>
                    <Ionicons name="chevron-forward" size={20} color={C.sauge} />
                  </Pressable>
                </View>
                <View style={styles.calGrid}>
                  {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map((d) => (
                    <ThemedText key={d} style={styles.calDayHeader}>{d}</ThemedText>
                  ))}
                  {Array(firstDayOfMonth(pickerYear, pickerMonth)).fill(null).map((_, i) => (
                    <View key={`e-${i}`} style={styles.calDayCell} />
                  ))}
                  {Array.from({ length: daysInMonth(pickerYear, pickerMonth) }, (_, i) => i + 1).map((day) => {
                    const dateStr = `${pickerYear}-${String(pickerMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const sel = dueDate === dateStr;
                    return (
                      <Pressable
                        key={day}
                        style={[styles.calDayCell, sel && styles.calDayCellSelected]}
                        onPress={() => { setDueDate(dateStr); setShowDatePicker(false); }}
                      >
                        <ThemedText style={[styles.calDayText, sel && styles.calDayTextSelected]}>{day}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <ThemedText style={styles.cancelText}>Annuler</ThemedText>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, { flex: 1 }, !newTaskTitle.trim() && { opacity: 0.5 }]}
                onPress={addTask}
                disabled={!newTaskTitle.trim()}
              >
                <ThemedText style={styles.primaryBtnText}>Ajouter</ThemedText>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.ivoire },
  title: { fontSize: 32, fontFamily: 'OheveSerif-Medium', color: C.textDark, marginBottom: 14 },

  segments: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: C.saugePale, marginBottom: 14 },
  segment: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 11,
  },
  segmentActif: { backgroundColor: C.card },
  segmentTxt: { fontSize: 14, fontWeight: '600', color: C.textMid },
  segmentTxtActif: { color: C.textDark, fontWeight: '700' },

  tabsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statusTab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card,
  },
  statusTabActive: { backgroundColor: C.sauge, borderColor: C.sauge },
  statusTabText: { fontSize: 13, fontWeight: '600', color: C.textMid },
  statusTabTextActive: { color: '#fff', fontWeight: '700' },
  statusCount: { fontSize: 12, fontWeight: '700', color: C.textLight },
  statusCountActive: { color: '#ffffffcc' },

  listContent: { gap: 12, paddingBottom: 16 },

  catSection: {
    backgroundColor: C.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  catHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 12,
    backgroundColor: C.ivoire,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border,
  },
  catHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catIcon: { fontSize: 17 },
  catTitle: { fontSize: 14, fontWeight: '700', color: C.textDark },
  catBadge: {
    backgroundColor: C.saugePale, borderRadius: 99,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  catBadgeText: { fontSize: 11, fontWeight: '700', color: C.sauge },

  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12, gap: 10,
    backgroundColor: C.card,
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  leftCheckbox: {
    width: 22, height: 22, borderRadius: 7,
    borderWidth: 1.5, borderColor: C.taupe,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.cardAlt, flexShrink: 0,
  },
  leftCheckboxDone: { backgroundColor: C.sauge, borderColor: C.sauge },
  rowBody: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 15, fontWeight: '500', color: C.textDark },
  rowTitleDone: { textDecorationLine: 'line-through', color: C.textLight },
  cycleBtn: { padding: 2 },
  deleteBtn: { padding: 4 },
  dueDateChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start',
    backgroundColor: C.saugePale, borderRadius: 99, paddingHorizontal: 6, paddingVertical: 2,
  },
  dueDateText: { fontSize: 11, color: C.saugeDark, fontWeight: '600' },

  emptyState: { paddingVertical: 60, alignItems: 'center', gap: 12 },
  emptyText: { color: C.textLight, fontSize: 15 },

  // Sous la liste (et non par-dessus) : plus de tâches cachées derrière le bouton.
  footer: { paddingTop: 10, paddingBottom: 18 },
  primaryBtn: { backgroundColor: C.sauge, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,24,39,0.25)' },
  modalCard: {
    backgroundColor: C.card, borderTopLeftRadius: 22, borderTopRightRadius: 22,
    borderWidth: 1, borderColor: C.border, padding: 16,
    // Hauteur du contenu (un ScrollView remplit tout l'écran par défaut).
    flexGrow: 0, maxHeight: '88%',
  },
  modalTitle: { fontSize: 20, fontFamily: 'OheveSerif-Medium', color: C.textDark, marginBottom: 12 },
  input: {
    borderWidth: 1, borderColor: C.border, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 11,
    fontSize: 15, backgroundColor: C.cardAlt, color: C.textDark, marginBottom: 4,
  },
  modalLabel: { fontSize: 13, fontWeight: '600', color: C.textMid, marginTop: 12, marginBottom: 8 },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12,
    borderWidth: 1, borderColor: C.border, backgroundColor: C.card,
  },
  categoryChipActive: { borderColor: C.sauge, backgroundColor: C.saugePale },
  categoryChipText: { fontSize: 13, color: C.textMid, fontWeight: '500' },
  categoryChipTextActive: { color: C.saugeDark, fontWeight: '700' },
  customCategoryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  customCategoryBtn: {
    borderRadius: 12, backgroundColor: C.saugePale,
    borderWidth: 1, borderColor: C.taupe,
    paddingVertical: 11, paddingHorizontal: 14,
  },
  customCategoryBtnText: { color: C.saugeDark, fontWeight: '700', fontSize: 13 },
  dateTrigger: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: C.border, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 11, backgroundColor: C.cardAlt, marginBottom: 4,
  },
  dateTriggerText: { flex: 1, fontSize: 14, color: C.textDark },
  calendarWrap: { borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10, backgroundColor: C.ivoire },
  calMonthNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  calMonthLabel: { fontSize: 14, fontWeight: '700', color: C.textDark },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayHeader: { width: '14.28%', textAlign: 'center', fontSize: 11, color: C.textLight, fontWeight: '600', paddingVertical: 4 },
  calDayCell: { width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 99 },
  calDayCellSelected: { backgroundColor: C.sauge },
  calDayText: { fontSize: 13, color: C.textDark },
  calDayTextSelected: { color: '#fff', fontWeight: '700' },
  modalActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, marginBottom: 8 },
  cancelBtn: { borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingVertical: 13, paddingHorizontal: 16 },
  cancelText: { color: C.textMid, fontWeight: '600' },
});
