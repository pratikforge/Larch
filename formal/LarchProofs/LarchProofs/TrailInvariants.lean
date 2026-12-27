namespace LarchProofs.TrailInvariants

/--
Larch's core product invariant ("rest without quitting"):
A user's trail is a permanent append-only list of checkpoints.
Logging a workout appends a checkpoint; taking any number of rest days NEVER resets or shrinks the trail.
-/
inductive TrailEvent where
  | logCheckpoint (checkpointId : Nat)
  | restDay
  deriving Repr, DecidableEq

def applyTrailEvent (trail : List Nat) : TrailEvent -> List Nat
  | .logCheckpoint id => trail ++ [id]
  | .restDay => trail

def replayTrail (initial : List Nat) (events : List TrailEvent) : List Nat :=
  events.foldl applyTrailEvent initial

/-- Theorem 1: A rest day preserves checkpoint count identically (zero streak reset). -/
theorem rest_day_never_resets (trail : List Nat) :
    (applyTrailEvent trail .restDay).length = trail.length := rfl

/-- Theorem 2: Logging a checkpoint strictly increments checkpoint count by 1. -/
theorem log_checkpoint_increments (trail : List Nat) (id : Nat) :
    (applyTrailEvent trail (.logCheckpoint id)).length = trail.length + 1 := by
  simp [applyTrailEvent]

/-- Theorem 3: Across ANY arbitrary sequence of workouts and rest days, checkpoints never decrease. -/
theorem trail_monotone_nondecreasing (initial : List Nat) (events : List TrailEvent) :
    initial.length ≤ (replayTrail initial events).length := by
  induction events generalizing initial with
  | nil => simp [replayTrail]
  | cons ev rest ih =>
      simp only [replayTrail, List.foldl]
      have hstep : initial.length ≤ (applyTrailEvent initial ev).length := by
        cases ev with
        | logCheckpoint id => simp [applyTrailEvent]
        | restDay => simp [applyTrailEvent]
      have hrest := ih (applyTrailEvent initial ev)
      exact Nat.le_trans hstep hrest

/--
Exact discrete model of `aggregateMuscleIntensity` tiering in `src/lib/workoutLogic.ts`:
0 sets -> 0, 1..3 sets -> 1, 4..8 sets -> 2, 9+ sets -> 3.
-/
def intensityLevel (sets : Nat) : Nat :=
  if sets ≥ 9 then 3
  else if sets ≥ 4 then 2
  else if sets ≥ 1 then 1
  else 0

/-- Theorem 4: Muscle heatmap intensity is always bounded within `[0, 3]`. -/
theorem intensity_bounded (sets : Nat) : intensityLevel sets ≤ 3 := by
  unfold intensityLevel
  split <;> try omega
  split <;> try omega
  split <;> omega

/-- Theorem 5: Muscle heatmap intensity is monotone in set count. -/
theorem intensity_monotone (s1 s2 : Nat) (h : s1 ≤ s2) :
    intensityLevel s1 ≤ intensityLevel s2 := by
  unfold intensityLevel
  by_cases h1_9 : s1 ≥ 9
  · have h2_9 : s2 ≥ 9 := by omega
    simp [h1_9, h2_9]
  · by_cases h1_4 : s1 ≥ 4
    · by_cases h2_9 : s2 ≥ 9
      · simp [h1_9, h1_4, h2_9]
      · have h2_4 : s2 ≥ 4 := by omega
        simp [h1_9, h1_4, h2_9, h2_4]
    · by_cases h1_1 : s1 ≥ 1
      · by_cases h2_9 : s2 ≥ 9
        · simp [h1_9, h1_4, h1_1, h2_9]
        · by_cases h2_4 : s2 ≥ 4
          · simp [h1_9, h1_4, h1_1, h2_9, h2_4]
          · have h2_1 : s2 ≥ 1 := by omega
            simp [h1_9, h1_4, h1_1, h2_9, h2_4, h2_1]
      · simp only [h1_9, h1_4, h1_1, ↓reduceIte]
        exact Nat.zero_le _

/--
Exact model of `computeRelativeMilestone` percentage clamping in `src/lib/workoutLogic.ts`:
`min 45 (max 2 rawPct)` always stays in `[2, 45]` so shared milestones celebrate progress without exposing raw kg.
-/
def clampMilestonePct (rawPct : Nat) : Nat :=
  min 45 (max 2 rawPct)

/-- Theorem 6: Clamped relative milestone percentage is always within `[2, 45]`. -/
theorem milestone_pct_bounds (rawPct : Nat) :
    2 ≤ clampMilestonePct rawPct ∧ clampMilestonePct rawPct ≤ 45 := by
  unfold clampMilestonePct
  omega

end LarchProofs.TrailInvariants
