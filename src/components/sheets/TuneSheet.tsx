import type { SharedValue } from 'react-native-reanimated';
import { filterById } from '../../filters/filters';
import type { Settings } from '../../editor/types';
import { Sheet } from '../ui/sheet';
import { Slider } from '../ui/slider';
import { Text } from '../ui/text';

/**
 * The two knobs of the current era. While a slider moves, values go through
 * a shared value the drawing worklet reads on the next frame — the filter
 * answers under the finger, no React render, no player rebuild. Release
 * commits to state so the export snapshot is right.
 */
export const TuneSheet = ({
  visible,
  onClose,
  settings,
  knobsOverride,
  onCommit,
}: {
  visible: boolean;
  onClose: () => void;
  settings: Settings;
  knobsOverride: SharedValue<{ amount: number; param: number } | null>;
  onCommit: (patch: Partial<Settings>) => void;
}) => {
  const filter = filterById(settings.filterId);

  const live = (patch: Partial<{ amount: number; param: number }>) => {
    knobsOverride.value = {
      amount: patch.amount ?? knobsOverride.value?.amount ?? settings.amount,
      param: patch.param ?? knobsOverride.value?.param ?? settings.param,
    };
  };
  const commit = (patch: Partial<Settings>) => {
    knobsOverride.value = null;
    onCommit(patch);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={`Tune ${filter.name}`}>
      <Slider
        label="Intensity"
        value={settings.amount}
        onChange={(amount) => live({ amount })}
        onCommit={(amount) => commit({ amount })}
      />
      {filter.sksl !== null && (
        <Slider
          label={filter.param.label}
          value={settings.param}
          onChange={(param) => live({ param })}
          onCommit={(param) => commit({ param })}
        />
      )}
      <Text className="mt-2 text-xs text-muted">
        Both knobs are shader uniforms — dragging re-renders the same frame with new
        values, nothing is re-encoded.
      </Text>
    </Sheet>
  );
};
