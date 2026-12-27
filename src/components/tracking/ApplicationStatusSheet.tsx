import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APPLICATION_STATUSES, PASSWORD_WARNING } from '@/lib/constants';
import { toISTDateKey } from '@/lib/ist';
import type { ApplicationRecord, ApplicationStatus } from '@/types/database';
import {
  useDeleteApplicationMutation,
  useUpsertApplicationMutation,
} from '@/features/applications/queries';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export function ApplicationStatusSheet({
  visible,
  vacancyId,
  vacancyTitle,
  existing,
  onClose,
}: {
  visible: boolean;
  vacancyId: string;
  vacancyTitle: string;
  existing: ApplicationRecord | null | undefined;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const upsert = useUpsertApplicationMutation();
  const remove = useDeleteApplicationMutation();

  const [status, setStatus] = useState<ApplicationStatus>('saved');
  const [appNumber, setAppNumber] = useState('');
  const [appliedDate, setAppliedDate] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (visible) {
      setStatus(existing?.status ?? 'saved');
      setAppNumber(existing?.application_number ?? '');
      setAppliedDate(existing?.applied_date ?? '');
      setNotes(existing?.notes ?? '');
    }
  }, [visible, existing]);

  const handleStatusChange = (next: ApplicationStatus) => {
    setStatus(next);
    if (next === 'applied' && !appliedDate) {
      setAppliedDate(toISTDateKey(new Date()));
    }
  };

  const handleSave = async () => {
    try {
      await upsert.mutateAsync({
        vacancy_id: vacancyId,
        status,
        application_number: appNumber || null,
        applied_date: appliedDate || null,
        notes: notes || null,
      });
      onClose();
    } catch (err) {
      Alert.alert('Could not save tracking', err instanceof Error ? err.message : 'Try again');
    }
  };

  const handleRemove = () => {
    Alert.alert('Remove from tracker?', 'This deletes your tracking notes for this vacancy.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await remove.mutateAsync(vacancyId);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: colors.background }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={{ flex: 1, paddingRight: spacing.md }}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Track application</Text>
            <Text style={[styles.headerSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {vacancyTitle}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.label, { color: colors.textSecondary }]}>Status</Text>
          <View style={styles.wrap}>
            {APPLICATION_STATUSES.map((st) => (
              <Chip
                key={st.value}
                label={st.label}
                selected={status === st.value}
                onPress={() => handleStatusChange(st.value)}
              />
            ))}
          </View>

          <Input
            label="Application / Registration Number (optional)"
            placeholder="e.g. SSC2026XXXX"
            value={appNumber}
            onChangeText={setAppNumber}
          />
          <Input
            label="Applied Date (YYYY-MM-DD, IST)"
            placeholder="e.g. 2026-12-22"
            value={appliedDate}
            onChangeText={setAppliedDate}
          />
          <Input
            label="Notes (optional)"
            multiline
            placeholder="Exam centre, fee receipt ref, reminders..."
            value={notes}
            onChangeText={setNotes}
            helperText={PASSWORD_WARNING}
          />

          <View style={[styles.warningBox, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
            <Ionicons name="shield-outline" size={16} color={colors.warning} />
            <Text style={[styles.warningText, { color: colors.warning }]}>{PASSWORD_WARNING}</Text>
          </View>

          <Button title="Save status" onPress={handleSave} loading={upsert.isPending} />

          {existing ? (
            <Button
              title="Remove from My Applications"
              variant="ghost"
              style={{ marginTop: spacing.md }}
              loading={remove.isPending}
              onPress={handleRemove}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  headerSub: { fontSize: 13, marginTop: 2 },
  content: { padding: spacing.lg, paddingBottom: 40 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: spacing.lg,
  },
  warningText: { fontSize: 12, flex: 1, lineHeight: 17 },
});
