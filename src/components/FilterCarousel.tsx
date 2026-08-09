import { Pressable, ScrollView, View } from 'react-native';
import { FILTERS } from '../filters/filters';
import { Text } from './ui/text';

/** The eras, one tap each — switching only swaps which SkSL gets compiled. */
export const FilterCarousel = ({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (id: string) => void;
}) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
  >
    {FILTERS.map((filter) => {
      const active = filter.id === selected;
      return (
        <Pressable
          key={filter.id}
          onPress={() => onSelect(filter.id)}
          className={`rounded-2xl border px-4 py-2 active:opacity-80 ${
            active ? 'border-accent bg-accent/15' : 'border-border bg-surface-2'
          }`}
        >
          <Text className={active ? 'text-accent' : ''}>{filter.name}</Text>
          <Text className="text-xs text-muted">{filter.tagline}</Text>
        </Pressable>
      );
    })}
    <View className="w-3" />
  </ScrollView>
);
