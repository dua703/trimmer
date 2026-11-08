"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  analyzeGroomingAssessment,
  createGroomingAssessment,
  deleteGroomingAssessment
} from "../actions";
import type { ActionState } from "../actions";
import type {
  GroomingAssessmentRecord,
  GroomingAssessmentStatistics
} from "../lib/grooming-assessment";

const categoryNames = {
  skin: "Skin",
  hair: "Hair",
  beard: "Beard"
} as const;

const questions = {
  skin: [
    { key: "routineFrequency", label: "How often do you follow a skincare routine?", options: [["daily", "Daily"], ["weekly", "Weekly"], ["rarely", "Rarely"], ["never", "Never"]] },
    { key: "moisturizer", label: "How often do you moisturize?", options: [["daily", "Daily"], ["sometimes", "Sometimes"], ["never", "Never"]] },
    { key: "cleansing", label: "How often do you cleanse your face?", options: [["twice_daily", "Twice a day"], ["daily", "Daily"], ["occasionally", "Occasionally"], ["rarely", "Rarely"]] },
    { key: "sunscreen", label: "How often do you use sunscreen outdoors?", options: [["daily", "Daily"], ["sometimes", "Sometimes"], ["never", "Never"]] },
    { key: "mainConcern", label: "What is your main skincare routine concern?", options: [["routine", "Routine consistency"], ["hydration", "Hydration"], ["texture", "Texture appearance"], ["blemishes", "Visible blemishes"], ["redness", "Visible redness"], ["spots", "Visible spots"], ["other", "Other"]] }
  ],
  hair: [
    { key: "washFrequency", label: "How often do you wash your hair?", options: [["daily", "Daily"], ["two_to_three_weekly", "Two to three times a week"], ["weekly", "Weekly"], ["less_weekly", "Less than weekly"]] },
    { key: "stylingProducts", label: "How often do you use styling products?", options: [["often", "Often"], ["sometimes", "Sometimes"], ["rarely", "Rarely"], ["never", "Never"]] },
    { key: "trimFrequency", label: "How often do you trim your hair?", options: [["monthly", "Monthly"], ["every_two_to_three_months", "Every two to three months"], ["rarely", "Rarely"]] },
    { key: "preferredStyle", label: "What is your preferred hairstyle?", text: true },
    { key: "mainConcern", label: "What is your main hair grooming concern?", options: [["maintenance", "Maintenance"], ["dryness", "Dryness"], ["frizz", "Frizz"], ["styling", "Styling"], ["other", "Other"]] }
  ],
  beard: [
    { key: "trimFrequency", label: "How often do you trim your beard?", options: [["weekly", "Weekly"], ["every_two_to_three_weeks", "Every two to three weeks"], ["monthly", "Monthly"], ["rarely", "Rarely"]] },
    { key: "groomingProducts", label: "How often do you use beard grooming products?", options: [["regularly", "Regularly"], ["sometimes", "Sometimes"], ["never", "Never"]] },
    { key: "shapingFrequency", label: "How often do you shape your beard?", options: [["weekly", "Weekly"], ["monthly", "Monthly"], ["rarely", "Rarely"]] },
    { key: "preferredStyle", label: "What is your preferred beard style?", text: true },
    { key: "mainConcern", label: "What is your main beard grooming concern?", options: [["maintenance", "Maintenance"], ["neatness", "Neatness"], ["dryness", "Dryness"], ["length", "Length"], ["other", "Other"]] }
  ]
} as const;

