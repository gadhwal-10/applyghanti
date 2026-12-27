import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  useAdminSaveVacancyMutation,
  useAdminVacancyQuery,
} from '@/features/admin/queries';
import type { VacancyCategory } from '@/types/database';
import { VACANCY_CATEGORIES } from '@/lib/constants';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function AdminReviewDraftScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: draft, isLoading, isError, refetch } = useAdminVacancyQuery(id);
  const saveMut = useAdminSaveVacancyMutation();

  const [title, setTitle] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [category, setCategory] = useState<VacancyCategory>('ssc');
  const [subCategory, setSubCategory] = useState('');
  const [totalVacancies, setTotalVacancies] = useState('');
  const [applyStart, setApplyStart] = useState('');
  const [applyEnd, setApplyEnd] = useState('');
  const [officialApplyUrl, setOfficialApplyUrl] = useState('');
  const [officialSourceUrl, setOfficialSourceUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [educationSummary, setEducationSummary] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (draft) {
      setTitle(draft.title);
      setOrganisation(draft.organisation);
      setCategory(draft.category);
      setSubCategory(draft.sub_category ?? '');
      setTotalVacancies(draft.total_vacancies !== null ? String(draft.total_vacancies) : '');
      setApplyStart(draft.apply_start_at ?? '');
      setApplyEnd(draft.apply_end_at ?? '');
      setOfficialApplyUrl(draft.official_apply_url ?? '');
      setOfficialSourceUrl(draft.official_source_url ?? '');
      setPdfUrl(draft.notification_pdf_url ?? '');
      setEducationSummary(draft.education_summary ?? '');
      setDescription(draft.description ?? '');
    }
  }, [draft]);

  if (isLoading) return <LoadingState label="Loading draft..." />;
  if (isError || !draft) return <ErrorState message="Draft not found." onRetry={refetch} />;

  const saveDraft = async (nextStatus: 'draft' | 'approved' | 'rejected') => {
    if (nextStatus === 'approved' && !officialSourceUrl.trim()) {
      Alert.alert(
        'Official source required',
        'Cannot approve without a verified official notification URL.'
      );
      return;
    }

    try {
      await saveMut.mutateAsync({
        id: draft.id,
        status: nextStatus,
        title: title.trim(),
        organisation: organisation.trim(),
        category,
        sub_category: subCategory.trim() || null,
        total_vacancies: totalVacancies.trim() ? Number(totalVacancies.trim()) : null,
        apply_start_at: applyStart.trim() || null,
        apply_end_at: applyEnd.trim() || null,
        official_apply_url: officialApplyUrl.trim() || null,
        official_source_url: officialSourceUrl.trim() || null,
        notification_pdf_url: pdfUrl.trim() || null,
        education_summary: educationSummary.trim() || null,
        description: description.trim() || null,
        last_verified_at: new Date().toISOString(),
        approved_by: nextStatus === 'approved' ? user?.id ?? null : draft.approved_by,
        approved_at: nextStatus === 'approved' ? new Date().toISOString() : draft.approved_at,
      });
      Alert.alert('Updated', `Vacancy status set to ${nextStatus}.`);
      router.back();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Save failed');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      {draft.discovery_source_name ? (
        <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning }}>
          <Text style={{ color: colors.warning, fontSize: 13, fontWeight: '700' }}>
            Discovered via {draft.discovery_source_name} — verify on official notification before approving!
          </Text>
        </Card>
      ) : null}

      <Input label="Title" value={title} onChangeText={setTitle} />
      <Input label="Organisation" value={organisation} onChangeText={setOrganisation} />

      <Text style={[styles.label, { color: colors.textSecondary }]}>Category</Text>
      <View style={styles.wrap}>
        {VACANCY_CATEGORIES.map((c) => (
          <Chip
            key={c.value}
            label={c.shortLabel}
            selected={category === c.value}
            onPress={() => setCategory(c.value)}
          />
        ))}
      </View>

      <Input
        label="Sub-category (keep 'railway_rrb' and 'gramin_bank_rrb' separate)"
        value={subCategory}
        onChangeText={setSubCategory}
      />
      <Input
        label="Total vacancies (blank if unknown)"
        keyboardType="number-pad"
        value={totalVacancies}
        onChangeText={setTotalVacancies}
      />
      <Input label="Apply start (ISO / IST)" value={applyStart} onChangeText={setApplyStart} />
      <Input label="Apply end (ISO / IST)" value={applyEnd} onChangeText={setApplyEnd} />
      <Input label="Education summary" value={educationSummary} onChangeText={setEducationSummary} />
      <Input label="Description" multiline value={description} onChangeText={setDescription} />
      <Input label="Official source URL *" value={officialSourceUrl} onChangeText={setOfficialSourceUrl} />
      <Input label="Official apply URL" value={officialApplyUrl} onChangeText={setOfficialApplyUrl} />
      <Input label="Notification PDF URL" value={pdfUrl} onChangeText={setPdfUrl} />

      {officialSourceUrl ? (
        <Button
          title="Open official source to verify"
          variant="outline"
          size="sm"
          style={{ marginBottom: spacing.md }}
          onPress={() => WebBrowser.openBrowserAsync(officialSourceUrl)}
        />
      ) : null}

      <View style={styles.actions}>
        <Button title="Approve & Publish" onPress={() => saveDraft('approved')} loading={saveMut.isPending} />
        <Button title="Save draft edits" variant="secondary" onPress={() => saveDraft('draft')} />
        <Button title="Reject draft" variant="danger" onPress={() => saveDraft('rejected')} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.xs, paddingBottom: 48 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: spacing.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
  actions: { gap: spacing.sm, marginTop: spacing.md },
});
