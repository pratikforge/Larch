namespace LarchProofs.BudgetSafety

/-- State of the daily global live Sarvam API budget cap (`api/sarvam/_shared.ts`). -/
structure BudgetState where
  utcDay : Nat
  used : Nat
  cap : Nat
  deriving Repr, DecidableEq

/-- Transition function matching `consumeDailyLiveBudget` in `api/sarvam/_shared.ts`. -/
def consumeStep (s : BudgetState) (today : Nat) : BudgetState × Bool :=
  if s.utcDay == today then
    if s.used < s.cap then
      ({ utcDay := today, used := s.used + 1, cap := s.cap }, true)
    else
      ({ utcDay := today, used := s.used, cap := s.cap }, false)
  else
    if 0 < s.cap then
      ({ utcDay := today, used := 1, cap := s.cap }, true)
    else
      ({ utcDay := today, used := 0, cap := s.cap }, false)

/-- Theorem 1: If `used ≤ cap`, one budget step preserves `next.used ≤ next.cap`. -/
theorem budget_never_exceeds_cap (s : BudgetState) (today : Nat) (h : s.used ≤ s.cap) :
    (consumeStep s today).1.used ≤ (consumeStep s today).1.cap := by
  unfold consumeStep
  split <;> split <;> dsimp only <;> omega

/-- Theorem 2: A zero cap (`cap = 0`) always denies live calls. -/
theorem zero_cap_always_denies (s : BudgetState) (today : Nat) (hcap : s.cap = 0) :
    (consumeStep s today).2 = false := by
  unfold consumeStep
  split <;> simp [hcap]

/-- Theorem 3: On the same UTC day, `used` is monotonically non-decreasing. -/
theorem same_day_consume_monotone (s : BudgetState) :
    s.used ≤ (consumeStep s s.utcDay).1.used := by
  unfold consumeStep
  simp only [beq_self_eq_true, ↓reduceIte]
  split <;> dsimp only <;> omega

/-- Theorem 4: On a new UTC day with `cap > 0`, the first call succeeds and resets `used = 1`. -/
theorem new_day_resets_budget (s : BudgetState) (today : Nat)
    (hnew : s.utcDay ≠ today) (hpos : 0 < s.cap) :
    (consumeStep s today).1.used = 1 ∧ (consumeStep s today).2 = true := by
  unfold consumeStep
  have hbeq : (s.utcDay == today) = false := beq_false_of_ne hnew
  simp [hbeq, hpos]

end LarchProofs.BudgetSafety
