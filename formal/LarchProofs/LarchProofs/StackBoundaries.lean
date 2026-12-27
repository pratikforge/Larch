namespace LarchProofs.StackBoundaries

/-- All 11 Sarvam AI server-side routes shipped in `api/sarvam/`. -/
def sarvamApiRoutes : List String := [
  "parse-workout.ts",
  "readiness.ts",
  "transcribe.ts",
  "cheer.ts",
  "import-split.ts",
  "translate.ts",
  "dictate.ts",
  "journey-wrap.ts",
  "content-studio.ts",
  "voice-agent.ts",
  "cowork-agent.ts"
]

/-- All 10 Indian languages + Indian English supported end-to-end across UI and Sarvam APIs. -/
def supportedLanguages : List String := [
  "en-IN",
  "hi-IN",
  "ta-IN",
  "te-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "bn-IN",
  "gu-IN",
  "pa-IN",
  "od-IN"
]

/-- Allowed checkpoint domain fields in Larch's local vault. -/
def allowedCheckpointFields : List String := [
  "id",
  "checkpointNumber",
  "dateISO",
  "createdAt",
  "title",
  "exercises",
  "muscleIntensity",
  "relativeMilestone",
  "reflectionNote",
  "selfLogged",
  "partnerHandle"
]

/-- Permanently excluded Larch product boundary fields (zero diet/GPS/pose/cloud-photo). -/
def excludedBoundaryFields : List String := [
  "calories",
  "macros",
  "gpsLat",
  "gpsLng",
  "cameraPoseKeypoints",
  "cloudPhotoUrl",
  "globalRank"
]

def allDistinct (xs : List String) : Bool :=
  xs.eraseDups.length == xs.length

def disjoint (a b : List String) : Bool :=
  a.all (fun x => !b.contains x)

/-- Theorem 1: Exactly 11 distinct Sarvam AI serverless endpoints are declared. -/
theorem eleven_sarvam_routes_distinct :
    sarvamApiRoutes.length = 11 ∧ allDistinct sarvamApiRoutes = true := by
  decide

/-- Theorem 2: Exactly 11 distinct BCP-47 locale codes (10 Indian languages + English). -/
theorem eleven_languages_distinct :
    supportedLanguages.length = 11 ∧ allDistinct supportedLanguages = true := by
  decide

/-- Theorem 3: Checkpoint data contract has zero intersection with permanently excluded metrics. -/
theorem privacy_boundary_disjoint :
    disjoint allowedCheckpointFields excludedBoundaryFields = true := by
  decide

end LarchProofs.StackBoundaries
