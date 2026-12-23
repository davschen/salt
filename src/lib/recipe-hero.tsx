import { VideoView } from 'expo-video';
import { Volume2, VolumeX } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { haptic, Icon, SampleMedia } from '@/ui';

import { useClip, type Clip } from './use-clip';

/** The top of a recipe's overview: part of the video on a loop, silent until you tap it. */
export function RecipeHero({
  clip: video,
  until,
  what,
}: {
  clip: Clip;
  /** Loops from the start to here, in seconds. */
  until: number;
  /** What's playing, for screen readers: "the intro". */
  what: string;
}) {
  const [muted, setMuted] = useState(true);
  const clip = useClip(video, { autoplay: true, range: [0, until || 1], muted });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={muted ? `Play ${what} with sound` : `Mute ${what}`}
      onPress={() => {
        haptic('select');
        setMuted(!muted);
      }}>
      <View className="aspect-square w-full overflow-hidden bg-secondary">
        {clip.player ? (
          <VideoView
            // No Live Text button over a paused frame (iOS).
            allowsVideoFrameAnalysis={false}
            player={clip.player}
            style={{ flex: 1 }}
            contentFit="cover"
            nativeControls={false}
          />
        ) : (
          <SampleMedia hue={video.hue} />
        )}
        <View className="absolute right-3 bottom-3 h-7.5 w-7.5 items-center justify-center rounded-full bg-scrim/40">
          <Icon icon={muted ? VolumeX : Volume2} size={16} />
        </View>
      </View>
    </Pressable>
  );
}
