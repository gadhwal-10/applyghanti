import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { toISTDateKey } from '@/lib/ist';
import {
  useCustomJobQuery,
  useDeleteCustomJobMutation,
  useToggleArchiveCustomJobMutation,
  useUpdateCustomJobMutation,
} from '@/features/custom-jobs/queries';
import type { CustomJobFormValues } from '@/features/custom-jobs/schemas';
import { CustomJobForm } from '@/components/custom-job/CustomJobForm';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function CustomJobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { data: job, isLoading, isError, refetch } = useCustomJobQuery(id);
  const updateJob = useUpdateCustomJobMutation();
  const toggleArchive = useToggleArchiveCustomJobMutation();
  const deleteJob = useDeleteCustomJobMutation();

  if (isLoading) return <LoadingState label="Loading job..." />;
  if (isError || !job) return <ErrorState message="Custom job not found." onRetry={refetch} />;

  const handleUpdate = async (values: CustomJobFormValues) => {
    try {
      await updateJob.mutateAsync({ id: job.id, values });
      Alert.alert('Saved', 'Custom job updated.');
    } catch (err) {
      Alert.alert('Update failed', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  const handleArchive = async () => {
    await toggleArchive.mutateAsync({ id: job.id, archive: !job.is_archived });
    router.back();
  };

  const handleDelete = () => {
    Alert.alert('Delete custom job?', 'This removes the job permanently.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteJob.mutateAsync(job.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.actions}>
        {job.job_url ? (
          <Button
            title="Open job link"
            variant="outline"
            size="sm"
            onPress={() => WebBrowser.openBrowserAsync(job.job_url!)}
          />
        ) : null}
        <Button
          title={job.is_archived ? 'Unarchive' : 'Archive'}
          variant="secondary"
          size="sm"
          loading={toggleArchive.isPending}
          onPress={handleArchive}
        />
        <Button
          title="Delete"
          variant="danger"
          size="sm"
          loading={deleteJob.isPending}
          onPress={handleDelete}
        />
      </View>

      <Text style={[styles.hint, { color: colors.textMuted }]}>
        Private to your account only.
      </Text>

      <CustomJobForm
        submitLabel="Save changes"
        loading={updateJob.isPending}
        onSubmit={handleUpdate}
        defaultValues={{
          company: job.company,
          role: job.role,
          job_url: job.job_url ?? '',
          location: job.location ?? '',
          salary: job.salary ?? '',
          apply_deadline_at: job.apply_deadline_at ? toISTDateKey(job.apply_deadline_at) : '',
          applied_date: job.applied_date ?? '',
          contact_person: job.contact_person ?? '',
          notes: job.notes ?? '',
          resume_version: job.resume_version ?? '',
          custom_status: job.custom_status,
          is_applied: job.is_applied,
          interview_dates: job.interview_dates ?? [],
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  hint: {
    fontSize: 12,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
});
