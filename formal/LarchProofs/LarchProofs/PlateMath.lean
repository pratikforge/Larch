namespace LarchProofs.PlateMath

/--
All weights are represented in quarter-kilogram integer units (1 unit = 0.25 kg)
so standard gym plates (1.25 kg = 5, 2.5 kg = 10, 5 kg = 20, 10 kg = 40,
15 kg = 60, 20 kg = 80, 25 kg = 100) have exact arithmetic with zero floating-point drift.
-/
def standardPlatesQ : List Nat := [100, 80, 60, 40, 20, 10, 5]

/-- Sum of quarter-kg weights on one side of the barbell. -/
def sumPlates (plates : List Nat) : Nat :=
  plates.foldl (· + ·) 0

theorem sumPlates_nil : sumPlates [] = 0 := rfl

private theorem foldl_add_shift (init : Nat) (xs : List Nat) :
    xs.foldl (· + ·) init = init + xs.foldl (· + ·) 0 := by
  induction xs generalizing init with
  | nil => simp
  | cons h t ih =>
      simp only [List.foldl]
      rw [ih (init + h), ih (0 + h)]
      omega

theorem sumPlates_cons (h : Nat) (t : List Nat) :
    sumPlates (h :: t) = h + sumPlates t := by
  unfold sumPlates
  simp only [List.foldl]
  rw [foldl_add_shift (0 + h) t]
  omega

/-- Greedily load up to `fuel` copies of a single positive plate size `p` per side. -/
def takePlate (p : Nat) (rem : Nat) : Nat -> List Nat × Nat
  | 0 => ([], rem)
  | fuel + 1 =>
      if p > 0 ∧ p ≤ rem then
        let (rest, finalRem) := takePlate p (rem - p) fuel
        (p :: rest, finalRem)
      else
        ([], rem)

theorem takePlate_conservation (p rem fuel : Nat) :
    sumPlates (takePlate p rem fuel).1 + (takePlate p rem fuel).2 = rem := by
  induction fuel generalizing rem with
  | zero =>
      simp [takePlate, sumPlates]
  | succ f ih =>
      unfold takePlate
      split
      · rename_i h
        have hcons := ih (rem - p)
        simp only [sumPlates_cons]
        omega
      · simp [sumPlates]

/-- Greedy per-side plate decomposition over a list of candidate plates (max 12 per size). -/
def greedySide (rem : Nat) : List Nat -> List Nat × Nat
  | [] => ([], rem)
  | p :: ps =>
      let (taken, rem1) := takePlate p rem 12
      let (more, rem2) := greedySide rem1 ps
      (taken ++ more, rem2)

theorem sumPlates_append (a b : List Nat) :
    sumPlates (a ++ b) = sumPlates a + sumPlates b := by
  induction a with
  | nil => simp [sumPlates]
  | cons h t ih =>
      simp only [List.cons_append, sumPlates_cons, ih]
      omega

theorem greedySide_conservation (rem : Nat) (plates : List Nat) :
    sumPlates (greedySide rem plates).1 + (greedySide rem plates).2 = rem := by
  induction plates generalizing rem with
  | nil => simp [greedySide, sumPlates]
  | cons p ps ih =>
      unfold greedySide
      have h1 := takePlate_conservation p rem 12
      have h2 := ih (takePlate p rem 12).2
      simp only [sumPlates_append]
      omega

structure PlateResult where
  barQ : Nat
  targetQ : Nat
  perSideQ : List Nat
  achievableQ : Nat
  remainderQ : Nat
  deriving Repr, DecidableEq

/-- Exact discrete model of `calculateBarbellPlates` from `src/lib/proLifter.ts`. -/
def calculateBarbellPlatesQ (targetQ barQ : Nat) (availableQ : List Nat := standardPlatesQ) :
    PlateResult :=
  if targetQ ≤ barQ then
    { barQ := barQ
      targetQ := targetQ
      perSideQ := []
      achievableQ := barQ
      remainderQ := 0 }
  else
    let perSideTarget := (targetQ - barQ) / 2
    let (chosen, _) := greedySide perSideTarget availableQ
    let achievable := barQ + 2 * sumPlates chosen
    { barQ := barQ
      targetQ := targetQ
      perSideQ := chosen
      achievableQ := achievable
      remainderQ := targetQ - achievable }

/-- Theorem 1: Below or equal to bar weight, zero plates are added and bar weight is returned. -/
theorem plateLoad_empty_below_bar (targetQ barQ : Nat) (avail : List Nat) (h : targetQ ≤ barQ) :
    (calculateBarbellPlatesQ targetQ barQ avail).perSideQ = [] ∧
    (calculateBarbellPlatesQ targetQ barQ avail).achievableQ = barQ := by
  simp [calculateBarbellPlatesQ, h]

/-- Theorem 2: Loaded barbell weight NEVER exceeds the requested target when `barQ ≤ targetQ`. -/
theorem plateLoad_never_exceeds_target (targetQ barQ : Nat) (avail : List Nat)
    (h : barQ ≤ targetQ) :
    (calculateBarbellPlatesQ targetQ barQ avail).achievableQ ≤ targetQ := by
  unfold calculateBarbellPlatesQ
  split
  · omega
  · have hcons := greedySide_conservation ((targetQ - barQ) / 2) avail
    dsimp only
    omega

/-- Theorem 3: Exact mass conservation (`achievableQ + remainderQ = targetQ`) when `barQ ≤ targetQ`. -/
theorem plateLoad_mass_conservation (targetQ barQ : Nat) (avail : List Nat)
    (h : barQ ≤ targetQ) :
    (calculateBarbellPlatesQ targetQ barQ avail).achievableQ +
      (calculateBarbellPlatesQ targetQ barQ avail).remainderQ = targetQ := by
  have hle := plateLoad_never_exceeds_target targetQ barQ avail h
  by_cases hc : targetQ ≤ barQ
  · simp [calculateBarbellPlatesQ, hc] at hle ⊢
    omega
  · simp only [calculateBarbellPlatesQ, hc, ↓reduceIte] at hle ⊢
    omega

/-- Theorem 4: Exact parity check for 80 kg on a 20 kg bar (`25 + 5 kg` per side). -/
theorem plateLoad_80kg_exact :
    (calculateBarbellPlatesQ 320 80).perSideQ = [100, 20] ∧
    (calculateBarbellPlatesQ 320 80).achievableQ = 320 ∧
    (calculateBarbellPlatesQ 320 80).remainderQ = 0 := by
  decide

/-- Theorem 5: Exact parity check for 65 kg on a 20 kg bar with `[20, 15, 10, 5, 2.5]` plates. -/
theorem plateLoad_65kg_exact :
    (calculateBarbellPlatesQ 260 80 [80, 60, 40, 20, 10]).perSideQ = [80, 10] ∧
    (calculateBarbellPlatesQ 260 80 [80, 60, 40, 20, 10]).achievableQ = 260 ∧
    (calculateBarbellPlatesQ 260 80 [80, 60, 40, 20, 10]).remainderQ = 0 := by
  decide

end LarchProofs.PlateMath