export function GroomingAssessmentDashboard({
  assessments,
  statistics
}: {
  assessments: GroomingAssessmentRecord[];
  statistics: GroomingAssessmentStatistics;
}) {
  const [state, formAction, pending] = useActionState(createGroomingAssessment, undefined);
  const [aiState, aiFormAction, analyzing] = useActionState(analyzeGroomingAssessment, undefined);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [filterCategory, setFilterCategory] = useState("all");
  const [search, setSearch] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (state?.message) router.refresh();
  }, [state?.message, router]);

  useEffect(() => {
    if (aiState?.message) router.refresh();
  }, [aiState?.message, router]);

  const filteredAssessments = useMemo(() => assessments.filter((assessment) => {
    const categoryMatches = filterCategory === "all" || assessment.categories.includes(filterCategory as "skin" | "hair" | "beard");
    const query = search.trim().toLocaleLowerCase();
    const searchMatches = !query || [
      assessment.summary,
      ...assessment.results.map((result) => `${result.question} ${result.answer}`),
      ...(assessment.predictions?.flatMap((result) => result.predictions.map(({ label }) => label)) || []),
      ...assessment.recommendations
    ].some((value) => value.toLocaleLowerCase().includes(query));
    return categoryMatches && searchMatches;
  }), [assessments, filterCategory, search]);

  function toggleCategory(category: string) {
    setSelectedCategories((current) => current.includes(category)
      ? current.filter((item) => item !== category)
      : [...current, category]);
  }

  function selectAllCategories() {
    setSelectedCategories(["skin", "hair", "beard"]);
  }

  return (
    <>
      <section className="dashboard-card assessment-hero">
        <p className="eyebrow">Personal grooming assessment</p>
        <h1>Build a routine that feels like yours.</h1>
        <p className="form-intro">Answer optional category-specific questions to save a personal grooming summary and practical suggestions.</p>
        <div className="assessment-statistics">
          <div><strong>{statistics.total}</strong><span>Saved assessments</span></div>
          {(["skin", "hair", "beard"] as const).map((category) => (
            <div key={category}><strong>{statistics.byCategory[category]}</strong><span>{categoryNames[category]} assessments</span></div>
          ))}
        </div>
      </section>

      <section className="dashboard-card assessment-builder">
        <p className="eyebrow">New assessment</p>
        <h2>Choose what you want to reflect on</h2>
        <div className="assessment-category-grid">
          {(["skin", "hair", "beard"] as const).map((category) => (
            <label className={`assessment-category-card${selectedCategories.includes(category) ? " selected" : ""}`} key={category}>
              <input
                type="checkbox"
                name="category-picker"
                checked={selectedCategories.includes(category)}
                onChange={() => toggleCategory(category)}
              />
              <span className="assessment-category-icon" aria-hidden="true">{category === "skin" ? "S" : category === "hair" ? "H" : "B"}</span>
              <strong>{categoryNames[category]}</strong>
              <span>{category === "skin" ? "Skincare habits" : category === "hair" ? "Hair-care routine" : "Beard-care habits"}</span>
            </label>
          ))}
        </div>
        <button className="text-button assessment-select-all" type="button" onClick={selectAllCategories}>Complete grooming assessment · Select all</button>

        <form action={formAction}>
          {selectedCategories.map((category) => (
            <input key={category} type="hidden" name="categories" value={category} />
          ))}
          {selectedCategories.length > 0 && (
            <div className="assessment-question-groups">
              {selectedCategories.map((category) => (
                <fieldset className="assessment-question-group" key={category}>
                  <legend>{categoryNames[category as keyof typeof categoryNames]} questions <span>(optional)</span></legend>
                  <div className="form-grid">
                    {questions[category as keyof typeof questions].map((question) => (
                      <label className="field" key={question.key}>
                        <span>{question.label}</span>
                        {"text" in question ? (
                          <input name={`${category}.${question.key}`} maxLength={80} placeholder="Optional" />
                        ) : (
                          <select name={`${category}.${question.key}`} defaultValue="">
                            <option value="">Skip this question</option>
                            {question.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                          </select>
                        )}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}

          {state?.error && <p className="form-error" role="alert">{state.error}</p>}
          {state?.message && <p className="form-message" role="status">{state.message}</p>}
          {state?.assessment && <AssessmentReport report={state.assessment} />}
          <button className="submit-button" type="submit" disabled={pending || selectedCategories.length === 0}>
            {pending ? "Saving assessment…" : "Save manual assessment"}
          </button>
        </form>
      </section>

      <section className="dashboard-card ai-assessment-builder">
        <p className="eyebrow">AI-assisted assessment</p>
        <h2>Get visual grooming estimates</h2>
        <p className="form-intro">
          Upload a clear photo for one or more categories. Images are sent to the Python AI service for analysis,
          processed temporarily, and never saved; only model predictions are kept in your assessment history.
        </p>
        <form action={aiFormAction}>
          <div className="assessment-image-grid">
            <label className="field">
              <span>Skin photo · acne-label estimates</span>
              <input name="skin" type="file" accept="image/jpeg,image/png,image/webp" />
              <small>Use a clear, front-facing photo in even light.</small>
            </label>
            <label className="field">
              <span>Hair photo · hair-texture estimate</span>
              <input name="hair" type="file" accept="image/jpeg,image/png,image/webp" />
              <small>Keep your hair visible and avoid heavy filters.</small>
            </label>
            <label className="field">
              <span>Beard photo · beard-presence estimate</span>
              <input name="beard" type="file" accept="image/jpeg,image/png,image/webp" />
              <small>Use a clear photo that shows your face.</small>
            </label>
          </div>
          <p className="form-intro">JPEG, PNG, or WebP; maximum 5 MB per image. The models provide cosmetic estimates only, not medical advice or a diagnosis.</p>
          {aiState?.error && <p className="form-error" role="alert">{aiState.error}</p>}
          {aiState?.message && <p className="form-message" role="status">{aiState.message}</p>}
          {aiState?.assessment && <AssessmentReport report={aiState.assessment} />}
          <label className="check-field assessment-consent">
            <input type="checkbox" name="consent" value="true" required />
            <span>I consent to temporarily processing the selected image(s) to generate these estimates.</span>
          </label>
          <button className="submit-button" type="submit" disabled={analyzing}>
            {analyzing ? "Analyzing images… this may take a few minutes on first use" : "Analyze and save AI assessment"}
          </button>
        </form>
        <p className="notice">
          Skin estimates cover five acne labels and are not clinically validated. Hair estimates cover hair texture only.
          Beard estimates detect presence, not beard style. Model confidence is not a measure of real-world accuracy.
        </p>
      </section>

      <section className="dashboard-card">
        <div className="assessment-history-heading">
          <div>
            <p className="eyebrow">Your saved results</p>
            <h2>Assessment history</h2>
          </div>
          <a className="text-button" href="/assessment">View all</a>
        </div>
        <div className="assessment-history-filters">
          <label className="field">
            <span>Filter by category</span>
            <select value={filterCategory} onChange={(event) => setFilterCategory(event.target.value)}>
              <option value="all">All categories</option>
              {(["skin", "hair", "beard"] as const).map((category) => <option key={category} value={category}>{categoryNames[category]}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Search your results</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search answers or suggestions" />
          </label>
        </div>
        {filteredAssessments.length === 0
          ? <p className="empty-state">{assessments.length === 0 ? "No assessments yet. Choose a category above to get started." : "No assessments match those filters."}</p>
          : <div className="grooming-assessment-list">{filteredAssessments.map((assessment) => (
            <AssessmentHistoryItem assessment={assessment} key={assessment.id} />
          ))}</div>}
      </section>
    </>
  );
}

function AssessmentReport({ report }: { report: NonNullable<ActionState>["assessment"] }) {
  if (!report) return null;
  return (
    <section className="assessment-report" aria-label="Assessment result">
      <h3>{report.assessmentType === "ai" ? "Your AI-assisted summary" : "Your self-reported summary"}</h3>
      <p>{report.summary}</p>
      {report.results.length > 0 && <ul>{report.results.map((result, index) => (
        <li key={`${result.category}-${index}`}><strong>{result.question}:</strong> {result.answer}</li>
      ))}</ul>}
      {report.predictions?.map((result) => (
        <div className="assessment-prediction" key={`${result.category}-${result.modelId}`}>
          <h4>{categoryNames[result.category]} model estimates</h4>
          <ul>{result.predictions.map((prediction) => (
            <li key={prediction.label}>
              <strong>{prediction.label}:</strong> {Math.round(prediction.score * 100)}% model confidence
              {result.category === "skin"
                ? (prediction.detected ? " · above model threshold" : " · below model threshold")
                : (prediction.detected ? " · top model estimate" : "")}
            </li>
          ))}</ul>
        </div>
      ))}
      <h4>Routine suggestions</h4>
      <ul>{report.recommendations.map((recommendation) => <li key={recommendation}>{recommendation}</li>)}</ul>
    </section>
  );
}

function AssessmentHistoryItem({ assessment }: { assessment: GroomingAssessmentRecord }) {
  const [state, action, pending] = useActionState(deleteGroomingAssessment, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state?.message) router.refresh();
  }, [state?.message, router]);

  return (
    <article className="grooming-history-card">
      <header>
        <div>
          <p className="eyebrow">
            {assessment.assessmentType === "ai" ? "AI-assisted · " : ""}
            {assessment.categories.map((category) => categoryNames[category]).join(" · ")}
          </p>
          <h3>{new Date(assessment.createdAt).toLocaleDateString()}</h3>
        </div>
        <form action={action}>
          <input type="hidden" name="assessmentId" value={assessment.id} />
          <button className="text-button danger-button" type="submit" disabled={pending}>{pending ? "Deleting…" : "Delete"}</button>
        </form>
      </header>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
        {state?.message && <p className="form-message" role="status">{state.message}</p>}
      <p>{assessment.summary}</p>
      <details>
        <summary>View answers and suggestions</summary>
        <ul>{assessment.results.map((result, index) => (
          <li key={`${result.category}-${index}`}><strong>{result.question}:</strong> {result.answer}</li>
        ))}</ul>
        {assessment.predictions?.map((result) => (
          <div key={`${result.category}-${result.modelId}`}>
            <h4>{categoryNames[result.category]} model estimates</h4>
            <ul>{result.predictions.map((prediction) => (
              <li key={prediction.label}>
                <strong>{prediction.label}:</strong> {Math.round(prediction.score * 100)}% confidence
                {result.category === "skin"
                  ? (prediction.detected ? " · above model threshold" : " · below model threshold")
                  : (prediction.detected ? " · top model estimate" : "")}
              </li>
            ))}</ul>
          </div>
        ))}
        <h4>Routine suggestions</h4>
        <ul>{assessment.recommendations.map((recommendation) => <li key={recommendation}>{recommendation}</li>)}</ul>
      </details>
    </article>
  );
}
