import React from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { CustomJobForm } from '@/components/custom-job/CustomJobForm';
import { useCreateCustomJobMutation } from '@/features/custom-jobs/queries';
import type { CustomJobFormValues } from '@/features/custom-jobs/schemas';

export default function NewCustomJobScreen() {
  const createJob = useCreateCustomJobMutation();

  const handleSubmit = async (values: CustomJobFormValues) => {
    try {
      await createJob.mutateAsync(values);
      router.back();
    } catch (err) {
      Alert.alert('Could not save job', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  return (
    <CustomJobForm
      submitLabel="Save custom job"
      loading={createJob.isPending}
      onSubmit={handleSubmit}
    />
  );
}
