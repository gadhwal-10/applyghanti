import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  EDUCATION_LEVELS,
  GENDER_OPTIONS,
  INDIAN_LANGUAGES,
  INDIAN_STATES,
  RESERVATION_CATEGORIES,
} from '@/lib/constants';
import type { EducationLevel, GenderType, ReservationCategory } from '@/types/database';
import {
  useDeleteEligibilityProfileMutation,
  useEligibilityProfileQuery,
  useSaveEligibilityProfileMutation,
} from '@/features/eligibility/queries';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

function parseNum(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v.trim());
  return Number.isFinite(n) ? n : null;
}

export default function EligibilityProfileScreen() {
  const { colors } = useTheme();
  const { data: existing, isLoading } = useEligibilityProfileQuery();
  const saveMut = useSaveEligibilityProfileMutation();
  const deleteMut = useDeleteEligibilityProfileMutation();

  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<GenderType | null>(null);
  const [category, setCategory] = useState<ReservationCategory | null>(null);
  const [isPwbd, setIsPwbd] = useState(false);
  const [isExSm, setIsExSm] = useState(false);
  const [domicileState, setDomicileState] = useState<string | null>(null);
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(null);
  const [educationStream, setEducationStream] = useState('');
  const [educationPercentage, setEducationPercentage] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [chestUnexp, setChestUnexp] = useState('');
  const [chestExp, setChestExp] = useState('');

  useEffect(() => {
    if (existing) {
      setDob(existing.date_of_birth ?? '');
      setGender(existing.gender);
      setCategory(existing.category);
      setIsPwbd(existing.is_pwbd);
      setIsExSm(existing.is_ex_serviceman);
      setDomicileState(existing.domicile_state);
      setEducationLevel(existing.education_level);
      setEducationStream(existing.education_stream ?? '');
      setEducationPercentage(
        existing.education_percentage !== null ? String(existing.education_percentage) : ''
      );
      setLanguages(existing.languages ?? []);
      setHeightCm(existing.height_cm !== null ? String(existing.height_cm) : '');
      setWeightKg(existing.weight_kg !== null ? String(existing.weight_kg) : '');
      setChestUnexp(
        existing.chest_unexpanded_cm !== null ? String(existing.chest_unexpanded_cm) : ''
      );
      setChestExp(existing.chest_expanded_cm !== null ? String(existing.chest_expanded_cm) : '');
    }
  }, [existing]);

  if (isLoading) return <LoadingState label="Loading eligibility profile..." />;

  const toggleLanguage = (lang: string) => {
    setLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const handleSave = async () => {
    if (dob.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) {
      Alert.alert('Invalid date', 'Please enter Date of Birth as YYYY-MM-DD (e.g. 2001-04-15).');
      return;
    }

    try {
      await saveMut.mutateAsync({
        date_of_birth: dob.trim() || null,
        gender,
        category,
        is_pwbd: isPwbd,
        is_ex_serviceman: isExSm,
        domicile_state: domicileState,
        education_level: educationLevel,
        education_stream: educationStream.trim() || null,
        education_percentage: parseNum(educationPercentage),
        languages,
        height_cm: parseNum(heightCm),
        weight_kg: parseNum(weightKg),
        chest_unexpanded_cm: parseNum(chestUnexp),
        chest_expanded_cm: parseNum(chestExp),
      });
      Alert.alert('Saved', 'Eligibility profile saved privately to your account.');
    } catch (err) {
      Alert.alert('Could not save', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete eligibility data?',
      'This removes your optional date of birth, category, education, languages, and physical measurements without deleting your account.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete data',
          style: 'destructive',
          onPress: async () => {
            await deleteMut.mutateAsync();
            setDob('');
            setGender(null);
            setCategory(null);
            setIsPwbd(false);
            setIsExSm(false);
            setDomicileState(null);
            setEducationLevel(null);
            setEducationStream('');
            setEducationPercentage('');
            setLanguages([]);
            setHeightCm('');
            setWeightKg('');
            setChestUnexp('');
            setChestExp('');
            Alert.alert('Deleted', 'Your eligibility data has been deleted.');
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          Completely optional. Used strictly to check whether you appear eligible for government
          vacancies. You can delete this data anytime.
        </Text>

        <Card style={styles.section}>
          <Input
            label="Date of birth (YYYY-MM-DD)"
            placeholder="e.g. 2001-04-15"
            value={dob}
            onChangeText={setDob}
          />

          <Text style={[styles.label, { color: colors.textSecondary }]}>Gender</Text>
          <View style={styles.wrap}>
            {GENDER_OPTIONS.map((g) => (
              <Chip
                key={g.value}
                label={g.label}
                selected={gender === g.value}
                onPress={() => setGender(gender === g.value ? null : g.value)}
              />
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Category</Text>
          <View style={styles.wrap}>
            {RESERVATION_CATEGORIES.map((c) => (
              <Chip
                key={c.value}
                label={c.label}
                selected={category === c.value}
                onPress={() => setCategory(category === c.value ? null : c.value)}
              />
            ))}
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>PwBD candidate</Text>
            <Switch value={isPwbd} onValueChange={setIsPwbd} />
          </View>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Ex-Serviceman</Text>
            <Switch value={isExSm} onValueChange={setIsExSm} />
          </View>
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Domicile state / UT</Text>
          <View style={styles.wrap}>
            {INDIAN_STATES.filter((s) => s !== 'All India').map((s) => (
              <Chip
                key={s}
                label={s}
                selected={domicileState === s}
                onPress={() => setDomicileState(domicileState === s ? null : s)}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Highest education</Text>
          <View style={styles.wrap}>
            {EDUCATION_LEVELS.map((e) => (
              <Chip
                key={e.value}
                label={e.label}
                selected={educationLevel === e.value}
                onPress={() => setEducationLevel(educationLevel === e.value ? null : e.value)}
              />
            ))}
          </View>
          <Input
            label="Stream / Degree (optional)"
            placeholder="e.g. B.Tech CSE, B.Com, B.Sc"
            value={educationStream}
            onChangeText={setEducationStream}
          />
          <Input
            label="Percentage / equivalent (optional)"
            keyboardType="decimal-pad"
            placeholder="e.g. 68.5"
            value={educationPercentage}
            onChangeText={setEducationPercentage}
          />
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Languages known</Text>
          <View style={styles.wrap}>
            {INDIAN_LANGUAGES.map((l) => (
              <Chip
                key={l}
                label={l}
                selected={languages.includes(l)}
                onPress={() => toggleLanguage(l)}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Physical standards (optional, for Police/Defence)
          </Text>
          <Input
            label="Height (cm)"
            keyboardType="decimal-pad"
            placeholder="e.g. 170"
            value={heightCm}
            onChangeText={setHeightCm}
          />
          <Input
            label="Weight (kg)"
            keyboardType="decimal-pad"
            placeholder="e.g. 65"
            value={weightKg}
            onChangeText={setWeightKg}
          />
          <Input
            label="Chest — unexpanded (cm)"
            keyboardType="decimal-pad"
            placeholder="e.g. 81"
            value={chestUnexp}
            onChangeText={setChestUnexp}
          />
          <Input
            label="Chest — expanded (cm)"
            keyboardType="decimal-pad"
            placeholder="e.g. 86"
            value={chestExp}
            onChangeText={setChestExp}
          />
        </Card>

        <Button title="Save eligibility profile" onPress={handleSave} loading={saveMut.isPending} />

        {existing ? (
          <Button
            title="Delete my eligibility data"
            variant="danger"
            loading={deleteMut.isPending}
            onPress={handleDelete}
            style={{ marginTop: spacing.md }}
          />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 48 },
  intro: { fontSize: 13, lineHeight: 19, marginBottom: spacing.md },
  section: { marginBottom: spacing.md },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: spacing.sm },
  label: { fontSize: 13, fontWeight: '700', marginBottom: spacing.sm, marginTop: spacing.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.xs },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  switchLabel: { fontSize: 14, fontWeight: '600' },
});
