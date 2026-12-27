import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAdminSaveVacancyMutation } from '@/features/admin/queries';
import { VACANCY_CATEGORIES } from '@/lib/constants';
// Check this path: use the file in your project that exports `supabase`
import { supabase } from '@/lib/supabase';
import type { VacancyCategory } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function AdminNewVacancyScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const saveMut = useAdminSaveVacancyMutation();

  const [title, setTitle] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [category, setCategory] = useState<VacancyCategory>('ssc');
  const [subCategory, setSubCategory] = useState('');
  const [totalVacancies, setTotalVacancies] = useState('');
  const [applyStart, setApplyStart] = useState('');
  const [applyEnd, setApplyEnd] = useState('');
  const [officialSourceUrl, setOfficialSourceUrl] = useState('');
  const [officialApplyUrl, setOfficialApplyUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [educationSummary, setEducationSummary] = useState('');
  const [description, setDescription] = useState('');
  const [reading, setReading] = useState(false);

  const handleFillFromPdf = async () => {
    const url = pdfUrl.trim();
    if (!url) {
      Alert.alert('PDF link needed', 'Paste the official notification PDF link first.');
      return;
    }
    setReading(true);
    try {
      const { data, error } = await supabase.functions.invoke('extract-pdf', { body: { url } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Replace every field, so nothing is left over from an earlier PDF
      const f = data.fields ?? {};
      setTitle(f.title ?? '');
      setOrganisation(f.organisation ?? '');
      const match = VACANCY_CATEGORIES.find((c) => c.value === f.category);
      if (match) setCategory(match.value);
      setSubCategory(f.sub_category ?? '');
      setTotalVacancies(f.total_vacancies ? String(f.total_vacancies) : '');
      setApplyStart(f.apply_start_date ? `${f.apply_start_date}T00:00:00+05:30` : '');
      setApplyEnd(f.apply_end_date ? `${f.apply_end_date}T23:59:00+05:30` : '');
      setEducationSummary(f.education_summary ?? '');
      setDescription(f.description ?? '');
      setOfficialApplyUrl(f.official_apply_url ?? '');
      setOfficialSourceUrl(url);
      Alert.alert('Form filled', 'Check every field against the PDF before publishing.');
    } catch (err) {
      Alert.alert('Could not read PDF', err instanceof Error ? err.message : 'Try again');
    } finally {
      setReading(false);
    }
  };

  const handleSave = async (status: 'draft' | 'approved') => {
    if (!title.trim() || !organisation.trim()) {
      Alert.alert('Missing fields', 'Title and organisation are required.');
      return;
    }
    if (status === 'approved' && !officialSourceUrl.trim()) {
      Alert.alert('Official URL required', 'Add the official notification/source URL before publishing.');
      return;
    }

    const canonicalKey = `manual:${Date.now()}:${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`;
    try {
      await saveMut.mutateAsync({
        canonical_key: canonicalKey,
        status,
        is_dummy: false,
        title: title.trim(),
        organisation: organisation.trim(),
        category,
        sub_category: subCategory.trim() || null,
        total_vacancies: totalVacancies.trim() ? Number(totalVacancies.trim()) : null,
        apply_start_at: applyStart.trim() ? new Date(applyStart.trim()).toISOString() : null,
        apply_end_at: applyEnd.trim() ? new Date(applyEnd.trim()).toISOString() : null,
        official_source_url: officialSourceUrl.trim() || null,
        official_apply_url: officialApplyUrl.trim() || null,
        notification_pdf_url: pdfUrl.trim() || null,
        education_summary: educationSummary.trim() || null,
        description: description.trim() || null,
        created_by: user?.id ?? null,
        last_verified_at: status === 'approved' ? new Date().toISOString() : null,
        approved_by: status === 'approved' ? user?.id ?? null : null,
        approved_at: status === 'approved' ? new Date().toISOString() : null,
      });
      Alert.alert('Saved', status === 'approved' ? 'Vacancy published.' : 'Draft saved.');
      router.back();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not save vacancy');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Input label="Notification PDF URL" value={pdfUrl} onChangeText={setPdfUrl} autoCapitalize="none" />
      <Button title="Fill from PDF link" onPress={handleFillFromPdf} loading={reading} />

      <Input label="Title *" value={title} onChangeText={setTitle} />
      <Input label="Organisation *" value={organisation} onChangeText={setOrganisation} />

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
        label="Sub-category (e.g. railway_rrb or gramin_bank_rrb)"
        value={subCategory}
        onChangeText={setSubCategory}
      />
      <Input
        label="Total vacancies (leave blank if unknown)"
        keyboardType="number-pad"
        value={totalVacancies}
        onChangeText={setTotalVacancies}
      />
      <Input
        label="Apply start (ISO with +05:30)"
        placeholder="2026-12-25T10:00:00+05:30"
        value={applyStart}
        onChangeText={setApplyStart}
      />
      <Input
        label="Apply end (ISO with +05:30)"
        placeholder="2027-01-15T23:59:00+05:30"
        value={applyEnd}
        onChangeText={setApplyEnd}
      />
      <Input label="Education summary" value={educationSummary} onChangeText={setEducationSummary} />
      <Input label="Description" multiline value={description} onChangeText={setDescription} />
      <Input label="Official source URL" value={officialSourceUrl} onChangeText={setOfficialSourceUrl} />
      <Input label="Official apply URL" value={officialApplyUrl} onChangeText={setOfficialApplyUrl} />

      <View style={styles.actions}>
        <Button title="Publish (Approved)" onPress={() => handleSave('approved')} loading={saveMut.isPending} />
        <Button title="Save as Draft" variant="outline" onPress={() => handleSave('draft')} />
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