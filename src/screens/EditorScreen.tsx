import { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FilterCarousel } from '../components/FilterCarousel';
import { ExportSheet } from '../components/sheets/ExportSheet';
import { FootageSheet } from '../components/sheets/FootageSheet';
import { TuneSheet } from '../components/sheets/TuneSheet';
import { Button } from '../components/ui/button';
import { Icon, type IconName } from '../components/ui/icon';
import { Text } from '../components/ui/text';
import { VideoPreview } from '../components/VideoPreview';
import { loadSample } from '../editor/assets';
import { filterById } from '../filters/filters';
import { DEFAULT_SETTINGS } from '../editor/types';
import type { Project, Settings, SourceVideo } from '../editor/types';
import { useExport } from '../editor/useExport';

type SheetId = 'footage' | 'tune' | 'export' | null;

/**
 * The simplest editor of the series: no analysis pass, no waiting — pick a
 * video, tap an era, tune two knobs, export. The filter is a shader; the
 * pixels are the only input it needs.
 */
export const EditorScreen = () => {
  const [project, setProject] = useState<Project | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [sheet, setSheet] = useState<SheetId>(null);
  const knobsOverride = useSharedValue<{ amount: number; param: number } | null>(null);

  const pick = (video: SourceVideo) => {
    setProject({ video });
    setSettings(DEFAULT_SETTINGS);
  };

  const selectFilter = (filterId: string) => {
    knobsOverride.value = null;
    setSettings((s) => ({ ...s, filterId, param: filterById(filterId).param.default }));
  };

  const exporter = useExport(project, settings);

  const window = useWindowDimensions();
  const previewSize = useMemo(() => {
    const aspect = project ? project.video.width / project.video.height : 16 / 9;
    const maxHeight = window.height * 0.5;
    const maxWidth = window.width - 40;
    const height = Math.min(maxHeight, maxWidth / aspect);
    return { width: Math.round(height * aspect), height: Math.round(height) };
  }, [project, window.width, window.height]);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-5 py-2">
        <Text className="text-xl">
          Retro <Text className="text-xl text-accent">Studio</Text>
        </Text>
        <Button size="sm" onPress={() => setSheet('export')} disabled={!project}>
          <Icon name="download-2-line" size={16} color="#1A1030" />
          <Text>Export</Text>
        </Button>
      </View>

      <View className="flex-1 items-center justify-center">
        {project ? (
          <VideoPreview
            project={project}
            settings={settings}
            knobsOverride={knobsOverride}
            size={previewSize}
          />
        ) : (
          <View
            className="items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-border px-8"
            style={{ width: previewSize.width, height: Math.max(previewSize.height, 260) }}
          >
            <Icon name="film-line" size={40} color="#8A94A6" />
            <Text className="text-center text-sm text-muted">
              Give any video the look of another decade{'\n'}— VHS, Super 8, CRT, Game Boy
            </Text>
            <Button onPress={() => setSheet('footage')}>
              <Icon name="add-line" size={18} color="#1A1030" />
              <Text>Choose a video</Text>
            </Button>
          </View>
        )}
      </View>

      {project && (
        <View className="mb-3">
          <FilterCarousel selected={settings.filterId} onSelect={selectFilter} />
        </View>
      )}

      <View className="flex-row items-center justify-around border-t border-border bg-surface px-2 pb-1 pt-3">
        <ToolButton icon="video-line" label="Video" onPress={() => setSheet('footage')} />
        <ToolButton
          icon="equalizer-line"
          label="Tune"
          disabled={!project || settings.filterId === 'original'}
          onPress={() => setSheet('tune')}
        />
      </View>

      <FootageSheet
        visible={sheet === 'footage'}
        onClose={() => setSheet(null)}
        onSelectSample={async () => pick(await loadSample())}
        onSelectVideo={pick}
      />
      <TuneSheet
        visible={sheet === 'tune'}
        onClose={() => setSheet(null)}
        settings={settings}
        knobsOverride={knobsOverride}
        onCommit={(patch) => setSettings((s) => ({ ...s, ...patch }))}
      />
      <ExportSheet
        visible={sheet === 'export'}
        onClose={() => setSheet(null)}
        exporter={exporter}
        filterName={filterById(settings.filterId).name}
      />
    </SafeAreaView>
  );
};

const ToolButton = ({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    className={`min-w-16 items-center gap-1 px-2 active:opacity-70 ${disabled ? 'opacity-40' : ''}`}
  >
    <Icon name={icon} size={22} />
    <Text className="text-xs text-muted">{label}</Text>
  </Pressable>
);
