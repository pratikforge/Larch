namespace LarchProofs.Epley1RM

/--
Exact integer-rounded model of `estimateEpley1RM(kg, reps)` from `src/lib/proLifter.ts`:
- Returns `0` when `kg = 0` or `reps = 0`
- Returns `kg` when `reps = 1`
- Caps reps at `30` and computes half-up rounded `kg * (30 + min(reps, 30)) / 30`
-/
def estimateEpley1RM (kg reps : Nat) : Nat :=
  if kg = 0 ∨ reps = 0 then
    0
  else if reps = 1 then
    kg
  else
    let clamped := min 30 reps
    (kg * (30 + clamped) + 15) / 30

/-- Theorem 1: Zero weight always yields 0 estimated 1RM. -/
theorem epley_zero_weight (reps : Nat) : estimateEpley1RM 0 reps = 0 := by
  simp [estimateEpley1RM]

/-- Theorem 2: Zero reps always yields 0 estimated 1RM. -/
theorem epley_zero_reps (kg : Nat) : estimateEpley1RM kg 0 = 0 := by
  simp [estimateEpley1RM]

/-- Theorem 3: A single rep equals the lifted weight identically. -/
theorem epley_single_rep_identity (kg : Nat) : estimateEpley1RM kg 1 = kg := by
  by_cases hk : kg = 0
  · simp [estimateEpley1RM, hk]
  · simp [estimateEpley1RM, hk]

/-- Theorem 4: For any positive rep count, estimated 1RM is never less than the lifted load. -/
theorem epley_ge_weight (kg reps : Nat) (hr : 1 ≤ reps) :
    kg ≤ estimateEpley1RM kg reps := by
  by_cases hk : kg = 0
  · simp [hk, estimateEpley1RM]
  · by_cases h1 : reps = 1
    · simp [estimateEpley1RM, hk, h1]
    · have hr0 : reps ≠ 0 := by omega
      simp only [estimateEpley1RM, hk, hr0, h1, or_self, ↓reduceIte]
      have hmul : 30 * kg ≤ kg * (30 + min 30 reps) + 15 := by
        have hstep : kg * 30 ≤ kg * (30 + min 30 reps) := Nat.mul_le_mul_left kg (by omega)
        omega
      exact (Nat.le_div_iff_mul_le (by decide : 0 < 30)).2 (by omega)

/-- Theorem 5: Monotone in lifted weight (heavier load never lowers estimated 1RM). -/
theorem epley_monotone_weight (k1 k2 reps : Nat) (h : k1 ≤ k2) :
    estimateEpley1RM k1 reps ≤ estimateEpley1RM k2 reps := by
  by_cases hr0 : reps = 0
  · simp [estimateEpley1RM, hr0]
  · by_cases hk1 : k1 = 0
    · simp [estimateEpley1RM, hk1]
    · have hk2 : k2 ≠ 0 := by omega
      by_cases h1 : reps = 1
      · simp [estimateEpley1RM, hk1, hk2, h1, h]
      · simp only [estimateEpley1RM, hk1, hk2, hr0, h1, or_self, ↓reduceIte]
        apply Nat.div_le_div_right
        have hmul := Nat.mul_le_mul_right (30 + min 30 reps) h
        omega

/-- Theorem 6: Monotone in rep count for positive reps (more reps never lowers estimated 1RM). -/
theorem epley_monotone_reps (kg r1 r2 : Nat) (h1 : 1 ≤ r1) (h12 : r1 ≤ r2) :
    estimateEpley1RM kg r1 ≤ estimateEpley1RM kg r2 := by
  by_cases hk : kg = 0
  · simp [estimateEpley1RM, hk]
  · have hr1_ne : r1 ≠ 0 := by omega
    have hr2_ne : r2 ≠ 0 := by omega
    by_cases h_r1_eq1 : r1 = 1
    · rw [h_r1_eq1, epley_single_rep_identity]
      exact epley_ge_weight kg r2 (by omega)
    · have h_r2_ne1 : r2 ≠ 1 := by omega
      simp only [estimateEpley1RM, hk, hr1_ne, hr2_ne, h_r1_eq1, h_r2_ne1, or_self, ↓reduceIte]
      apply Nat.div_le_div_right
      have hmin : min 30 r1 ≤ min 30 r2 := by omega
      have hmul := Nat.mul_le_mul_left kg (Nat.add_le_add_left hmin 30)
      omega

/-- Theorem 7: At or above the 30-rep safety cap, Epley 1RM saturates at exactly `2 * kg`. -/
theorem epley_cap_at_30 (kg reps : Nat) (h : 30 ≤ reps) :
    estimateEpley1RM kg reps = 2 * kg := by
  by_cases hk : kg = 0
  · simp [estimateEpley1RM, hk]
  · have hr0 : reps ≠ 0 := by omega
    have hr1 : reps ≠ 1 := by omega
    have hmin : min 30 reps = 30 := by omega
    simp only [estimateEpley1RM, hk, hr0, hr1, or_self, ↓reduceIte, hmin]
    omega

/-- Theorem 8: Exact parity with TypeScript unit tests (`100 kg x 5 -> 117`, `60 kg x 8 -> 76`). -/
theorem epley_ts_parity_vectors :
    estimateEpley1RM 100 5 = 117 ∧
    estimateEpley1RM 100 1 = 100 ∧
    estimateEpley1RM 60 8 = 76 ∧
    estimateEpley1RM 0 12 = 0 := by
  decide

end LarchProofs.Epley1RM
