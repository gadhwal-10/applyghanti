import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EDUCATION_LEVELS,
  INDIAN_STATES,
  RRB_SUBCATEGORY_FILTERS,
  VACANCY_CATEGORIES,
} from '@/lib/constants';
import type { EducationLevel, VacancyCategory } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

interface FilterValues {
  category: VacancyCategory | null;
  subCategory: 'railway_rrb' | 'gramin_bank_rrb' | null;
  state: string | null;
  qualification: EducationLevel | null;
}

export function VacancyFiltersSheet({
  visible,
  values,
  onChange,
  onClose,
}: {
  visible: boolean;
  values: FilterValues;
  onChange: (next: FilterValues) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Filter vacancies</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Category</Text>
          <View style={styles.wrap}>
            <Chip
              label="All"
              selected={!values.category}
              onPress={() => onChange({ ...values, category: null, subCategory: null })}
            />
            {VACANCY_CATEGORIES.map((cat) => (
              <Chip
                key={cat.value}
                label={cat.shortLabel}
                selected={values.category === cat.value}
                onPress={() =>
                  onChange({
                    ...values,
                    category: values.category === cat.value ? null : cat.value,
                    subCategory: null,
                  })
                }
              />
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            RRB Quick Filter (Kept Separate)
          </Text>
          <View style={styles.wrap}>
            {RRB_SUBCATEGORY_FILTERS.map((rrb) => (
              <Chip
                key={rrb.value}
                label={rrb.label}
                selected={values.subCategory === rrb.value}
                onPress={() =>
                  onChange({
                    ...values,
                    subCategory: values.subCategory === rrb.value ? null : rrb.value,
                    category: null,
                  })
                }
              />
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Qualification</Text>
          <View style={styles.wrap}>
            <Chip
              label="Any"
              selected={!values.qualification}
              onPress={() => onChange({ ...values, qualification: null })}
            />
            {EDUCATION_LEVELS.filter((e) => e.value !== 'other').map((edu) => (
              <Chip
                key={edu.value}
                label={edu.label}
                selected={values.qualification === edu.value}
                onPress={() =>
                  onChange({
                    ...values,
                    qualification: values.qualification === edu.value ? null : edu.value,
                  })
                }
              />
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>State / UT</Text>
          <View style={styles.wrap}>
            <Chip
              label="Any state"
              selected={!values.state}
              onPress={() => onChange({ ...values, state: null })}
            />
            {INDIAN_STATES.map((st) => (
              <Chip
                key={st}
                label={st}
                selected={values.state === st}
                onPress={() => onChange({ ...values, state: values.state === st ? null : st })}
              />
            ))}
          </View>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
          <Button
            title="Clear all"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() =>
              onChange({ category: null, subCategory: null, state: null, qualification: null })
            }
          />
          <Button title="Apply filters" style={{ flex: 1 }} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  content: { padding: spacing.lg, paddingBottom: 40 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderTopWidth: 1,
  },
});
