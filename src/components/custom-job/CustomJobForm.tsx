import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CUSTOM_JOB_STATUS_PRESETS, PASSWORD_WARNING } from '@/lib/constants';
import { customJobSchema, type CustomJobFormValues } from '@/features/custom-jobs/schemas';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export function CustomJobForm({
  defaultValues,
  submitLabel,
  loading,
  onSubmit,
}: {
  defaultValues?: Partial<CustomJobFormValues>;
  submitLabel: string;
  loading: boolean;
  onSubmit: (values: CustomJobFormValues) => void | Promise<void>;
}) {
  const { colors } = useTheme();
  const [newRound, setNewRound] = useState('');
  const [newRoundAt, setNewRoundAt] = useState('');
  const [newRoundNotes, setNewRoundNotes] = useState('');

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CustomJobFormValues>({
    resolver: zodResolver(customJobSchema),
    defaultValues: {
      company: '',
      role: '',
      job_url: '',
      location: '',
      salary: '',
      apply_deadline_at: '',
      applied_date: '',
      contact_person: '',
      notes: '',
      resume_version: '',
      custom_status: 'Saved',
      is_applied: false,
      interview_dates: [],
      ...defaultValues,
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'interview_dates' });
  const currentStatus = watch('custom_status');

  const addInterviewRound = () => {
    if (!newRound.trim() || !newRoundAt.trim()) return;
    append({
      round: newRound.trim(),
      at: newRoundAt.trim(),
      notes: newRoundNotes.trim() || null,
    });
    setNewRound('');
    setNewRoundAt('');
    setNewRoundNotes('');
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Controller
          control={control}
          name="company"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Company *"
              placeholder="e.g. Acme Corp"
              value={value}
              onChangeText={onChange}
              error={errors.company?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="role"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Role *"
              placeholder="e.g. Software Engineer Intern"
              value={value}
              onChangeText={onChange}
              error={errors.role?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="job_url"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Job link"
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://..."
              value={value}
              onChangeText={onChange}
              error={errors.job_url?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="location"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Location"
              placeholder="Bengaluru / Remote"
              value={value}
              onChangeText={onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="salary"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Salary / Stipend"
              placeholder="e.g. ₹12 LPA or ₹30,000/month"
              value={value}
              onChangeText={onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="apply_deadline_at"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Apply deadline (YYYY-MM-DD, IST)"
              placeholder="e.g. 2026-12-31"
              value={value}
              onChangeText={onChange}
              helperText="Reminders fire 3 days before this date if not marked Applied."
            />
          )}
        />
        <Controller
          control={control}
          name="applied_date"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Applied date (YYYY-MM-DD, IST)"
              placeholder="e.g. 2026-12-22"
              value={value}
              onChangeText={onChange}
              error={errors.applied_date?.message}
            />
          )}
        />

        <Text style={[styles.label, { color: colors.textSecondary }]}>Custom status *</Text>
        <View style={styles.wrap}>
          {CUSTOM_JOB_STATUS_PRESETS.map((preset) => (
            <Chip
              key={preset}
              label={preset}
              selected={currentStatus === preset}
              onPress={() => {
                setValue('custom_status', preset);
                if (preset !== 'Saved' && preset !== 'Rejected') {
                  setValue('is_applied', true);
                }
              }}
            />
          ))}
        </View>
        <Controller
          control={control}
          name="custom_status"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Or type custom status"
              placeholder="e.g. OA, HR round, Final loop"
              value={value}
              onChangeText={onChange}
              error={errors.custom_status?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="is_applied"
          render={({ field: { onChange, value } }) => (
            <View style={[styles.switchRow, { borderColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>Marked as Applied</Text>
                <Text style={[styles.switchSub, { color: colors.textMuted }]}>
                  Stops pre-deadline "not applied" reminders
                </Text>
              </View>
              <Switch value={value} onValueChange={onChange} />
            </View>
          )}
        />

        <Controller
          control={control}
          name="contact_person"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Contact person / Recruiter"
              placeholder="Name, email or LinkedIn handle"
              value={value}
              onChangeText={onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="resume_version"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Resume version"
              placeholder="e.g. Backend_v3_Dec2026.pdf"
              value={value}
              onChangeText={onChange}
            />
          )}
        />

        <Card style={styles.roundCard}>
          <Text style={[styles.label, { color: colors.text }]}>Interview / OA Dates</Text>
          {fields.map((field, index) => (
            <View key={field.id} style={[styles.roundItem, { backgroundColor: colors.surfaceAlt }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{field.round}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{field.at}</Text>
                {field.notes ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>{field.notes}</Text>
                ) : null}
              </View>
              <Button title="Remove" variant="ghost" size="sm" onPress={() => remove(index)} />
            </View>
          ))}
          <Input
            label="Round name"
            placeholder="e.g. OA / HR Round"
            value={newRound}
            onChangeText={setNewRound}
          />
          <Input
            label="Date & time (IST)"
            placeholder="e.g. 2026-12-28 10:00 AM"
            value={newRoundAt}
            onChangeText={setNewRoundAt}
          />
          <Input
            label="Round notes (optional)"
            placeholder="Platform, interviewer, prep links"
            value={newRoundNotes}
            onChangeText={setNewRoundNotes}
          />
          <Button title="Add round" variant="outline" size="sm" onPress={addInterviewRound} />
        </Card>

        <Controller
          control={control}
          name="notes"
          render={({ field: { onChange, value } }) => (
            <Input
              label="Notes"
              multiline
              placeholder="JD highlights, referral notes, feedback..."
              value={value}
              onChangeText={onChange}
              helperText={PASSWORD_WARNING}
            />
          )}
        />

        <Button title={submitLabel} onPress={handleSubmit(onSubmit)} loading={loading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    marginBottom: spacing.md,
  },
  switchLabel: { fontSize: 14, fontWeight: '600' },
  switchSub: { fontSize: 12, marginTop: 2 },
  roundCard: { marginBottom: spacing.md, gap: spacing.xs },
  roundItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.xs,
  },
});
