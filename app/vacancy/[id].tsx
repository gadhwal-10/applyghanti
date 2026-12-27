import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { APPLICATION_STATUS_LABEL, CATEGORY_LABEL_MAP, CHECK_NOTIFICATION } from '@/lib/constants';
import { formatDeadlineCountdown, formatISTDate, formatISTDateTime } from '@/lib/ist';
import {
  displayOrCheck,
  formatAgeRelaxations,
  formatFeeDetails,
  formatTotalVacancies,
  getRrbDistinctionBadge,
} from '@/features/vacancies/formatters';
import { getVacancyPdfSignedUrl, useVacancyDetailQuery } from '@/features/vacancies/queries';
import { useEligibilityProfileQuery } from '@/features/eligibility/queries';
import { evaluateEligibility } from '@/features/eligibility/engine';
import { useApplicationByVacancyQuery } from '@/features/applications/queries';
import { useAuth } from '@/features/auth/AuthProvider';
import { EligibilityCard } from '@/components/vacancy/EligibilityCard';
import { ApplicationStatusSheet } from '@/components/tracking/ApplicationStatusSheet';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DisclaimerFooter, OfflineBanner } from '@/components/ui/Banners';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

function DetailRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

export default function VacancyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [trackingOpen, setTrackingOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useVacancyDetailQuery(id);
  const { data: eligibilityProfile } = useEligibilityProfileQuery();
  const { data: application } = useApplicationByVacancyQuery(id);

  const eligibility = useMemo(() => {
    if (!data?.vacancy) return null;
    return evaluateEligibility(data.vacancy, eligibilityProfile);
  }, [data?.vacancy, eligibilityProfile]);

  const openUrl = async (url: string | null | undefined, label: string) => {
    if (!url) {
      Alert.alert(label, 'Not available — please check the official portal.');
      return;
    }
    await WebBrowser.openBrowserAsync(url);
  };

  const openPdf = async () => {
    if (!data?.vacancy) return;
    if (data.vacancy.notification_pdf_path) {
      const signed = await getVacancyPdfSignedUrl(data.vacancy.notification_pdf_path);
      if (signed) {
        await WebBrowser.openBrowserAsync(signed);
        return;
      }
    }
    await openUrl(data.vacancy.notification_pdf_url, 'Official notification PDF');
  };

  if (isLoading) return <LoadingState label="Loading vacancy details..." />;
  if (isError || !data) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Vacancy not found.'}
        onRetry={refetch}
      />
    );
  }

  const { vacancy, posts, updates } = data;
  const rrbBadge = getRrbDistinctionBadge(vacancy.sub_category);
  const feeLines = formatFeeDetails(vacancy.fee_details);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <OfflineBanner />
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header Card */}
        <Card style={styles.section}>
          <View style={styles.badges}>
            <Badge
              label={
                vacancy.lifecycle_status === 'closing_soon'
                  ? `Closing soon • ${formatDeadlineCountdown(vacancy.apply_end_at)}`
                  : vacancy.lifecycle_status.replace('_', ' ').toUpperCase()
              }
              tone={
                vacancy.lifecycle_status === 'closing_soon'
                  ? 'danger'
                  : vacancy.lifecycle_status === 'upcoming'
                  ? 'info'
                  : 'success'
              }
            />
            {vacancy.is_new ? <Badge label="NEW" tone="new" /> : null}
            {vacancy.is_dummy ? <Badge label="DUMMY" tone="dummy" /> : null}
            {rrbBadge ? <Badge label={rrbBadge.label} tone={rrbBadge.tone} /> : null}
            {application ? (
              <Badge label={`Tracked: ${APPLICATION_STATUS_LABEL[application.status]}`} tone="primary" />
            ) : null}
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{vacancy.title}</Text>
          <Text style={[styles.org, { color: colors.textSecondary }]}>{vacancy.organisation}</Text>
          <Text style={[styles.cat, { color: colors.textMuted }]}>
            {CATEGORY_LABEL_MAP[vacancy.category]}
          </Text>

          {vacancy.description ? (
            <Text style={[styles.desc, { color: colors.textSecondary }]}>{vacancy.description}</Text>
          ) : null}

          <View style={styles.actionRow}>
            <Button
              title={application ? `Status: ${APPLICATION_STATUS_LABEL[application.status]}` : 'Save / Track'}
              style={{ flex: 1 }}
              onPress={() => {
                if (!user) {
                  router.push('/(auth)/sign-in');
                  return;
                }
                setTrackingOpen(true);
              }}
            />
            <Button
              title="Apply officially"
              variant="outline"
              style={{ flex: 1 }}
              onPress={() => openUrl(vacancy.official_apply_url, 'Official apply link')}
            />
          </View>
        </Card>

        {/* Eligibility */}
        {eligibility ? <EligibilityCard result={eligibility} isSignedIn={Boolean(user)} /> : null}

        {/* Important Dates (IST) */}
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Important Dates (IST)</Text>
          <DetailRow label="Apply start" value={formatISTDateTime(vacancy.apply_start_at)} />
          <DetailRow label="Apply end" value={formatISTDateTime(vacancy.apply_end_at)} />
          <DetailRow label="Fee deadline" value={formatISTDateTime(vacancy.fee_deadline_at)} />
          <DetailRow
            label="Correction window"
            value={
              vacancy.correction_start_at || vacancy.correction_end_at
                ? `${formatISTDate(vacancy.correction_start_at)} – ${formatISTDate(vacancy.correction_end_at)}`
                : CHECK_NOTIFICATION
            }
          />
          <DetailRow
            label="Admit card"
            value={vacancy.admit_card_text ?? formatISTDate(vacancy.admit_card_date)}
          />
          <DetailRow
            label="Exam date"
            value={vacancy.exam_date_text ?? formatISTDate(vacancy.exam_date)}
          />
          <DetailRow
            label="Result date"
            value={vacancy.result_date_text ?? formatISTDate(vacancy.result_date)}
          />
        </Card>

        {/* Posts & Vacancies */}
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Posts & Vacancies</Text>
          <DetailRow label="Total vacancies" value={formatTotalVacancies(vacancy)} />
          <DetailRow label="Pay level" value={displayOrCheck(vacancy.pay_level)} />
          <DetailRow label="Location" value={displayOrCheck(vacancy.location)} />

          {posts.length > 0 ? (
            <View style={styles.subBlock}>
              <Text style={[styles.subHeading, { color: colors.textSecondary }]}>Post breakdown</Text>
              {posts.map((p) => (
                <View key={p.id} style={[styles.miniCard, { backgroundColor: colors.surfaceAlt }]}>
                  <Text style={[styles.miniTitle, { color: colors.text }]}>{p.post_name}</Text>
                  <Text style={[styles.miniText, { color: colors.textSecondary }]}>
                    Vacancies: {displayOrCheck(p.vacancy_count)} • Age: {p.age_min ?? '—'}–{p.age_max ?? '—'} • Pay: {displayOrCheck(p.pay_level)}
                  </Text>
                  <Text style={[styles.miniText, { color: colors.textMuted }]}>
                    Education: {displayOrCheck(p.education_summary)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {vacancy.state_wise_vacancies && vacancy.state_wise_vacancies.length > 0 ? (
            <View style={styles.subBlock}>
              <Text style={[styles.subHeading, { color: colors.textSecondary }]}>State-wise vacancies</Text>
              {vacancy.state_wise_vacancies.map((sw, idx) => (
                <DetailRow
                  key={`${sw.state}-${idx}`}
                  label={sw.state}
                  value={displayOrCheck(sw.count)}
                />
              ))}
            </View>
          ) : null}
        </Card>

        {/* Eligibility & Requirements */}
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Eligibility & Requirements</Text>
          <DetailRow
            label="Age limit"
            value={
              vacancy.age_min !== null || vacancy.age_max !== null
                ? `${vacancy.age_min ?? '—'} to ${vacancy.age_max ?? '—'} yrs (as on ${formatISTDate(vacancy.age_reference_date)})`
                : CHECK_NOTIFICATION
            }
          />
          <DetailRow label="Age relaxations" value={formatAgeRelaxations(vacancy.age_relaxations)} />
          <DetailRow label="Education" value={displayOrCheck(vacancy.education_summary)} />
          <DetailRow
            label="Local language"
            value={
              vacancy.local_languages.length > 0
                ? vacancy.local_languages.join(', ')
                : CHECK_NOTIFICATION
            }
          />
          <DetailRow
            label="Fee"
            value={feeLines.join('\n')}
          />
          <DetailRow
            label="Selection stages"
            value={
              vacancy.selection_stages.length > 0
                ? vacancy.selection_stages.join(' → ')
                : CHECK_NOTIFICATION
            }
          />
          <DetailRow
            label="Documents required"
            value={
              vacancy.required_documents.length > 0
                ? vacancy.required_documents.join(', ')
                : CHECK_NOTIFICATION
            }
          />

          {vacancy.physical_standards && vacancy.physical_standards.length > 0 ? (
            <View style={styles.subBlock}>
              <Text style={[styles.subHeading, { color: colors.textSecondary }]}>Physical standards</Text>
              {vacancy.physical_standards.map((ps, idx) => (
                <View key={idx} style={[styles.miniCard, { backgroundColor: colors.surfaceAlt }]}>
                  <Text style={[styles.miniTitle, { color: colors.text }]}>
                    {ps.gender.toUpperCase()} • {ps.category.toUpperCase()}
                  </Text>
                  <Text style={[styles.miniText, { color: colors.textSecondary }]}>
                    Height: {ps.height_cm ? `${ps.height_cm} cm` : '—'} • Weight:{' '}
                    {ps.weight_kg ? `${ps.weight_kg} kg` : '—'} • Chest:{' '}
                    {ps.chest_unexpanded_cm || ps.chest_expanded_cm
                      ? `${ps.chest_unexpanded_cm ?? '—'}/${ps.chest_expanded_cm ?? '—'} cm`
                      : '—'}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </Card>

        {/* Official Links & Corrigenda */}
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Links & Verification</Text>
          <DetailRow label="Last verified" value={formatISTDateTime(vacancy.last_verified_at)} />
          <View style={styles.linkButtons}>
            <Button title="Notification PDF" variant="outline" size="sm" onPress={openPdf} />
            <Button
              title="Official source"
              variant="outline"
              size="sm"
              onPress={() => openUrl(vacancy.official_source_url, 'Official source')}
            />
          </View>
          {vacancy.discovery_source_name ? (
            <View style={styles.creditBox}>
              <Text style={[styles.creditText, { color: colors.textMuted }]}>
                Discovered via {vacancy.discovery_source_name} (verified against official source).
              </Text>
              {vacancy.discovery_source_url ? (
                <Button
                  title={`Open ${vacancy.discovery_source_name}`}
                  variant="ghost"
                  size="sm"
                  onPress={() => openUrl(vacancy.discovery_source_url, vacancy.discovery_source_name!)}
                />
              ) : null}
            </View>
          ) : null}

          {updates.length > 0 ? (
            <View style={styles.subBlock}>
              <Text style={[styles.subHeading, { color: colors.textSecondary }]}>
                Corrigenda & Date Changes
              </Text>
              {updates.map((upd) => (
                <View key={upd.id} style={[styles.miniCard, { backgroundColor: colors.warningSoft }]}>
                  <Text style={[styles.miniTitle, { color: colors.warning }]}>
                    [{upd.update_type.toUpperCase()}] {upd.title}
                  </Text>
                  {upd.summary ? (
                    <Text style={[styles.miniText, { color: colors.text }]}>{upd.summary}</Text>
                  ) : null}
                  <Text style={[styles.miniText, { color: colors.textMuted }]}>
                    Detected: {formatISTDateTime(upd.detected_at)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </Card>

        <DisclaimerFooter />
      </ScrollView>

      <ApplicationStatusSheet
        visible={trackingOpen}
        vacancyId={vacancy.id}
        vacancyTitle={vacancy.title}
        existing={application}
        onClose={() => setTrackingOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 40 },
  section: { marginBottom: spacing.md },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm },
  title: { fontSize: 20, fontWeight: '800', lineHeight: 26 },
  org: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  cat: { fontSize: 12, marginTop: 2 },
  desc: { fontSize: 14, lineHeight: 20, marginTop: spacing.md },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 13, flex: 1 },
  rowValue: { fontSize: 13, fontWeight: '600', flex: 1.5, textAlign: 'right' },
  subBlock: { marginTop: spacing.md, gap: spacing.sm },
  subHeading: { fontSize: 13, fontWeight: '700' },
  miniCard: { padding: spacing.sm, borderRadius: 8, gap: 2 },
  miniTitle: { fontSize: 13, fontWeight: '700' },
  miniText: { fontSize: 12, lineHeight: 17 },
  linkButtons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
  creditBox: { marginTop: spacing.md, alignItems: 'flex-start' },
  creditText: { fontSize: 12, lineHeight: 17 },
});
