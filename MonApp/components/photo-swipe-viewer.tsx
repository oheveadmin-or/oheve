import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FeedVideo } from '@/components/feed-video';
import { ThemedText } from '@/components/themed-text';

export type SwipeMedia = {
  id: number | string;
  url: string;
  caption?: string | null;
  media_type?: 'image' | 'video';
};

type Props = {
  media: SwipeMedia[];
  /** Index ouvert ; null = visionneuse fermée. */
  index: number | null;
  onClose: () => void;
};

/**
 * Visionneuse plein écran : on glisse à gauche/droite pour passer d'une photo
 * à l'autre (comme Instagram), avec compteur « 3 / 12 » et flèches.
 * Une vidéo ne joue que lorsqu'elle est la page visible.
 */
export function PhotoSwipeViewer({ media, index, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<SwipeMedia>>(null);
  const [current, setCurrent] = useState(index ?? 0);
  const visible = index !== null && media.length > 0;

  useEffect(() => {
    if (index !== null) setCurrent(index);
  }, [index]);

  // Calculé pendant le défilement (pas seulement à la fin) : fiable sur
  // Android, iOS et web, et le compteur suit le doigt.
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    const next = Math.max(0, Math.min(media.length - 1, i));
    setCurrent((c) => (c === next ? c : next));
  }, [width, media.length]);

  const goTo = (i: number) => {
    if (i < 0 || i >= media.length) return;
    listRef.current?.scrollToIndex({ index: i, animated: true });
    setCurrent(i);
  };

  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={['portrait']}
    >
      <View style={styles.overlay}>
        <FlatList
          ref={listRef}
          data={media}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(m) => String(m.id)}
          initialScrollIndex={Math.min(index ?? 0, media.length - 1)}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onScroll={onScroll}
          scrollEventThrottle={32}
          initialNumToRender={3}
          windowSize={3}
          maxToRenderPerBatch={2}
          removeClippedSubviews={Platform.OS === 'android'}
          renderItem={({ item, index: i }) => (
            <View style={{ width, height, justifyContent: 'center' }}>
              {item.media_type === 'video' ? (
                i === current ? (
                  <FeedVideo
                    uri={item.url}
                    nativeControls
                    startMuted={false}
                    isActive
                    style={{ width, height: height * 0.75 }}
                  />
                ) : (
                  <View style={{ width, height: height * 0.75 }} />
                )
              ) : (
                <Image
                  source={{ uri: item.url }}
                  style={{ width, height: height * 0.8 }}
                  contentFit="contain"
                  transition={150}
                />
              )}
              {item.caption ? (
                <View style={[styles.caption, { bottom: insets.bottom + 70 }]}>
                  <ThemedText style={styles.captionTxt}>{item.caption}</ThemedText>
                </View>
              ) : null}
            </View>
          )}
        />

        {/* Compteur + fermer */}
        <View style={[styles.topBar, { top: insets.top + 12 }]} pointerEvents="box-none">
          {media.length > 1 ? (
            <View style={styles.counter}>
              <ThemedText style={styles.counterTxt}>{current + 1} / {media.length}</ThemedText>
            </View>
          ) : <View />}
          <Pressable
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Fermer"
          >
            <Ionicons name="close-circle" size={36} color="#fff" />
          </Pressable>
        </View>

        {/* Flèches (en plus du glissement) */}
        {current > 0 && (
          <Pressable style={[styles.arrow, { left: 8 }]} onPress={() => goTo(current - 1)} accessibilityLabel="Photo précédente">
            <Ionicons name="chevron-back" size={26} color="#fff" />
          </Pressable>
        )}
        {current < media.length - 1 && (
          <Pressable style={[styles.arrow, { right: 8 }]} onPress={() => goTo(current + 1)} accessibilityLabel="Photo suivante">
            <Ionicons name="chevron-forward" size={26} color="#fff" />
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  topBar: {
    position: 'absolute', left: 16, right: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  counter: {
    backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 5,
  },
  counterTxt: { color: '#fff', fontSize: 14, fontWeight: '700' },
  arrow: {
    position: 'absolute', top: '50%', marginTop: -22,
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  caption: {
    position: 'absolute', left: 16, right: 16,
    backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  captionTxt: { color: '#fff', fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
