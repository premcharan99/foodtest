import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Droplets,
  Flame,
  Info,
  Leaf,
  Scale,
  ShieldCheck,
  Sparkles,
  Wheat,
} from 'lucide-react';
import type { NutritionAnalysisResult } from '../../shared/nutrition';

interface NutritionResultsProps {
  result: NutritionAnalysisResult;
  previewUrl: string | null;
  onNewScan: () => void;
}

function formatMetric(value: number | null, unit: string): string {
  if (value === null || Number.isNaN(value)) {
    return 'Not estimable';
  }
  return `${Math.round(value * 10) / 10} ${unit}`;
}

function getCategoryBadgeClasses(category: 'Low' | 'Medium' | 'High' | null): string {
  switch (category) {
    case 'Low':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'Medium':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'High':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    default:
      return 'bg-slate-800 text-slate-300 border-slate-700';
  }
}

function getGiSourceLabel(sourceType: NutritionAnalysisResult['glycemicIndex']['sourceType']): string {
  switch (sourceType) {
    case 'verified_reference':
      return 'Verified Reference GI';
    case 'estimated':
      return 'AI-Estimated GI';
    default:
      return 'GI Unavailable';
  }
}

export function NutritionResults({ result, previewUrl, onNewScan }: NutritionResultsProps) {
  const showUncertaintyWarning =
    !result.isFoodDetected ||
    result.identificationConfidence === 'low' ||
    result.identificationConfidence === 'unidentified' ||
    Boolean(result.uncertaintyNotice);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="mx-auto w-full max-w-3xl space-y-5 pb-12"
    >
      {/* Top Privacy & Estimation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Ephemeral Session Only — Image &amp; results are not saved anywhere</span>
        </div>
        <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
          AI Estimate • Not 100% Exact
        </span>
      </div>

      {/* Uncertainty / Non-Food Warning */}
      {showUncertaintyWarning && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-amber-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-amber-100">
                {!result.isFoodDetected
                  ? 'Food could not be confidently detected'
                  : `Identification confidence: ${result.identificationConfidence}`}
              </p>
              <p className="text-amber-200/90">
                {result.uncertaintyNotice ||
                  'The image may be unclear, partially obscured, or contain mixed ingredients whose exact nutrition cannot be verified.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Hero Summary Card (Primary Metrics 1 & 2 + Temporary In-Memory Preview) */}
      <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/80 shadow-xl">
        <div className="grid gap-5 p-5 sm:grid-cols-[160px_1fr] sm:items-center sm:p-6">
          {previewUrl && (
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 sm:w-40">
              <img
                src={previewUrl}
                alt={result.foodName ?? 'Scanned food'}
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded-md bg-slate-950/80 px-2 py-0.5 text-[10px] font-medium text-slate-300 backdrop-blur">
                In-memory only
              </span>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                {result.foodCategory ?? 'Category unavailable'}
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-300 capitalize">
                Confidence: {result.identificationConfidence}
              </span>
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {result.foodName ?? 'Unidentified Food Item'}
            </h2>

            <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-300">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <span className="font-semibold text-slate-200">Estimated Serving Size: </span>
                <span>{result.estimatedServingSize ?? 'Could not estimate portion'}</span>
                {result.portionEstimationReasoning && (
                  <p className="mt-1 text-slate-400">{result.portionEstimationReasoning}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Primary Metrics 3, 4, 5, 6: Calories & Macros */}
        <div className="grid grid-cols-2 gap-3 border-t border-slate-800 bg-slate-950/40 p-5 sm:grid-cols-4 sm:p-6">
          <MetricCard
            label="Calories (Est.)"
            value={formatMetric(result.caloriesKcal, 'kcal')}
            icon={<Flame className="h-4 w-4 text-orange-400" />}
            accent="border-orange-500/20"
          />
          <MetricCard
            label="Total Carbs (Est.)"
            value={formatMetric(result.totalCarbohydratesGrams, 'g')}
            icon={<Wheat className="h-4 w-4 text-amber-400" />}
            accent="border-amber-500/20"
          />
          <MetricCard
            label="Protein (Est.)"
            value={formatMetric(result.proteinGrams, 'g')}
            icon={<Sparkles className="h-4 w-4 text-sky-400" />}
            accent="border-sky-500/20"
          />
          <MetricCard
            label="Total Fat (Est.)"
            value={formatMetric(result.totalFatGrams, 'g')}
            icon={<Droplets className="h-4 w-4 text-rose-400" />}
            accent="border-rose-500/20"
          />
        </div>

        {/* Primary Metric 7: Glycemic Index (distinguishing Estimated vs Verified Reference) */}
        <div className="border-t border-slate-800 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-indigo-500/15 p-2 text-indigo-300">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Glycemic Index (GI)
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-white">
                    {result.glycemicIndex.value !== null
                      ? Math.round(result.glycemicIndex.value)
                      : 'Not estimable'}
                  </span>
                  {result.glycemicIndex.category && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getCategoryBadgeClasses(
                        result.glycemicIndex.category
                      )}`}
                    >
                      {result.glycemicIndex.category} GI
                    </span>
                  )}
                </div>
              </div>
            </div>

            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
              {getGiSourceLabel(result.glycemicIndex.sourceType)}
            </span>
          </div>

          {result.glycemicIndex.explanation && (
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              {result.glycemicIndex.explanation}
            </p>
          )}
        </div>
      </div>

      {/* Additional Nutritional Details */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Carbohydrates, Fiber, Sugars & Water */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">Additional Nutrition Breakdown (Est.)</h3>
          <dl className="space-y-2.5 text-sm">
            <DetailRow label="Dietary Fiber" value={formatMetric(result.fiberGrams, 'g')} />
            <DetailRow label="Natural Sugars" value={formatMetric(result.naturalSugarsGrams, 'g')} />
            <DetailRow
              label="Water Content"
              value={result.waterContent ?? 'Not estimable'}
            />
            <DetailRow
              label="Glycemic Load (GL)"
              value={
                result.glycemicLoad.value !== null
                  ? `${Math.round(result.glycemicLoad.value * 10) / 10}${
                      result.glycemicLoad.category ? ` (${result.glycemicLoad.category})` : ''
                    }`
                  : 'Not estimable'
              }
            />
          </dl>
          {result.glycemicLoad.basisNote && (
            <p className="text-xs text-slate-400">{result.glycemicLoad.basisNote}</p>
          )}
          {result.bloodSugarImpact && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-300">
              <span className="font-semibold text-slate-200">Blood Sugar Impact: </span>
              {result.bloodSugarImpact}
            </div>
          )}
        </div>

        {/* Ingredients, Vitamins & Minerals */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">Ingredients &amp; Micronutrients</h3>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-400">Visible / Likely Ingredients</p>
            <TagList items={result.ingredients} emptyText="No identifiable ingredients listed" />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-400">Notable Vitamins</p>
            <TagList items={result.vitamins} emptyText="Not confidently estimable" tone="emerald" />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-400">Notable Minerals</p>
            <TagList items={result.minerals} emptyText="Not confidently estimable" tone="sky" />
          </div>
        </div>
      </div>

      {/* Health Benefits & Nutritional Concerns */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <Leaf className="h-4 w-4" />
            <h3>Health Benefits</h3>
          </div>
          {result.healthBenefits.length > 0 ? (
            <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
              {result.healthBenefits.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No specific benefits identified from this image.</p>
          )}
        </div>

        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            <h3>Nutritional Concerns</h3>
          </div>
          {result.nutritionalConcerns.length > 0 ? (
            <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
              {result.nutritionalConcerns.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No major concerns flagged.</p>
          )}
        </div>
      </div>

      {/* Disclaimer & New Scan CTA */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-xs leading-relaxed text-slate-400">
        {result.estimationDisclaimer}
      </div>

      <div className="flex justify-center pt-2">
        <button
          type="button"
          onClick={onNewScan}
          className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-6 py-4 text-base font-semibold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 sm:w-auto"
        >
          <Camera className="h-5 w-5" />
          Scan Another Food (Clears Current Result)
        </button>
      </div>
    </motion.div>
  );
}

function MetricCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className={`rounded-2xl border ${accent} bg-slate-900/90 p-3.5`}>
      <div className="flex items-center gap-1.5 text-xs text-slate-400">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-1.5 text-lg font-bold text-white">{value}</p>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-2 last:border-0 last:pb-0">
      <dt className="text-slate-400">{label}</dt>
      <dd className="text-right font-medium text-slate-100">{value}</dd>
    </div>
  );
}

function TagList({
  items,
  emptyText,
  tone = 'slate',
}: {
  items: string[];
  emptyText: string;
  tone?: 'slate' | 'emerald' | 'sky';
}) {
  if (items.length === 0) {
    return <p className="text-xs text-slate-500">{emptyText}</p>;
  }

  const toneClass =
    tone === 'emerald'
      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
      : tone === 'sky'
        ? 'border-sky-500/25 bg-sky-500/10 text-sky-200'
        : 'border-slate-700 bg-slate-800/80 text-slate-200';

  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item, idx) => (
        <span key={idx} className={`rounded-full border px-2.5 py-0.5 text-xs ${toneClass}`}>
          {item}
        </span>
      ))}
    </div>
  );
}
