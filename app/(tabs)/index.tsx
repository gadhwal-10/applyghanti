import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { isSupabaseConfigured } from '@/lib/env';
import { APPLICATION_STATUS_LABEL } from '@/lib/constants';
import type { EducationLevel, LifecycleStatus, VacancyCategory } from '@/types/database';
import { useVacanciesQuery } from '@/features/vacancies/queries';
import { useApplicationsQuery } from '@/features/applications/queries';
import { VacancyCard } from '@/components/vacancy/VacancyCard';
import { VacancyFiltersSheet } from '@/components/vacancy/VacancyFiltersSheet';
import { DisclaimerFooter, OfflineBanner } from '@/components/ui/Banners';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const LIFECYCLE_TABS: { key: LifecycleStatus; label: string }[] = [
  { key: 'open', label: 'Open' },
  { key: 'closing_soon', label: 'Closing soon' },
  { key: 'upcoming', label: 'Upcoming' },
];

export default function HomeScreen() {
  const { colors } = useTheme();
  const [lifecycle, setLifecycle] = useState<LifecycleStatus>('open');
  const [search, setSearch] = useState('');
  const [filterVisible, setFilterVisible] = useState(false);
  const [filters, setFilters] = useState<{
    category: VacancyCategory | null;
    subCategory: 'railway_rrb' | 'gramin_bank_rrb' | null;
    state: string | null;
    qualification: EducationLevel | null;
  }>({
    category: null,
    subCategory: null,
    state: null,
    qualification: null,
  });

  const activeFilterCount = [
    filters.category,
    filters.subCategory,
    filters.state,
    filters.qualification,
  ].filter(Boolean).length;

  const { data, isLoading, isError, error, refetch, isRefetching } = useVacanciesQuery({
    lifecycle,
    search,
    ...filters,
  });

  const { data: applications } = useApplicationsQuery();
  const statusByVacancy = useMemo(() => {
    const map = new Map<string, string>();
    for (const app of applications ?? []) {
      map.set(app.vacancy_id, APPLICATION_STATUS_LABEL[app.status]);
    }
    return map;
  }, [applications]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <OfflineBanner />

      {!isSupabaseConfigured ? (
        <View style={[styles.previewBanner, { backgroundColor: colors.badgeDummy }]}>
          <Text style={[styles.previewText, { color: colors.badgeDummyText }]}>
            Preview mode: showing [DUMMY] records. Configure Supabase in .env for live data.
          </Text>
        </View>
      ) : null}

      {/* Search & Filter */}
      <View style={styles.searchRow}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search SSC, UPSC, Gramin Bank RRB..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => setFilterVisible(true)}
          style={[
            styles.filterBtn,
            {
              backgroundColor: activeFilterCount > 0 ? colors.primary : colors.surface,
              borderColor: activeFilterCount > 0 ? colors.primary : colors.border,
            },
          ]}
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={activeFilterCount > 0 ? colors.primaryText : colors.text}
          />
          {activeFilterCount > 0 ? (
            <Text style={[styles.filterCount, { color: colors.primaryText }]}>
              {activeFilterCount}
            </Text>
          ) : null}
        </Pressable>
      </View>

      {/* Lifecycle Tabs */}
      <View style={[styles.segment, { backgroundColor: colors.surfaceAlt }]}>
        {LIFECYCLE_TABS.map((tab) => {
          const active = lifecycle === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setLifecycle(tab.key)}
              style={[
                styles.segmentItem,
                active && { backgroundColor: colors.surface },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? colors.primary : colors.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <LoadingState label="Loading vacancies..." />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load vacancies.'}
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
          }
          renderItem={({ item }) => (
            <VacancyCard
              vacancy={item}
              trackedStatusLabel={statusByVacancy.get(item.id)}
              onPress={() => router.push(`/vacancy/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title={`No ${lifecycle.replace('_', ' ')} vacancies`}
              description="Try switching tabs or clearing your search and filters."
              actionLabel={activeFilterCount > 0 || search ? 'Clear filters' : undefined}
              onAction={() => {
                setSearch('');
                setFilters({
                  category: null,
                  subCategory: null,
                  state: null,
                  qualification: null,
                });
              }}
            />
          }
          ListFooterComponent={<DisclaimerFooter compact />}
        />
      )}

      <VacancyFiltersSheet
        visible={filterVisible}
        values={filters}
        onChange={setFilters}
        onClose={() => setFilterVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  previewBanner: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  previewText: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    height: 44,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  filterCount: {
    fontSize: 12,
    fontWeight: '800',
  },
  segment: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    padding: 4,
    borderRadius: radius.md,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  list: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
    flexGrow: 1,
  },
});
